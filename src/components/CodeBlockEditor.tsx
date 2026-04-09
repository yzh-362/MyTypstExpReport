import React, { useState, useEffect, useRef } from 'react';
import { CodeBlockData } from '../store/useNotebookStore';
import { Play, RotateCcw, Terminal, Copy, Check } from 'lucide-react';

interface CodeBlockEditorProps {
  data: CodeBlockData;
  onChange: (data: CodeBlockData) => void;
  readOnly?: boolean;
}

// Global pyodide instance
let pyodideInstance: any = null;
let pyodideLoading: Promise<any> | null = null;

const loadPyodide = async () => {
  if (pyodideInstance) return pyodideInstance;
  if (pyodideLoading) return pyodideLoading;
  
  pyodideLoading = new Promise(async (resolve) => {
    // @ts-ignore
    const loadPyodideScript = () => {
      return new Promise<void>((resolve, reject) => {
        if ((window as any).loadPyodide) {
          resolve();
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js';
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load Pyodide'));
        document.head.appendChild(script);
      });
    };

    try {
      await loadPyodideScript();
      // @ts-ignore
      pyodideInstance = await window.loadPyodide({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/',
        stdout: (text: string) => {
          console.log('Python stdout:', text);
        },
        stderr: (text: string) => {
          console.error('Python stderr:', text);
        },
      });
      
      // Install common packages
      await pyodideInstance.loadPackage(['numpy', 'matplotlib', 'pandas']);
      resolve(pyodideInstance);
    } catch (error) {
      console.error('Failed to load Pyodide:', error);
      resolve(null);
    }
  });
  
  return pyodideLoading;
};

export default function CodeBlockEditor({ data, onChange, readOnly = false }: CodeBlockEditorProps) {
  const [localData, setLocalData] = useState<CodeBlockData>(data);
  const [isRunning, setIsRunning] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);

  const updateField = <K extends keyof CodeBlockData>(field: K, value: CodeBlockData[K]) => {
    if (readOnly) return;
    const newData = { ...localData, [field]: value };
    setLocalData(newData);
    onChange(newData);
  };

  const executeCode = async () => {
    if (isRunning || isLoading) return;
    
    setIsLoading(true);
    updateField('output', 'Loading Python environment...');
    
    try {
      const pyodide = await loadPyodide();
      if (!pyodide) {
        updateField('output', 'Error: Failed to load Python environment');
        return;
      }

      setIsLoading(false);
      setIsRunning(true);
      updateField('output', 'Running...');

      // Capture stdout
      let output = '';
      pyodide.setStdout({ batched: (text: string) => {
        output += text + '\n';
      }});
      pyodide.setStderr({ batched: (text: string) => {
        output += 'Error: ' + text + '\n';
      }});

      // Execute code
      try {
        await pyodide.runPythonAsync(localData.code);
        updateField('output', output || 'Code executed successfully (no output)');
        updateField('executed', true);
      } catch (err: any) {
        updateField('output', `Error: ${err.message}`);
      }
    } catch (error: any) {
      updateField('output', `Error: ${error.message}`);
    } finally {
      setIsRunning(false);
      setIsLoading(false);
    }
  };

  const clearOutput = () => {
    updateField('output', '');
    updateField('executed', false);
  };

  const copyCode = () => {
    navigator.clipboard.writeText(localData.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getLineNumbers = (text: string) => {
    const lines = text.split('\n');
    return lines.map((_, i) => i + 1).join('\n');
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b border-gray-200">
        <div className="flex items-center space-x-2">
          <Terminal className="w-4 h-4 text-gray-500" />
          <span className="text-xs text-gray-600">Python</span>
          {!readOnly ? (
            <select
              value={localData.language}
              onChange={(e) => updateField('language', e.target.value as any)}
              className="text-xs bg-transparent border-none text-gray-600 focus:ring-0 cursor-pointer"
            >
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
              <option value="typst">Typst</option>
            </select>
          ) : (
            <span className="text-xs text-gray-500 capitalize">{localData.language}</span>
          )}
        </div>
        <div className="flex items-center space-x-1">
          <button
            onClick={copyCode}
            className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded"
            title="复制代码"
          >
            {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
          </button>
          {!readOnly && (
            <>
              <button
                onClick={clearOutput}
                className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded"
                title="清除输出"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={executeCode}
                disabled={isRunning || isLoading}
                className="flex items-center space-x-1 px-3 py-1.5 bg-green-600 text-white text-xs rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Play className="w-3 h-3" />
                <span>{isLoading ? '加载中...' : isRunning ? '运行中...' : '运行'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Code Editor */}
      <div className="relative">
        <div className="flex">
          <div className="bg-gray-100 text-gray-400 text-xs font-mono py-3 px-2 text-right select-none border-r border-gray-200">
            <pre className="m-0 leading-5">{getLineNumbers(localData.code)}</pre>
          </div>
          <textarea
            value={localData.code}
            onChange={(e) => updateField('code', e.target.value)}
            readOnly={readOnly}
            className="flex-1 p-3 font-mono text-sm bg-gray-50 border-none focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500 resize-none"
            rows={6}
            placeholder={`# 在此输入Python代码
import numpy as np

# 示例: 计算数据
x = np.array([1, 2, 3, 4, 5])
y = x ** 2
print(f"结果: {y}")`}
            spellCheck={false}
          />
        </div>
      </div>

      {/* Output */}
      {(localData.output || localData.executed) && (
        <div className="border-t border-gray-200">
          <div className="px-3 py-1 bg-gray-100 text-xs text-gray-500 border-b border-gray-200">
            输出
          </div>
          <div 
            ref={outputRef}
            className="p-3 font-mono text-sm bg-gray-900 text-green-400 min-h-[60px] max-h-48 overflow-auto"
          >
            {localData.output || 'No output'}
          </div>
        </div>
      )}

      {/* Typst Preview */}
      <div className="p-3 bg-gray-50 border-t border-gray-200">
        <div className="text-xs text-gray-500 mb-2">Typst 代码预览:</div>
        <pre className="text-xs font-mono text-gray-700 whitespace-pre-wrap">
          {`\`\`\`python
${localData.code}
\`\`\``}
        </pre>
      </div>
    </div>
  );
}
