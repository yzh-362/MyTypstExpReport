import React, { useState, useEffect, useRef } from 'react';
import { Cell, CellType, useNotebookStore } from '../store/useNotebookStore';
import { Trash2, ArrowUp, ArrowDown, Type, LineChart, HelpCircle, Terminal, Table, Sparkles, Indent, Outdent, Lock } from 'lucide-react';
import { cn } from '../lib/utils';
import PlotEditor from './PlotEditor';
import QuestionEditor from './QuestionEditor';
import CodeBlockEditor from './CodeBlockEditor';
import TableV2Editor from './TableV2Editor';
import { apiClient } from '../api/client';

interface NotebookCellProps {
  cell: Cell;
  index: number;
  readOnly?: boolean;
}

const cellTypeConfig: Record<CellType, { label: string; icon: React.ReactNode; color: string }> = {
  typst: { label: 'Typst 文本', icon: <Type className="w-4 h-4" />, color: 'blue' },
  plot: { label: '图表', icon: <LineChart className="w-4 h-4" />, color: 'green' },
  question: { label: '思考题', icon: <HelpCircle className="w-4 h-4" />, color: 'purple' },
  'code-block': { label: '代码块', icon: <Terminal className="w-4 h-4" />, color: 'orange' },
  'table-v2': { label: '表格', icon: <Table className="w-4 h-4" />, color: 'cyan' },
};

