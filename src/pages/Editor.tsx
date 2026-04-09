import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../api/client';
import { useNotebookStore } from '../store/useNotebookStore';
import NotebookCell from '../components/NotebookCell';
import AIChatWindow from '../components/AIChatWindow';
import { ArrowLeft, Save, Download, FileText, Type, Play, MessageSquare, Upload, Eye, EyeOff, LineChart, HelpCircle, Terminal, Table, Image as ImageIcon, Loader2, CheckCircle } from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

// Debounce hook
function useDebounce<T extends (...args: any[]) => any>(
  callback: T,
  delay: number
): (...args: Parameters<T>) => void {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  return useCallback(
    (...args: Parameters<T>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        callback(...args);
      }, delay);
    },
    [callback, delay]
  );
}

// Deep compare cells to avoid unnecessary re-renders
function useCellsHash(cells: any[]) {
  const hashRef = useRef('');
  const cellsJson = JSON.stringify(cells);
  if (cellsJson !== hashRef.current) {
    hashRef.current = cellsJson;
  }
  return hashRef.current;
}

export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { cells, setCells, addCell, templateContent, setTemplateContent } = useNotebookStore();
  const [title, setTitle] = useState('未命名报告');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [compiling, setCompiling] = useState(false);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [autoCompile, setAutoCompile] = useState(true);
  const [queueStatus, setQueueStatus] = useState<string>('');
  const [college, setCollege] = useState('化学化工学院');
  const [major, setMajor] = useState('化学');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);
  const previewRef = useRef<HTMLIFrameElement>(null);
  const pdfUrlRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Use hash to avoid infinite re-renders
  const cellsHash = useCellsHash(cells);

  // Track last compiled content to avoid duplicate compilations
  const lastCompiledRef = useRef({ code: '', title: '' });



  useEffect(() => {
    if (!id) {
      navigate('/');
      return;
    }
    loadReport();
    
    // Cleanup on unmount
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [id]);

  // Load template from backend
  const loadTemplate = async () => {
    try {
      const response = await fetch('/api/packages/template');
      if (response.ok) {
        const content = await response.text();
        setTemplateContent(content);
      }
    } catch (e) {
      console.warn('Failed to load template:', e);
    }
  };

  const loadReport = async () => {
    try {
      // Load template first
      await loadTemplate();

      const report = await apiClient.getReport(id!);
      setTitle(report.title);
      setCells(report.cells || []);
      setIsSubmitted(report.is_submitted);
      setSubmittedAt(report.submitted_at);
    } catch (error) {
      console.error('Failed to load report:', error);
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const saveReport = async () => {
    if (!id || saving || isSubmitted) return;

    // Cancel previous request if exists
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    abortControllerRef.current = new AbortController();
    setSaving(true);

    try {
      await apiClient.updateReport(id, {
        title,
        cells: cells,
      }, abortControllerRef.current.signal);
    } catch (error: any) {
      if (error.name === 'AbortError') {
        // Request was cancelled, ignore
        return;
      }
      console.error('Failed to save report:', error);
      if (error.message?.includes('submitted')) {
        alert('报告已提交，无法修改');
        setIsSubmitted(true);
      }
    } finally {
      setSaving(false);
      abortControllerRef.current = null;
    }
  };

  // Auto-save with debounce
  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => {
      saveReport();
    }, 2000);
    return () => clearTimeout(timer);
  }, [cellsHash, title, loading]);

  // Generate Typst body content from cells (without library imports and definitions)
  const generateTypstBody = useCallback(() => {
    let typstContent = '';

    cells.forEach(cell => {
      // Use cell's indent level for indentation
      const indentLevel = cell.indentLevel ?? 0;
      const indent = '  '.repeat(indentLevel);

      // Add section heading if exists
      // Use indentLevel to determine heading level: = (level 0), == (level 1), === (level 2), etc.
      if (cell.sectionName) {
        const headingLevel = Math.min(indentLevel + 1, 6);  // Max 6 levels
        const headingMarks = '='.repeat(headingLevel);
        typstContent += `${headingMarks} ${cell.sectionName}\n\n`;
      }

      switch (cell.type) {
        case 'typst':
          // Apply indentation to preserve relative indentation within the block
          const lines = cell.content.split('\n');
          const baseIndent = indent;
          const indentedContent = lines.map((line: string, idx: number) => {
            if (idx === 0) return `${baseIndent}${line}`;
            // Preserve relative indentation for subsequent lines
            return `${baseIndent}${line}`;
          }).join('\n');
          typstContent += `${indentedContent}\n\n`;
          break;

        case 'plot': {
          const plotData = cell.data as any;
          if (!plotData) break;

          if (plotData.type === 'heatmap') {
            // Heatmap
            const matrixStr = plotData.matrix?.map((row: number[]) => `(${row.join(', ')})`).join(', ') || '';
            typstContent += `${indent}#simple-heatmap((${matrixStr}), cell-size: ${plotData.cellSize || 20}pt)\n\n`;
          } else if (plotData.type === 'bar') {
            // Bar chart
            const yStr = `(${plotData.yValues?.join(', ') || ''})`;
            typstContent += `${indent}#simple-bar-chart(${yStr}`;
            if (plotData.title) typstContent += `, width: 10cm, height: 6.5cm`;
            typstContent += `)\n\n`;
          } else {
            // Line/Scatter/Smooth plot
            const xStr = `(${plotData.xValues?.join(', ') || ''})`;
            const yStr = `(${plotData.yValues?.join(', ') || ''})`;

            typstContent += `${indent}#simple-line-plot(\n`;
            typstContent += `${indent}  ${xStr},\n`;
            typstContent += `${indent}  ${yStr},\n`;
            if (plotData.title) typstContent += `${indent}  title: "${plotData.title}",\n`;
            if (plotData.xLabel) typstContent += `${indent}  x-label: "${plotData.xLabel}",\n`;
            if (plotData.yLabel) typstContent += `${indent}  y-label: "${plotData.yLabel}",\n`;
            typstContent += `${indent}  show-points: ${plotData.showPoints ?? true},\n`;
            if (plotData.type === 'smooth') typstContent += `${indent}  smooth: true,\n`;
            if (plotData.showRegression) {
              typstContent += `${indent}  regression-data: linear-regression(${xStr}, ${yStr}),\n`;
            }
            typstContent += `${indent})\n\n`;
          }
          break;
        }

        case 'question': {
          const questionData = cell.data as any;
          if (!questionData) break;

          typstContent += `${indent}#question-box(title: "${questionData.title || '问题与思考'}")[`;
          questionData.questions?.forEach((q: string) => {
            typstContent += `\n${indent}  + ${q || ''}`;
          });
          typstContent += `\n${indent}]\n\n`;
          break;
        }

        case 'code-block': {
          const codeData = cell.data as any;
          if (!codeData) break;

          const lang = codeData.language || 'python';
          // Code blocks should not be indented (they are block-level)
          typstContent += `\`\`\`${lang}\n${codeData.code || ''}\n\`\`\`\n\n`;
          break;
        }

        case 'table-v2': {
          const tableData = cell.data as any;
          if (!tableData) break;

          const headers = tableData.headers?.map((h: string) => `[${h || ''}]`).join(', ') || '';
          // Use tableData.data instead of tableData.cells (based on TableV2Data interface)
          const tableCells = tableData.data || tableData.cells || [];
          const cellsData = tableCells.map((row: string[]) =>
            row.map((c: string) => `[${c || ''}]`).join(', ')
          ).join(',\n    ') || '';

          typstContent += `${indent}#figure(\n`;
          typstContent += `${indent}  table(\n`;
          typstContent += `${indent}    columns: ${tableData.cols || 3},\n`;
          typstContent += `${indent}    ${headers},\n`;
          typstContent += `${indent}    ${cellsData}\n`;
          typstContent += `${indent}  ),\n`;
          typstContent += `${indent}  caption: "${tableData.caption || '表格'}"\n`;
          typstContent += `${indent})\n\n`;
          break;
        }


      }
    });
    return typstContent;
  }, [cells]);

  // Generate full Typst code (for export and template submission)
  const generateTypstCode = useCallback(() => {
    const studentId = user?.studentId || '20260000';
    const displayName = user?.displayName || 'Student';

    let fullCode = `#import "report-template.typ": *

#let my-info = (
  college: "${college || '化学化工学院'}",
  major: "${major || '化学'}",
  student-id: "${studentId}",
  name: "${displayName}"
)

#show: experiment-report.with(
  college: my-info.college,
  major: my-info.major,
  course: "课程名称",
  location: "实验地点",
  student-id: my-info.student-id,
  name: my-info.name,
  project: "${title}"
)

${generateTypstBody()}
`;
    return fullCode;
  }, [generateTypstBody, college, major, user, title]);

  // Backend compile function with queue
  const doCompile = useCallback(async () => {
    const bodyContent = generateTypstBody();

    // Build full code with metadata for backend
    const studentId = user?.studentId || '20260000';
    const displayName = user?.displayName || 'Student';

    const compileRequest = {
      body_content: bodyContent,
      metadata: {
        college: college || '化学化工学院',
        major: major || '化学',
        student_id: studentId,
        name: displayName,
        course: '课程名称',
        location: '实验地点',
        project: title
      },
      report_id: id // Pass report_id to check if PDF is cached
    };

    // Skip if already compiled this exact code
    const currentCodeHash = JSON.stringify(compileRequest);
    if (lastCompiledRef.current.code === currentCodeHash && lastCompiledRef.current.title === title) {
      return;
    }

    setCompiling(true);
    setCompileError(null);
    setQueueStatus('排队中...');

    try {
      // Revoke old PDF URL to free memory
      if (pdfUrlRef.current) {
        URL.revokeObjectURL(pdfUrlRef.current);
        pdfUrlRef.current = null;
      }

      setQueueStatus('编译中...');

      let pdfBlob: Blob;

      // Check if user is logged in
      const token = apiClient.getToken();
      if (token) {
        // Use normal compile endpoint for logged-in users
        pdfBlob = await apiClient.compileWithMetadata(compileRequest);
      } else {
        // Use dev compile endpoint for non-logged-in users
        setQueueStatus('获取开发令牌...');
        const totpStatus = await apiClient.getDevTotpStatus();

        if (!totpStatus.enabled || !totpStatus.configured) {
          throw new Error('开发模式未启用，请登录或启用开发模式');
        }

        const totpToken = totpStatus.current_token;
        if (!totpToken) {
          throw new Error('获取开发令牌失败');
        }

        setQueueStatus('开发模式编译中...');
        pdfBlob = await apiClient.devCompileWithMetadata(compileRequest, totpToken);
      }

      const newPdfUrl = URL.createObjectURL(pdfBlob);
      pdfUrlRef.current = newPdfUrl;
      setPdfUrl(newPdfUrl);
      lastCompiledRef.current = { code: JSON.stringify(compileRequest), title };
      setQueueStatus('');
    } catch (error: any) {
      console.error('Compile error:', error);
      let errorMessage = error.message || '编译失败';
      if (errorMessage === 'Compilation failed' || errorMessage === 'Compilation failed:') {
        errorMessage = '编译失败：请检查Typst代码语法或联系管理员';
      }
      setCompileError(errorMessage);
      setQueueStatus('');
    } finally {
      setCompiling(false);
    }
  }, [generateTypstBody, college, major, user, title]);

  // Debounced compile function for auto-compile
  const debouncedCompile = useDebounce(doCompile, 1500);

  // Auto-compile when cells or template change
  useEffect(() => {
    if (loading || !autoCompile || !templateContent) return;
    debouncedCompile();
  }, [cellsHash, title, autoCompile, loading, templateContent, debouncedCompile]);

  // Manual compile button handler
  const compilePreview = () => {
    // Force re-compile by clearing last compiled reference
    lastCompiledRef.current = { code: '', title: '' };
    doCompile();
  };

  const submitTemplate = async () => {
    setSubmitting(true);
    try {
      const typstCode = generateTypstCode();
      await apiClient.submitTemplate(typstCode);
      alert('模板提交成功');
    } catch (error: any) {
      console.error('Submit error:', error);
      if (error.message.includes('similarity')) {
        alert('提交被拒绝：内容与现有模板过于相似（95%阈值）');
      } else {
        alert('提交模板失败：' + error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const submitReport = async () => {
    if (!id || isSubmitted) return;

    if (!confirm('确定要提交报告吗？提交后报告将进入只读状态，无法再进行修改。')) {
      return;
    }

    setSubmittingReport(true);
    try {
      // Generate body content using the same function as real-time compilation
      const bodyContent = generateTypstBody();
      const response = await apiClient.submitReport(id, bodyContent);
      setIsSubmitted(true);
      setSubmittedAt(response.submitted_at);
      alert('报告提交成功！报告已进入只读状态。');
    } catch (error: any) {
      console.error('Submit report error:', error);
      alert('提交报告失败：' + error.message);
    } finally {
      setSubmittingReport(false);
    }
  };

  const exportTypst = async () => {
    try {
      const typstContent = generateTypstCode();
      const zip = new JSZip();
      zip.file('main.typ', typstContent);

      const response = await fetch('/public/report-template.typ');
      const templateText = await response.text();
      zip.file('report-template.typ', templateText);

      const studentId = user?.studentId || '20260000';
      const configToml = `name = "${user?.displayName || 'Student'}"\nstudent-id = "${studentId}"\ncollege = "化学化工学院"\nmajor = "化学"\n`;
      zip.file('config.toml', configToml);

      const content = await zip.generateAsync({ type: 'blob' });
      saveAs(content, `${title.replace(/\s+/g, '_')}.zip`);
    } catch (error) {
      console.error('导出失败', error);
      alert('导出报告文件失败');
    }
  };

  // Cleanup PDF URL on unmount
  useEffect(() => {
    return () => {
      if (pdfUrlRef.current) {
        URL.revokeObjectURL(pdfUrlRef.current);
        pdfUrlRef.current = null;
      }
    };
  }, []);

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
              placeholder="报告标题"
            />
          </div>
          <div className="flex items-center space-x-3">
            <span className="text-xs text-gray-500">
              {saving ? '保存中...' : '已保存'}
            </span>

            {/* Queue status indicator */}
            {queueStatus && (
              <span className="text-xs text-blue-600 flex items-center space-x-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>{queueStatus}</span>
              </span>
            )}

            {/* Auto-compile toggle */}
            <button
              onClick={() => setAutoCompile(!autoCompile)}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded-md transition-colors text-sm font-medium ${autoCompile ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}
              title={autoCompile ? '自动编译已启用' : '自动编译已禁用'}
            >
              {autoCompile ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              <span>Auto</span>
            </button>

            <button
              onClick={() => setIsChatOpen(!isChatOpen)}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded-md transition-colors text-sm font-medium ${isChatOpen ? 'bg-blue-100 text-blue-700' : 'bg-white border text-gray-700 hover:bg-gray-50'}`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>AI 助手</span>
            </button>

            <button
              onClick={compilePreview}
              disabled={compiling}
              className="flex items-center space-x-1 px-3 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              {compiling ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>{compiling ? '编译中...' : '编译'}</span>
            </button>
            {!isSubmitted && (
              <button
                onClick={submitReport}
                disabled={submittingReport}
                className="flex items-center space-x-1 px-3 py-1.5 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors text-sm font-medium disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                <span>{submittingReport ? '提交中...' : '提交报告'}</span>
              </button>
            )}
            {isSubmitted && (
              <span className="flex items-center space-x-1 px-3 py-1.5 bg-green-100 text-green-700 rounded-md text-sm font-medium">
                <CheckCircle className="w-4 h-4" />
                <span>已提交</span>
              </span>
            )}
            <button
              onClick={exportTypst}
              className="flex items-center space-x-1 px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-sm font-medium"
            >
              <Download className="w-4 h-4" />
              <span>导出</span>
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
                <p className="text-gray-500 mb-4">报告为空</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button onClick={() => addCell(-1, 'typst')} className="flex items-center space-x-1 px-3 py-2 bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
                    <Type className="w-4 h-4" /><span>Typst </span>
                  </button>
                  <button onClick={() => addCell(-1, 'plot')} className="flex items-center space-x-1 px-3 py-2 bg-green-100 text-green-700 rounded hover:bg-green-200">
                    <LineChart className="w-4 h-4" /><span></span>
                  </button>
                  <button onClick={() => addCell(-1, 'question')} className="flex items-center space-x-1 px-3 py-2 bg-purple-100 text-purple-700 rounded hover:bg-purple-200">
                    <HelpCircle className="w-4 h-4" /><span></span>
                  </button>
                  <button onClick={() => addCell(-1, 'code-block')} className="flex items-center space-x-1 px-3 py-2 bg-orange-100 text-orange-700 rounded hover:bg-orange-200">
                    <Terminal className="w-4 h-4" /><span></span>
                  </button>
                  <button onClick={() => addCell(-1, 'table-v2')} className="flex items-center space-x-1 px-3 py-2 bg-cyan-100 text-cyan-700 rounded hover:bg-cyan-200">
                    <Table className="w-4 h-4" /><span></span>
                  </button>

                </div>
              </div>
            ) : (
              cells.map((cell, index) => (
                <NotebookCell key={cell.id} cell={cell} index={index} readOnly={isSubmitted} />
              ))
            )}
          </div>
        </div>

        {/* Right Column: Live Preview */}
        <div className="flex-1 h-full bg-gray-200 flex flex-col relative">
          {compileError && (
            <div className="absolute top-0 left-0 right-0 bg-red-100 border-b border-red-300 text-red-800 p-4 z-10 overflow-auto max-h-48 text-sm font-mono">
              <strong>编译错误：</strong>
              <pre className="mt-2 whitespace-pre-wrap">{compileError}</pre>
            </div>
          )}

          {pdfUrl ? (
            <iframe
              ref={previewRef}
              src={pdfUrl}
              className="w-full h-full border-0"
              title="PDF 预览"
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
              <FileText className="w-16 h-16 mb-4 opacity-50" />
              <p>{autoCompile ? '编辑中...预览将自动更新' : '点击"编译"查看预览'}</p>
              {compiling && (
                <div className="mt-4 flex items-center space-x-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>编译中...</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* AI Chat Window */}
        {isChatOpen && (
          <AIChatWindow onClose={() => setIsChatOpen(false)} />
        )}
      </main>
    </div>
  );
}
