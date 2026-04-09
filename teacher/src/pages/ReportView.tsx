import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { ChevronLeft, Download, FileText, Star, CheckCircle, Clock } from 'lucide-react';

interface Report {
  id: string;
  title: string;
  author_id: string;
  author_name: string | null;
  author_student_id: string | null;
  author_college: string | null;
  author_major: string | null;
  experiment_id: string | null;
  experiment_name: string | null;
  course_name: string | null;
  experiment_date: string | null;
  experiment_location: string | null;
  cells: string;
  created_at: string;
  updated_at: string;
  score: number | null;
  feedback: string | null;
  graded_by: string | null;
  graded_at: string | null;
  grader_name: string | null;
  is_submitted: boolean;
  submitted_at: string | null;
}

export default function ReportView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [compiling, setCompiling] = useState(false);
  const [compileError, setCompileError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const pdfUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const loadingRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    
    if (user && user.role === 'student') {
      navigate('/login');
      return;
    }
    if (id && !loadingRef.current) {
      loadReport(id);
    }
    
    // Note: We don't revoke blob URLs here to avoid ERR_ABORTED errors
    // The browser will automatically clean them up when the page is closed
    return () => {
      mountedRef.current = false;
    };
  }, [id, user, navigate]);

  const loadReport = async (reportId: string) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    
    try {
      setLoading(true);
      setCompileError(null);
      const data = await apiClient.getReport(reportId);
      setReport({
        ...data,
        cells: typeof data.cells === 'string' ? data.cells : JSON.stringify(data.cells),
      });
      await compileReport(data, reportId);
    } catch (error: any) {
      console.error('Failed to load report:', error);
      setCompileError(error.message || '加载报告失败');
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  };

  const compileReport = async (reportData: any, reportId?: string) => {
    try {
      // Check if component is still mounted
      if (!mountedRef.current) return;
      
      setCompiling(true);
      setCompileError(null);
      
      // Just clear the state, don't revoke the old URL to avoid ERR_ABORTED
      if (pdfUrl) {
        setPdfUrl(null);
      }

      // If report is submitted, try to get the cached PDF first
      if (reportData.is_submitted && reportId) {
        try {
          const pdfBlob = await apiClient.getReportPdf(reportId);
          if (!mountedRef.current) return;
          const url = URL.createObjectURL(pdfBlob);
          pdfUrlRef.current = url;
          setPdfUrl(url);
          setCompiling(false);
          return;
        } catch (pdfError) {
          console.log('Cached PDF not available, compiling...');
          // Continue to compile
        }
      }

      const cells = typeof reportData.cells === 'string'
        ? JSON.parse(reportData.cells)
        : reportData.cells;

      // Generate Typst body content from cells
      const bodyContent = generateTypstBody(cells);

      // Build metadata from report data
      const metadata = {
        college: reportData.author_college || '化学化工学院',
        major: reportData.author_major || '化学',
        student_id: reportData.author_student_id || '',
        name: reportData.author_name || '未知作者',
        course: reportData.course_name || reportData.title || '实验课程',
        location: reportData.experiment_location || '实验地点',
        project: reportData.experiment_name || reportData.title || '实验报告',
        experiment_date: reportData.experiment_date,
      };

      const pdfBlob = await apiClient.compileWithMetadata({
        body_content: bodyContent,
        metadata: metadata,
        report_id: id, // Pass report_id to check if PDF is cached
      });

      if (!mountedRef.current) return;
      const url = URL.createObjectURL(pdfBlob);
      pdfUrlRef.current = url;
      setPdfUrl(url);
    } catch (error: any) {
      console.error('Failed to compile report:', error);
      setCompileError(error.message || 'PDF编译失败');
    } finally {
      setCompiling(false);
    }
  };

  // Generate Typst body content from cells
  const generateTypstBody = (cells: any[]): string => {
    if (!Array.isArray(cells) || cells.length === 0) {
      return '';
    }

    const typstCells: string[] = [];

    for (const cell of cells) {
      if (!cell) continue;

      // Use cell's indent level for indentation
      const indentLevel = cell.indentLevel ?? 0;
      const indent = '  '.repeat(indentLevel);

      // Add section heading if exists
      if (cell.sectionName) {
        const headingLevel = Math.min(indentLevel + 1, 6);
        const headingMarks = '='.repeat(headingLevel);
        typstCells.push(`${headingMarks} ${cell.sectionName}`);
      }

      switch (cell.type) {
        case 'typst':
          if (cell.content) {
            const lines = cell.content.split('\n');
            const baseIndent = indent;
            const indentedContent = lines.map((line: string, idx: number) => {
              if (idx === 0) return `${baseIndent}${line}`;
              return `${baseIndent}${line}`;
            }).join('\n');
            typstCells.push(indentedContent);
          }
          break;

        case 'plot': {
          const plotData = cell.data || cell.config;
          if (!plotData) break;

          if (plotData.type === 'heatmap') {
            const matrixStr = plotData.matrix?.map((row: number[]) => `(${row.join(', ')})`).join(', ') || '';
            typstCells.push(`${indent}#simple-heatmap((${matrixStr}), cell-size: ${plotData.cellSize || 20}pt)`);
          } else if (plotData.type === 'bar') {
            const yStr = `(${plotData.yValues?.join(', ') || plotData.barData?.join(', ') || ''})`;
            typstCells.push(`${indent}#simple-bar-chart(${yStr}, width: 10cm, height: 6.5cm)`);
          } else {
            // Line/Scatter/Smooth plot
            const xStr = `(${plotData.xValues?.join(', ') || ''})`;
            const yStr = `(${plotData.yValues?.join(', ') || ''})`;
            let plotCode = `${indent}#simple-line-plot(\n`;
            plotCode += `${indent}  ${xStr},\n`;
            plotCode += `${indent}  ${yStr},\n`;
            if (plotData.title) plotCode += `${indent}  title: "${plotData.title}",\n`;
            if (plotData.xLabel) plotCode += `${indent}  x-label: "${plotData.xLabel}",\n`;
            if (plotData.yLabel) plotCode += `${indent}  y-label: "${plotData.yLabel}",\n`;
            plotCode += `${indent}  show-points: ${plotData.showPoints ?? true},\n`;
            if (plotData.type === 'smooth') plotCode += `${indent}  smooth: true,\n`;
            if (plotData.showRegression) {
              plotCode += `${indent}  regression-data: linear-regression(${xStr}, ${yStr}),\n`;
            }
            plotCode += `${indent})`;
            typstCells.push(plotCode);
          }
          break;
        }

        case 'question': {
          const questionData = cell.data;
          if (!questionData) break;

          let questionCode = `${indent}#question-box(title: "${questionData.title || '问题与思考'}")[`;
          if (questionData.questions && Array.isArray(questionData.questions)) {
            questionData.questions.forEach((q: string) => {
              questionCode += `\n${indent}  + ${q || ''}`;
            });
          }
          questionCode += `\n${indent}]`;
          typstCells.push(questionCode);
          break;
        }

        case 'code-block':
        case 'code': {
          const codeData = cell.data || { code: cell.content, language: cell.language || 'python' };
          if (!codeData) break;

          const lang = codeData.language || 'python';
          const code = codeData.code || cell.content || '';
          // Code blocks should not be indented
          typstCells.push(`\`\`\`${lang}\n${code}\n\`\`\``);
          break;
        }

        case 'table-v2':
        case 'table': {
          const tableData = cell.data;
          if (!tableData) break;

          const headers = tableData.headers?.map((h: string) => `[${h || ''}]`).join(', ') || '';
          const tableCells = tableData.data || tableData.cells || [];
          const cellsData = tableCells.map((row: string[]) =>
            row.map((c: string) => `[${c || ''}]`).join(', ')
          ).join(',\n    ') || '';

          let tableCode = `${indent}#figure(\n`;
          tableCode += `${indent}  table(\n`;
          tableCode += `${indent}    columns: ${tableData.cols || tableData.columns || 3},\n`;
          if (headers) tableCode += `${indent}    ${headers},\n`;
          if (cellsData) tableCode += `${indent}    ${cellsData}\n`;
          tableCode += `${indent}  ),\n`;
          tableCode += `${indent}  caption: "${tableData.caption || '表格'}"\n`;
          tableCode += `${indent})`;
          typstCells.push(tableCode);
          break;
        }

        case 'heading':
          if (cell.content) {
            const level = cell.indentLevel || 1;
            const prefix = '='.repeat(Math.min(level, 5));
            typstCells.push(`${prefix} ${cell.content}`);
          }
          break;

        case 'text':
          if (cell.content) {
            typstCells.push(cell.content);
          }
          break;
      }
    }

    return typstCells.join('\n\n');
  };

  const formatDate = useCallback((dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString('zh-CN');
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">加载中...</p>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-700">报告不存在</h2>
          <button
            onClick={() => navigate('/')}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            返回首页
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate('/')}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h1 className="text-xl font-semibold text-gray-900">查看报告</h1>
            </div>
            <div className="flex items-center space-x-4">
              {pdfUrl && (
                <a
                  href={pdfUrl}
                  download={`${report.title}.pdf`}
                  className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  <Download className="w-4 h-4" />
                  <span>下载 PDF</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow">
              <div className="p-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">报告预览</h2>
              </div>
              <div className="p-4">
                {compiling ? (
                  <div className="flex items-center justify-center py-20">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mr-3"></div>
                    <span className="text-gray-600">正在编译 PDF...</span>
                  </div>
                ) : compileError ? (
                  <div className="text-center py-20 text-red-500">
                    <FileText className="w-16 h-16 mx-auto mb-4 text-red-300" />
                    <p>PDF 编译失败</p>
                    <p className="text-sm mt-2">{compileError}</p>
                  </div>
                ) : pdfUrl ? (
                  <iframe
                    ref={iframeRef}
                    src={pdfUrl}
                    className="w-full h-[800px] border-0"
                    title="PDF Preview"
                  />
                ) : (
                  <div className="text-center py-20 text-gray-500">
                    <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                    <p>PDF 编译失败</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow mb-6">
              <div className="p-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">报告信息</h2>
              </div>
              <div className="p-4 space-y-4">
                <div>
                  <p className="text-sm text-gray-500">实验项目</p>
                  <p className="font-medium text-gray-900">{report.experiment_name || report.title}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">课程名称</p>
                  <p className="font-medium text-gray-900">{report.course_name || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">学生姓名</p>
                  <p className="font-medium text-gray-900">{report.author_name || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">学号</p>
                  <p className="font-medium text-gray-900">{report.author_student_id || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">学院</p>
                  <p className="font-medium text-gray-900">{report.author_college || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">专业</p>
                  <p className="font-medium text-gray-900">{report.author_major || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">实验地点</p>
                  <p className="font-medium text-gray-900">{report.experiment_location || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">实验日期</p>
                  <p className="font-medium text-gray-900">{formatDate(report.experiment_date)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">创建时间</p>
                  <p className="font-medium text-gray-900">{formatDate(report.created_at)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">提交状态</p>
                  <p className="font-medium">
                    {report.is_submitted ? (
                      <span className="inline-flex items-center text-blue-600">
                        <CheckCircle className="w-4 h-4 mr-1" />
                        已提交
                        {report.submitted_at && (
                          <span className="text-gray-500 text-xs ml-2">
                            ({formatDate(report.submitted_at)})
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="inline-flex items-center text-gray-500">
                        <Clock className="w-4 h-4 mr-1" />
                        草稿
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow">
              <div className="p-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">评分信息</h2>
              </div>
              <div className="p-4 space-y-4">
                {report.score !== undefined && report.score !== null ? (
                  <>
                    <div className="flex items-center">
                      <Star className="w-6 h-6 text-yellow-400 mr-2" />
                      <span className="text-3xl font-bold text-gray-900">{report.score}</span>
                      <span className="text-gray-500 ml-1">/ 100</span>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">评语</p>
                      <p className="text-gray-900 mt-1">{report.feedback || '无评语'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">评分人</p>
                      <p className="font-medium text-gray-900">{report.grader_name || '未知'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">评分时间</p>
                      <p className="font-medium text-gray-900">
                        {formatDate(report.graded_at)}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-8">
                    <Clock className="w-12 h-12 mx-auto mb-3 text-yellow-500" />
                    <p className="text-gray-600">待评分</p>
                    <button
                      onClick={() => navigate('/')}
                      className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      去评分
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