export default function NotebookCell({ cell, index, readOnly = false }: NotebookCellProps) {
  const { updateCell, deleteCell, moveCell, changeCellType, addCell, adjustIndent } = useNotebookStore();
  const [isEditing, setIsEditing] = useState(!readOnly && cell.content === '' && cell.type === 'typst');
  const [content, setContent] = useState(cell.content);
  const [isGenerating, setIsGenerating] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setContent(cell.content);
  }, [cell.content]);

  // Auto-resize textarea to match content
  useEffect(() => {
    if (textareaRef.current && isEditing) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [content, isEditing]);

  const handleBlur = () => {
    if (readOnly) return;
    updateCell(cell.id, content);
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleBlur();
    }
  };

  const generateWithAI = async () => {
    if (!content.trim()) return;
    setIsGenerating(true);
    try {
      const response = await apiClient.generateCell(content, cell.type);
      if (response.reply) {
        setContent(response.reply);
        updateCell(cell.id, response.reply);
      }
    } catch (error) {
      console.error('AI Generation error:', error);
      alert('AI 生成内容失败，请检查 API 密钥');
    } finally {
      setIsGenerating(false);
    }
  };

  // Calculate line numbers
  const getLineNumbers = (text: string) => {
    const lines = text.split('\n');
    return lines.map((_, i) => i + 1).join('\n');
  };

  const renderContent = () => {
    switch (cell.type) {
      case 'typst':
        return (
          <div className="relative">
            <div className="flex">
              <div className="bg-blue-100 text-blue-500 text-xs font-mono py-4 px-2 text-right select-none border-r border-blue-200">
                <pre className="m-0 leading-5">{getLineNumbers(content || '// Empty Typst cell')}</pre>
              </div>
              <pre className="bg-blue-50 p-4 rounded-r-md overflow-x-auto font-mono text-sm border border-l-0 border-blue-100 flex-1 whitespace-pre-wrap break-all leading-5">
                <code className="text-blue-900">{content || '// Empty Typst cell'}</code>
              </pre>
            </div>
          </div>
        );
      
      case 'plot':
        return (
          <PlotEditor
            data={cell.data as any}
            onChange={(data) => !readOnly && updateCell(cell.id, { data })}
            readOnly={readOnly}
          />
        );

      case 'question':
        return (
          <QuestionEditor
            data={cell.data as any}
            onChange={(data) => !readOnly && updateCell(cell.id, { data })}
            readOnly={readOnly}
          />
        );

      case 'code-block':
        return (
          <CodeBlockEditor
            data={cell.data as any}
            onChange={(data) => !readOnly && updateCell(cell.id, { data })}
            readOnly={readOnly}
          />
        );

      case 'table-v2':
        return (
          <TableV2Editor
            data={cell.data as any}
            onChange={(data) => !readOnly && updateCell(cell.id, { data })}
            readOnly={readOnly}
          />
        );
      
      default:
        return null;
    }
  };

  const isVisualType = ['plot', 'question', 'code-block', 'table-v2'].includes(cell.type);
  const typeConfig = cellTypeConfig[cell.type];

  const indentLevel = cell.indentLevel ?? 0;
  const indentMargin = indentLevel * 24; // 24px per indent level

  return (
    <div 
      className="group relative flex flex-col mb-4 bg-white rounded-lg border border-gray-200 shadow-sm hover:border-blue-300 transition-colors"
      style={{ marginLeft: `${indentMargin}px` }}
    >
      {/* Cell Controls */}
      <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b border-gray-200 rounded-t-lg">
        <div className="flex items-center space-x-2 flex-1 min-w-0">
          <span className="text-xs font-mono text-gray-500 flex-shrink-0">[{index + 1}]</span>
          {readOnly && (
            <span className="flex items-center text-xs text-amber-600 flex-shrink-0">
              <Lock className="w-3 h-3 mr-1" />
              只读
            </span>
          )}
          {!readOnly && (
            <select
              value={cell.type}
              onChange={(e) => changeCellType(cell.id, e.target.value as CellType)}
              className="text-xs bg-transparent border-none text-gray-600 focus:ring-0 cursor-pointer flex-shrink-0"
            >
              <option value="typst">文本</option>
              <option value="plot">图表</option>
              <option value="question">思考题</option>
              <option value="code-block">代码</option>
              <option value="table-v2">表格</option>
            </select>
          )}
          {readOnly && (
            <span className="text-xs text-gray-600 flex-shrink-0">
              {cellTypeConfig[cell.type].label}
            </span>
          )}
          {cell.type === 'typst' && (
            <input
              type="text"
              value={cell.sectionName || ''}
              onChange={(e) => !readOnly && updateCell(cell.id, { sectionName: e.target.value })}
              placeholder="章节名称"
              readOnly={readOnly}
              className="text-sm bg-transparent border-none text-gray-800 font-semibold focus:ring-0 flex-1 min-w-0 placeholder-gray-400"
            />
          )}
        </div>
        {!readOnly && (
          <div className="flex items-center space-x-0.5 flex-shrink-0 ml-2">
            {/* Indent controls - compact */}
            <div className="flex items-center bg-gray-100 rounded-md px-1">
              <button
                onClick={() => adjustIndent(cell.id, -1)}
                disabled={(cell.indentLevel ?? 0) === 0}
                className="p-1 text-gray-500 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed"
                title="减少缩进"
              >
                <Outdent className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs text-gray-600 w-3 text-center">{cell.indentLevel ?? 0}</span>
              <button
                onClick={() => adjustIndent(cell.id, 1)}
                className="p-1 text-gray-500 hover:text-blue-600"
                title="增加缩进"
              >
                <Indent className="w-3.5 h-3.5" />
              </button>
            </div>
            {cell.type === 'typst' && (
              <button onClick={generateWithAI} disabled={isGenerating} className="p-1.5 text-gray-500 hover:text-purple-600 rounded disabled:opacity-50" title="AI 生成">
                <Sparkles className={cn("w-3.5 h-3.5", isGenerating && "animate-pulse text-purple-600")} />
              </button>
            )}
            <div className="w-px h-4 bg-gray-300 mx-0.5" />
            <button onClick={() => moveCell(cell.id, 'up')} className="p-1.5 text-gray-500 hover:text-gray-700 rounded" title="上移">
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => moveCell(cell.id, 'down')} className="p-1.5 text-gray-500 hover:text-gray-700 rounded" title="下移">
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => deleteCell(cell.id)} className="p-1.5 text-gray-500 hover:text-red-600 rounded" title="删除">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Cell Editor/Preview */}
      <div 
        className={`${!isVisualType ? 'cursor-text' : ''}`}
        onClick={() => {
          if (!isEditing && !isVisualType) {
            setIsEditing(true);
          }
        }}
      >
        {isEditing && !isVisualType ? (
          <div className="relative flex">
            {/* Line numbers for editor */}
            <div className="bg-gray-200 text-gray-500 text-xs font-mono py-3 px-2 text-right select-none border-r border-gray-300">
              <pre className="m-0 leading-5">{getLineNumbers(content)}</pre>
            </div>
            <textarea
              ref={textareaRef}
              autoFocus
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              className="flex-1 p-3 font-mono text-sm bg-gray-50 border border-blue-300 rounded-r-md focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none overflow-hidden whitespace-pre-wrap break-all leading-5"
              placeholder="在此输入 Typst 代码..."
              style={{ minHeight: '100px' }}
            />
            <div className="absolute bottom-2 right-2 text-xs text-gray-400 font-mono bg-gray-50 px-2 py-1 rounded">
              Ctrl+Enter 保存
            </div>
          </div>
        ) : (
          renderContent()
        )}
      </div>

      {/* Add Cell Buttons (Bottom) */}
      {!readOnly && (
        <div className="absolute -bottom-3 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity flex space-x-1 bg-white border border-gray-200 rounded-full shadow-sm p-1 z-10">
          <button onClick={() => addCell(index, 'typst')} className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-full" title="添加 Typst 文本">
            <Type className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => addCell(index, 'plot')} className="p-1.5 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded-full" title="添加图表">
            <LineChart className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => addCell(index, 'question')} className="p-1.5 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-full" title="添加思考题">
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => addCell(index, 'code-block')} className="p-1.5 text-gray-500 hover:text-orange-600 hover:bg-orange-50 rounded-full" title="添加代码块">
            <Terminal className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => addCell(index, 'table-v2')} className="p-1.5 text-gray-500 hover:text-cyan-600 hover:bg-cyan-50 rounded-full" title="添加表格">
            <Table className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
