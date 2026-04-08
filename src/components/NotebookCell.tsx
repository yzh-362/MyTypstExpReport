import React, { useState, useEffect } from 'react';
import { Cell, useNotebookStore } from '../store/useNotebookStore';
import { Trash2, ArrowUp, ArrowDown, Play, Code, Type, FileText, Sparkles, Bold, Italic, List, ListOrdered, Table as TableIcon, LineChart } from 'lucide-react';
import { cn } from '../lib/utils';
import { GoogleGenAI } from '@google/genai';
import TableEditor from './TableEditor';
import PlotEditor from './PlotEditor';
import TextareaAutosize from 'react-textarea-autosize';

interface NotebookCellProps {
  cell: Cell;
  index: number;
  indentLevel: number;
}

export default function NotebookCell({ cell, index, indentLevel }: NotebookCellProps) {
  const { updateCell, deleteCell, moveCell, changeCellType, addCell } = useNotebookStore();
  const [isEditing, setIsEditing] = useState(cell.content === '');
  const [content, setContent] = useState(cell.content);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    setContent(cell.content);
  }, [cell.content]);

  const handleBlur = () => {
    updateCell(cell.id, content);
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleBlur();
    }
  };

  const insertText = (before: string, after: string = '') => {
    const textarea = document.getElementById(`textarea-${cell.id}`) as HTMLTextAreaElement;
    if (!textarea) {
      setContent(prev => prev + '\n' + before + after);
      return;
    }
    
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = content.substring(start, end);
    const newText = content.substring(0, start) + before + selectedText + after + content.substring(end);
    
    setContent(newText);
    
    // Set focus back and adjust selection
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selectedText.length);
    }, 0);
  };

  const insertFormula = () => insertText('$ ', ' $');
  const insertBlockFormula = () => insertText('$ \n', '\n$');
  const insertBold = () => insertText('*', '*');
  const insertItalic = () => insertText('_', '_');
  const insertList = () => insertText('- ');
  const insertNumList = () => insertText('+ ');

  const generateWithAI = async () => {
    if (!content.trim()) return;
    setIsGenerating(true);
    try {
      const response = await fetch('/api/generate-cell', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          type: cell.type
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to generate content');
      }

      const data = await response.json();
      if (data.reply) {
        setContent(data.reply);
        updateCell(cell.id, data.reply);
      }
    } catch (error) {
      console.error('AI Generation error:', error);
      alert('Failed to generate content with AI. Please check your API key.');
    } finally {
      setIsGenerating(false);
    }
  };

  const renderContent = () => {
    if (cell.type === 'code') {
      return (
        <div className="relative group/code">
          {cell.language && (
            <div className="absolute top-2 right-2 text-xs font-mono text-gray-400 opacity-0 group-hover/code:opacity-100 transition-opacity">
              {cell.language}
            </div>
          )}
          <pre className="bg-gray-100 p-4 rounded-md overflow-x-auto font-mono text-sm">
            <code>{content || '# Empty code cell'}</code>
          </pre>
        </div>
      );
    } else if (cell.type === 'typst') {
      return (
        <pre className="bg-blue-50 p-4 rounded-md overflow-x-auto font-mono text-sm border border-blue-100 whitespace-pre-wrap">
          <code className="text-blue-900">{content || '// Empty Typst cell'}</code>
        </pre>
      );
    } else if (cell.type === 'table') {
      return (
        <TableEditor 
          data={cell.data || []} 
          onChange={(data) => updateCell(cell.id, { data })} 
        />
      );
    } else if (cell.type === 'plot') {
      return (
        <PlotEditor 
          data={cell.data || {}} 
          onChange={(data) => updateCell(cell.id, { data })} 
        />
      );
    }
  };

  return (
    <div 
      className="group relative flex flex-col mb-4 bg-white rounded-lg border border-gray-200 shadow-sm hover:border-blue-300 transition-all"
      style={{ marginLeft: `${indentLevel * 1.5}rem` }}
    >
      {/* Always visible header for section name if applicable */}
      {(cell.type === 'typst' || cell.type === 'table') && (
        <div className="px-4 pt-3 pb-1">
          <input
            type="text"
            value={cell.sectionName || ''}
            onChange={(e) => updateCell(cell.id, { sectionName: e.target.value })}
            placeholder={cell.type === 'table' ? "表格标题 (可选)" : "章节名称 (如: = 实验目的, == 背景)"}
            className={`bg-transparent border-none focus:ring-0 w-full placeholder-gray-400 ${
              cell.sectionName?.startsWith('==') ? 'text-lg font-semibold text-gray-800' :
              cell.sectionName?.startsWith('=') ? 'text-xl font-bold text-gray-900' :
              'text-base font-medium text-gray-700'
            }`}
          />
        </div>
      )}

      {/* Floating Cell Controls */}
      <div className="absolute -top-3 right-4 flex items-center space-x-2 px-2 py-1.5 bg-white border border-gray-200 rounded-lg shadow-sm opacity-0 group-hover:opacity-100 transition-opacity z-10">
        <span className="text-xs font-mono text-gray-400 font-medium ml-1">[{index + 1}]</span>
        <select
          value={cell.type}
          onChange={(e) => changeCellType(cell.id, e.target.value as any)}
          className="text-xs font-medium bg-transparent border-none text-gray-700 focus:ring-0 cursor-pointer py-0 pl-1 pr-6"
        >
          <option value="typst">正文 (Typst)</option>
          <option value="code">代码 (Code)</option>
          <option value="table">表格 (Table)</option>
          <option value="plot">图表 (Plot)</option>
        </select>
        {cell.type === 'code' && (
          <>
            <div className="w-px h-3 bg-gray-300 mx-1" />
            <input
              type="text"
              value={cell.language || ''}
              onChange={(e) => updateCell(cell.id, { language: e.target.value })}
              placeholder="python"
              className="text-xs font-mono bg-gray-50 border border-gray-200 rounded text-gray-600 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 py-0 px-1.5 w-16 placeholder-gray-400"
              title="代码语言 (Language)"
            />
          </>
        )}
        <div className="w-px h-3 bg-gray-300 mx-1" />
        <button onClick={generateWithAI} disabled={isGenerating} className="p-1 text-gray-500 hover:text-purple-600 hover:bg-gray-100 rounded disabled:opacity-50 transition-colors" title="AI Assist">
          <Sparkles className={cn("w-3.5 h-3.5", isGenerating && "animate-pulse text-purple-600")} />
        </button>
        <button onClick={() => moveCell(cell.id, 'up')} className="p-1 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors" title="Move Up">
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => moveCell(cell.id, 'down')} className="p-1 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors" title="Move Down">
          <ArrowDown className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => deleteCell(cell.id)} className="p-1 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors" title="Delete Cell">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Cell Editor/Preview */}
      <div 
        className={`px-4 pb-4 ${cell.type === 'typst' || cell.type === 'table' ? 'pt-2' : 'pt-4'} ${cell.type !== 'table' && cell.type !== 'plot' ? 'cursor-text' : ''} min-h-[60px]`}
        onClick={() => {
          if (!isEditing && cell.type !== 'table' && cell.type !== 'plot') {
            setIsEditing(true);
          }
        }}
      >
        {isEditing && cell.type !== 'table' && cell.type !== 'plot' ? (
          <div className="relative flex flex-col border border-blue-300 rounded-md overflow-hidden focus-within:ring-2 focus-within:ring-blue-500">
            {cell.type === 'typst' && (
              <div className="flex items-center space-x-1 bg-gray-100 p-1 border-b border-gray-200">
                <button onMouseDown={(e) => { e.preventDefault(); insertBold(); }} className="p-1 text-gray-600 hover:bg-gray-200 rounded" title="加粗 (Bold)"><Bold className="w-4 h-4" /></button>
                <button onMouseDown={(e) => { e.preventDefault(); insertItalic(); }} className="p-1 text-gray-600 hover:bg-gray-200 rounded" title="斜体 (Italic)"><Italic className="w-4 h-4" /></button>
                <div className="w-px h-4 bg-gray-300 mx-1" />
                <button onMouseDown={(e) => { e.preventDefault(); insertList(); }} className="p-1 text-gray-600 hover:bg-gray-200 rounded" title="无序列表 (Bullet List)"><List className="w-4 h-4" /></button>
                <button onMouseDown={(e) => { e.preventDefault(); insertNumList(); }} className="p-1 text-gray-600 hover:bg-gray-200 rounded" title="有序列表 (Numbered List)"><ListOrdered className="w-4 h-4" /></button>
                <div className="w-px h-4 bg-gray-300 mx-1" />
                <button onMouseDown={(e) => { e.preventDefault(); insertFormula(); }} className="px-2 py-1 text-xs font-mono text-gray-600 hover:bg-gray-200 rounded" title="行内公式 (Inline Math)">$x$</button>
                <button onMouseDown={(e) => { e.preventDefault(); insertBlockFormula(); }} className="px-2 py-1 text-xs font-mono text-gray-600 hover:bg-gray-200 rounded" title="块级公式 (Block Math)">$$x$$</button>
              </div>
            )}
            <TextareaAutosize
              id={`textarea-${cell.id}`}
              autoFocus
              minRows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              className="w-full p-3 font-mono text-sm bg-gray-50 focus:outline-none resize-none"
              placeholder={cell.type === 'typst' ? 'Type typst here...' : `Type ${cell.language || 'code'} here...`}
            />
            <div className="absolute bottom-2 right-2 text-xs text-gray-400 font-mono pointer-events-none bg-gray-50 px-1">
              Ctrl+Enter to save
            </div>
          </div>
        ) : (
          renderContent()
        )}
      </div>

      {/* Add Cell Buttons (Bottom) */}
      <div className="absolute -bottom-3 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity flex space-x-1 bg-white border border-gray-200 rounded-full shadow-sm p-1 z-10">
        <button onClick={() => addCell(index, 'typst')} className="p-1 text-gray-500 hover:text-orange-600 hover:bg-orange-50 rounded-full" title="Add Typst">
          <Type className="w-3 h-3" />
        </button>
        <button onClick={() => addCell(index, 'code')} className="p-1 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded-full" title="Add Code">
          <Code className="w-3 h-3" />
        </button>
        <button onClick={() => addCell(index, 'table')} className="p-1 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-full" title="Add Table">
          <TableIcon className="w-3 h-3" />
        </button>
        <button onClick={() => addCell(index, 'plot')} className="p-1 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-full" title="Add Plot">
          <LineChart className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
