import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNotebookStore, Cell } from '../store/useNotebookStore';
import NotebookCell from '../components/NotebookCell';
import AIChatWindow from '../components/AIChatWindow';
import { ArrowLeft, Save, Download, FileText, Code, Type, Play, MessageSquare, Table as TableIcon, LineChart, Sparkles } from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { cells, setCells, addCell } = useNotebookStore();
  const [title, setTitle] = useState('Untitled Report');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [compiling, setCompiling] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInitialMessage, setChatInitialMessage] = useState<string | undefined>();

  useEffect(() => {
    if (!id || !user) return;

    const docRef = doc(db, 'reports', id);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setTitle(data.title);
        try {
          const parsedCells = JSON.parse(data.cells);
          if (loading) {
            setCells(parsedCells);
            setLoading(false);
          }
        } catch (e) {
          console.error("Failed to parse cells", e);
          setLoading(false);
        }
      } else {
        navigate('/');
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `reports/${id}`);
    });

    return () => unsubscribe();
  }, [id, user, loading, navigate, setCells]);

  const saveReport = async () => {
    if (!id || !user) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'reports', id), {
        title,
        cells: JSON.stringify(cells),
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reports/${id}`);
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => {
      saveReport();
    }, 2000);
    return () => clearTimeout(timer);
  }, [cells, title]);

  const sanitizeTypstContent = (content: string) => {
    if (!content) return '';
    let sanitized = content;
    // Convert Markdown headings to Typst headings
    sanitized = sanitized.replace(/^####\s/gm, '==== ');
    sanitized = sanitized.replace(/^###\s/gm, '=== ');
    sanitized = sanitized.replace(/^##\s/gm, '== ');
    sanitized = sanitized.replace(/^#\s/gm, '= ');
    
    // Escape < if it's not part of a valid Typst label <name> to prevent unclosed label errors
    sanitized = sanitized.replace(/<(?![a-zA-Z0-9_-]+>)/g, '\\<');
    
    return sanitized;
  };

  const generateTypstCode = () => {
    let typstContent = `#import "report-template.typ": *\n\n`;
    typstContent += `#show: experiment-report.with(\n  college: my-info.college,\n  major: my-info.major,\n  course: "课程名称",\n  location: "实验地点",\n  student-id: my-info.student-id,\n  name: my-info.name,\n  project: "${title}"\n)\n\n`;
    
    cells.forEach(cell => {
      if (cell.sectionName && cell.type !== 'table') {
        let sName = cell.sectionName.trim();
        // Convert Markdown headings in sectionName
        sName = sName.replace(/^####\s/, '==== ');
        sName = sName.replace(/^###\s/, '=== ');
        sName = sName.replace(/^##\s/, '== ');
        sName = sName.replace(/^#\s/, '= ');

        if (sName.startsWith('=')) {
          typstContent += `${sName}\n`;
        } else {
          typstContent += `= ${sName}\n`;
        }
      }
      if (cell.type === 'code') {
        typstContent += `\`\`\`python\n${cell.content}\n\`\`\`\n\n`;
      } else if (cell.type === 'typst') {
        typstContent += `${sanitizeTypstContent(cell.content)}\n\n`;
      } else if (cell.type === 'table') {
        if (cell.data && Array.isArray(cell.data)) {
          const rows = cell.data.length;
          const cols = rows > 0 ? cell.data[0].length : 0;
          if (rows > 0 && cols > 0) {
            let tableStr = `#table(\n  columns: ${cols},\n`;
            cell.data.forEach((row: string[]) => {
              row.forEach((cellData: string) => {
                tableStr += `  [${cellData || ''}],\n`;
              });
            });
            tableStr += `)\n`;
            
            if (cell.sectionName) {
              typstContent += `#figure(\n  ${tableStr},\n  caption: "${cell.sectionName}"\n)\n\n`;
            } else {
              typstContent += tableStr + '\n';
            }
          }
        }
      } else if (cell.type === 'plot') {
        const plotData = cell.data;
        if (plotData && plotData.tableId) {
          const tableCell = cells.find(c => c.id === plotData.tableId);
          if (tableCell && tableCell.data && Array.isArray(tableCell.data)) {
            const table = tableCell.data as string[][];
            // Extract X and Y columns, skip header if it's not a number
            const xColIdx = plotData.xCol ?? 0;
            const yColIdx = plotData.yCol ?? 1;
            
            const xValues: number[] = [];
            const yValues: number[] = [];
            
            table.forEach((row, idx) => {
              const xVal = parseFloat(row[xColIdx]);
              const yVal = parseFloat(row[yColIdx]);
              if (!isNaN(xVal) && !isNaN(yVal)) {
                xValues.push(xVal);
                yValues.push(yVal);
              }
            });

            if (xValues.length > 0 && yValues.length > 0) {
              const xStr = `(${xValues.join(', ')})`;
              const yStr = `(${yValues.join(', ')})`;
              
              if (plotData.type === 'bar') {
                typstContent += `#simple-bar-chart(${yStr}, title: "${plotData.title || ''}")\n\n`;
              } else {
                let plotCmd = `#simple-line-plot(\n  ${xStr},\n  ${yStr},\n`;
                if (plotData.title) plotCmd += `  title: "${plotData.title}",\n`;
                if (plotData.xLabel) plotCmd += `  x-label: "${plotData.xLabel}",\n`;
                if (plotData.yLabel) plotCmd += `  y-label: "${plotData.yLabel}",\n`;
                if (plotData.type === 'scatter') plotCmd += `  smooth: false,\n`;
                if (plotData.regression) plotCmd += `  regression-data: linear-regression(${xStr}, ${yStr}),\n`;
                plotCmd += `)\n\n`;
                typstContent += plotCmd;
              }
            }
          }
        }
      }
    });
    return typstContent;
  };

  const compilePreview = async () => {
    setCompiling(true);
    setCompileError(null);
    try {
      const typstCode = generateTypstCode();
      
      // Generate dynamic config.toml
      const studentId = user?.email?.split('@')[0] || '20260000';
      const configToml = `name = "${user?.displayName || 'Student'}"\nstudent-id = "${studentId}"\ncollege = "化学化工学院"\nmajor = "化学"\n`;

      const response = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ typstCode, configToml })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Compilation failed');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
    } catch (error: any) {
      console.error('Compile error:', error);
      setCompileError(error.message);
    } finally {
      setCompiling(false);
    }
  };

  const exportTypst = async () => {
    try {
      const typstContent = generateTypstCode();
      const zip = new JSZip();
      zip.file('main.typ', typstContent);
      
      const templateRes = await fetch('/report-template.typ');
      const templateText = await templateRes.text();
      zip.file('report-template.typ', templateText);

      const studentId = user?.email?.split('@')[0] || '20260000';
      const configToml = `name = "${user?.displayName || 'Student'}"\nstudent-id = "${studentId}"\ncollege = "化学化工学院"\nmajor = "化学"\n`;
      zip.file('config.toml', configToml);

      const content = await zip.generateAsync({ type: 'blob' });
      saveAs(content, `${title.replace(/\\s+/g, '_')}.zip`);
    } catch (error) {
      console.error('Failed to export zip', error);
      alert('Failed to export report files.');
    }
  };

  const translateError = (errorMsg: string) => {
    if (!errorMsg) return '';
    let translated = errorMsg;
    const translations: Record<string, string> = {
      'expected': '预期 (expected)',
      'found': '找到 (found)',
      'unknown variable': '未知变量 (unknown variable)',
      'unclosed': '未闭合 (unclosed)',
      'expected closing brace': '预期闭合大括号 (expected closing brace)',
      'expected bracket': '预期方括号 (expected bracket)',
      'expected string': '预期字符串 (expected string)',
      'expected identifier': '预期标识符 (expected identifier)',
      'expected expression': '预期表达式 (expected expression)',
      'cannot access': '无法访问 (cannot access)',
      'does not exist': '不存在 (does not exist)',
      'missing argument': '缺少参数 (missing argument)',
      'unexpected argument': '意外的参数 (unexpected argument)',
      'invalid type': '无效类型 (invalid type)',
      'failed to load file': '无法加载文件 (failed to load file)',
      'file not found': '文件未找到 (file not found)',
    };
    
    for (const [eng, chn] of Object.entries(translations)) {
      translated = translated.replace(new RegExp(eng, 'gi'), chn);
    }
    return translated;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-white shadow-sm border-b shrink-0 z-20">
        <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-4 flex-1">
            <button
              onClick={() => navigate('/')}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="text-xl font-bold text-gray-900 bg-transparent border-none focus:ring-0 p-0 w-full max-w-md"
              placeholder="Report Title"
            />
          </div>
          <div className="flex items-center space-x-3">
            <span className="text-xs text-gray-500">
              {saving ? 'Saving...' : 'Saved'}
            </span>
            <button
              onClick={() => setIsChatOpen(!isChatOpen)}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded-md transition-colors text-sm font-medium ${isChatOpen ? 'bg-blue-100 text-blue-700' : 'bg-white border text-gray-700 hover:bg-gray-50'}`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>AI Assistant</span>
            </button>
            <button
              onClick={compilePreview}
              disabled={compiling}
              className="flex items-center space-x-1 px-3 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              <Play className="w-4 h-4" />
              <span>{compiling ? 'Compiling...' : 'Compile Preview'}</span>
            </button>
            <button
              onClick={exportTypst}
              className="flex items-center space-x-1 px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-sm font-medium"
            >
              <Download className="w-4 h-4" />
              <span>Export ZIP</span>
            </button>
          </div>
        </div>
      </header>

      {/* Two Column Layout */}
      <main className="flex-1 flex overflow-hidden">
        {/* Left Column: Editor */}
        <div className="flex-1 h-full overflow-y-auto p-4 sm:p-6 border-r bg-gray-50">
          <div className="max-w-3xl mx-auto pb-32">
            {cells.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-lg border border-dashed border-gray-300">
                <p className="text-gray-500 mb-4">This report is empty.</p>
                <div className="flex justify-center space-x-2">
                  <button onClick={() => addCell(-1, 'typst')} className="flex items-center space-x-1 px-3 py-2 bg-gray-100 rounded hover:bg-gray-200">
                    <Type className="w-4 h-4" /><span>Add Typst</span>
                  </button>
                  <button onClick={() => addCell(-1, 'code')} className="flex items-center space-x-1 px-3 py-2 bg-gray-100 rounded hover:bg-gray-200">
                    <Code className="w-4 h-4" /><span>Add Code</span>
                  </button>
                  <button onClick={() => addCell(-1, 'table')} className="flex items-center space-x-1 px-3 py-2 bg-gray-100 rounded hover:bg-gray-200">
                    <TableIcon className="w-4 h-4" /><span>Add Table</span>
                  </button>
                  <button onClick={() => addCell(-1, 'plot')} className="flex items-center space-x-1 px-3 py-2 bg-gray-100 rounded hover:bg-gray-200">
                    <LineChart className="w-4 h-4" /><span>Add Plot</span>
                  </button>
                </div>
              </div>
            ) : (
              (() => {
                let currentIndent = 0;
                return cells.map((cell, index) => {
                  let cellIndent = currentIndent;
                  if (cell.type === 'typst' && cell.sectionName) {
                    const match = cell.sectionName.match(/^(=+)/);
                    if (match) {
                      currentIndent = match[1].length - 1;
                      cellIndent = currentIndent;
                    }
                  } else if (cell.type !== 'typst') {
                    // Non-typst cells are sub-blocks, indent them slightly more than the current heading
                    cellIndent = currentIndent + 1;
                  }
                  return <NotebookCell key={cell.id} cell={cell} index={index} indentLevel={cellIndent} />;
                });
              })()
            )}
          </div>
        </div>

        {/* Right Column: Live Preview */}
        <div className="flex-1 h-full bg-gray-200 flex flex-col relative">
          {compileError && (
            <div className="absolute top-0 left-0 right-0 bg-red-100 border-b border-red-300 text-red-800 p-4 z-10 overflow-auto max-h-48 text-sm font-mono flex flex-col">
              <div className="flex justify-between items-start mb-2">
                <strong>编译错误 (Compilation Error):</strong>
                <button 
                  onClick={() => {
                    setChatInitialMessage(`我的 Typst 代码编译报错了，请帮我修复。报错信息如下：\n\`\`\`\n${compileError}\n\`\`\``);
                    setIsChatOpen(true);
                  }}
                  className="flex items-center space-x-1 px-2 py-1 bg-red-600 text-white rounded hover:bg-red-700 text-xs font-sans"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>AI 自动修复</span>
                </button>
              </div>
              <pre className="mt-2 whitespace-pre-wrap">
                {translateError(compileError)}
              </pre>
            </div>
          )}
          
          {pdfUrl ? (
            <iframe 
              src={pdfUrl} 
              className="w-full h-full border-none"
              title="PDF Preview"
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
              <FileText className="w-16 h-16 mb-4 opacity-50" />
              <p>Click "Compile Preview" to see the PDF</p>
            </div>
          )}
        </div>

        {/* AI Chat Window */}
        {isChatOpen && (
          <AIChatWindow 
            onClose={() => {
              setIsChatOpen(false);
              setChatInitialMessage(undefined);
            }} 
            initialMessage={chatInitialMessage}
          />
        )}
      </main>
    </div>
  );
}
