import React, { useState, useEffect } from 'react';
import { Cell, useNotebookStore } from '../store/useNotebookStore';
import { Trash2, ArrowUp, ArrowDown, Play, Code, Type, FileText, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';
import { GoogleGenAI } from '@google/genai';
import TableEditor from './TableEditor';
import PlotEditor from './PlotEditor';

interface NotebookCellProps {
  cell: Cell;
  index: number;
}

export default function NotebookCell({ cell, index }: NotebookCellProps) {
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

  const insertFormula = () => {
    const formula = '$$ \nE = mc^2 \n$$';
    setContent(prev => prev + '\n' + formula);
  };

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
        <pre className="bg-gray-100 p-4 rounded-md overflow-x-auto font-mono text-sm">
          <code>{content || '# Empty code cell'}</code>
        </pre>
      );
    } else if (cell.type === 'typst') {
      return (
        <pre className="bg-blue-50 p-4 rounded-md overflow-x-auto font-mono text-sm border border-blue-100">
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
    <div className="group relative flex flex-col mb-4 bg-white rounded-lg border border-gray-200 shadow-sm hover:border-blue-300 transition-colors">
      {/* Cell Controls */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-b border-gray-200 rounded-t-lg opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="flex items-center space-x-2 flex-1">
          <span className="text-xs font-mono text-gray-500">[{index + 1}]</span>
          <select
            value={cell.type}
            onChange={(e) => changeCellType(cell.id, e.target.value as any)}
            className="text-xs bg-transparent border-none text-gray-600 focus:ring-0 cursor-pointer"
          >
            <option value="code">Python Code</option>
            <option value="typst">Typst</option>
            <option value="table">Table</option>
            <option value="plot">Plot</option>
          </select>
          <input
            type="text"
            value={cell.sectionName || ''}
            onChange={(e) => updateCell(cell.id, { sectionName: e.target.value })}
            placeholder="章节名称 (如: 实验目的)"
            className="text-sm bg-transparent border-none text-gray-800 font-semibold focus:ring-0 w-48 placeholder-gray-400"
          />
        </div>
        <div className="flex items-center space-x-1">
          <button onClick={generateWithAI} disabled={isGenerating} className="p-1 text-gray-400 hover:text-purple-600 rounded disabled:opacity-50" title="AI Assist">
            <Sparkles className={cn("w-4 h-4", isGenerating && "animate-pulse text-purple-600")} />
          </button>
          <div className="w-px h-4 bg-gray-300 mx-1" />
          <button onClick={() => moveCell(cell.id, 'up')} className="p-1 text-gray-400 hover:text-gray-700 rounded">
            <ArrowUp className="w-4 h-4" />
          </button>
          <button onClick={() => moveCell(cell.id, 'down')} className="p-1 text-gray-400 hover:text-gray-700 rounded">
            <ArrowDown className="w-4 h-4" />
          </button>
          <button onClick={() => deleteCell(cell.id)} className="p-1 text-gray-400 hover:text-red-600 rounded">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Cell Editor/Preview */}
      <div 
        className={`p-4 ${cell.type !== 'table' && cell.type !== 'plot' ? 'cursor-text' : ''} min-h-[60px]`}
        onClick={() => {
          if (!isEditing && cell.type !== 'table' && cell.type !== 'plot') {
            setIsEditing(true);
          }
        }}
      >
        {isEditing && cell.type !== 'table' && cell.type !== 'plot' ? (
          <div className="relative">
            <textarea
              autoFocus
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              className="w-full min-h-[100px] p-3 font-mono text-sm bg-gray-50 border border-blue-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
              placeholder={cell.type === 'typst' ? 'Type typst here...' : 'Type code here...'}
            />
            <div className="absolute bottom-2 right-2 text-xs text-gray-400 font-mono">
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
      </div>
    </div>
  );
}
