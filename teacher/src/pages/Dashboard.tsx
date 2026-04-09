import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import AdminPanel from './AdminPanel';
import {
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Trash2,
  Eye,
  Star,
  BarChart3,
  FileText,
  Clock,
  ChevronLeft,
  ChevronRight,
  X,
  Settings
} from 'lucide-react';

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

interface Stats {
  total_reports: number;
  graded_reports: number;
  ungraded_reports: number;
  average_score: number;
}

type DashboardTab = 'reports' | 'admin';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>('reports');
  const [reports, setReports] = useState<Report[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterGraded, setFilterGraded] = useState<boolean | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalReports, setTotalReports] = useState(0);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [gradeScore, setGradeScore] = useState<number>(0);
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [isGrading, setIsGrading] = useState(false);
  const [showGradeModal, setShowGradeModal] = useState(false);

  const pageSize = 10;

  useEffect(() => {
    if (user && user.role === 'student') {
      navigate('/login');
    }
  }, [user, navigate]);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const result = await apiClient.getAdminStats();
        setStats(result);
      } catch (error) {
        console.error('Failed to load stats:', error);
      }
    };
    if (user && user.role !== 'student') {
      loadStats();
    }
  }, [user]);

  useEffect(() => {
    const loadReports = async () => {
      try {
        setLoading(true);
        const result = await apiClient.getAllReports({
          skip: currentPage * pageSize,
          limit: pageSize,
          search: searchQuery || undefined,
          graded: filterGraded === null ? undefined : filterGraded,
        });
        setReports(result.reports);
        setTotalReports(result.total);
      } catch (error) {
        console.error('Failed to load reports:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user && user.role !== 'student') {
      loadReports();
    }
  }, [currentPage, filterGraded, searchQuery, user]);

  const handleSearch = useCallback(() => {
    setCurrentPage(0);
  }, []);

  const openGradeModal = useCallback((report: Report) => {
    setSelectedReport(report);
    setGradeScore(report.score || 0);
    setGradeFeedback(report.feedback || '');
    setShowGradeModal(true);
  }, []);

  const submitGrade = useCallback(async () => {
    if (!selectedReport) return;

    try {
      setIsGrading(true);
      await apiClient.gradeReport(selectedReport.id, gradeScore, gradeFeedback);
      setShowGradeModal(false);
      const result = await apiClient.getAllReports({
        skip: currentPage * pageSize,
        limit: pageSize,
        search: searchQuery || undefined,
        graded: filterGraded === null ? undefined : filterGraded,
      });
      setReports(result.reports);
      const statsResult = await apiClient.getAdminStats();
      setStats(statsResult);
    } catch (error) {
      console.error('Failed to grade report:', error);
      alert('评分失败，请重试');
    } finally {
      setIsGrading(false);
    }
  }, [selectedReport, gradeScore, gradeFeedback, currentPage, searchQuery, filterGraded]);

  const handleDelete = useCallback(async (reportId: string) => {
    if (!confirm('确定要删除这份报告吗？此操作不可恢复。')) return;

    try {
      await apiClient.deleteReport(reportId);
      const result = await apiClient.getAllReports({
        skip: currentPage * pageSize,
        limit: pageSize,
        search: searchQuery || undefined,
        graded: filterGraded === null ? undefined : filterGraded,
      });
      setReports(result.reports);
      const statsResult = await apiClient.getAdminStats();
      setStats(statsResult);
    } catch (error) {
      console.error('Failed to delete report:', error);
      alert('删除失败，请重试');
    }
  }, [currentPage, searchQuery, filterGraded]);

  const formatDate = useCallback((dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString('zh-CN');
  }, []);

  const totalPages = Math.ceil(totalReports / pageSize);

  if (!user || user.role === 'student') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-700">权限不足</h2>
          <p className="text-gray-500 mt-2">您没有访问后台管理的权限</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-6">
              <h1 className="text-xl font-semibold text-gray-900">教师后台管理系统</h1>
              <nav className="flex space-x-4">
                <button
                  onClick={() => setActiveTab('reports')}
                  className={`px-3 py-2 text-sm font-medium rounded-md ${
                    activeTab === 'reports'
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  报告管理
                </button>
                {user?.role === 'admin' && (
                  <button
                    onClick={() => setActiveTab('admin')}
                    className={`px-3 py-2 text-sm font-medium rounded-md flex items-center space-x-2 ${
                      activeTab === 'admin'
                        ? 'bg-blue-100 text-blue-700'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <Settings className="w-4 h-4" />
                    <span>系统管理</span>
                  </button>
                )}
              </nav>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">
                {user?.displayName} ({user?.role === 'admin' ? '管理员' : '教师'})
              </span>
              <button
                onClick={signOut}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
                title="退出登录"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'admin' && user?.role === 'admin' ? (
          <AdminPanel />
        ) : (
          <>
            {stats && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <div className="bg-white rounded-lg shadow p-6">
                  <div className="flex items-center">
                    <FileText className="w-8 h-8 text-blue-500" />
                    <div className="ml-4">
                      <p className="text-sm text-gray-500">总报告数</p>
                      <p className="text-2xl font-bold text-gray-900">{stats.total_reports}</p>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-lg shadow p-6">
                  <div className="flex items-center">
                    <CheckCircle className="w-8 h-8 text-green-500" />
                    <div className="ml-4">
                      <p className="text-sm text-gray-500">已评分</p>
                      <p className="text-2xl font-bold text-gray-900">{stats.graded_reports}</p>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-lg shadow p-6">
                  <div className="flex items-center">
                    <Clock className="w-8 h-8 text-orange-500" />
                    <div className="ml-4">
                      <p className="text-sm text-gray-500">待评分</p>
                      <p className="text-2xl font-bold text-gray-900">{stats.ungraded_reports}</p>
                    </div>
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
                <BarChart3 className="w-8 h-8 text-purple-500" />
                <div className="ml-4">
                  <p className="text-sm text-gray-500">平均分</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.average_score.toFixed(1)}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="bg-white rounded-lg shadow mb-6">
          <div className="p-4 border-b border-gray-200">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex-1 min-w-[300px]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="搜索报告标题、学生姓名或学号..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Filter className="w-5 h-5 text-gray-400" />
                <select
                  value={filterGraded === null ? '' : filterGraded.toString()}
                  onChange={(e) => {
                    const value = e.target.value;
                    setFilterGraded(value === '' ? null : value === 'true');
                    setCurrentPage(0);
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">全部状态</option>
                  <option value="true">已评分</option>
                  <option value="false">待评分</option>
                </select>
              </div>
              <button
                onClick={handleSearch}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                搜索
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    实验项目
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    课程
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    学生信息
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    提交时间
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    提交状态
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    评分状态
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    分数
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                      加载中...
                    </td>
                  </tr>
                ) : reports.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                      暂无报告
                    </td>
                  </tr>
                ) : (
                  reports.map((report) => (
                    <tr key={report.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{report.experiment_name || report.title}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{report.course_name || '-'}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{report.author_name}</div>
                        <div className="text-sm text-gray-500">{report.author_student_id}</div>
                        <div className="text-xs text-gray-400">{report.author_college}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(report.created_at)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {report.is_submitted ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            已提交
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                            <Clock className="w-3 h-3 mr-1" />
                            草稿
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {report.score !== undefined && report.score !== null ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            <Star className="w-3 h-3 mr-1" />
                            已评分
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                            <Clock className="w-3 h-3 mr-1" />
                            待评分
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {report.score !== undefined && report.score !== null ? (
                          <div className="flex items-center">
                            <Star className="w-4 h-4 text-yellow-400 mr-1" />
                            <span className="text-sm font-medium text-gray-900">{report.score}</span>
                          </div>
                        ) : (
                          <span className="text-sm text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => navigate(`/report/${report.id}`)}
                            className="p-1 text-blue-600 hover:text-blue-900"
                            title="查看"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openGradeModal(report)}
                            className="p-1 text-green-600 hover:text-green-900"
                            title="评分"
                          >
                            <Star className="w-4 h-4" />
                          </button>
                          {user?.role === 'admin' && (
                            <button
                              onClick={() => handleDelete(report.id)}
                              className="p-1 text-red-600 hover:text-red-900"
                              title="删除"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-500">
                显示 {currentPage * pageSize + 1} - {Math.min((currentPage + 1) * pageSize, totalReports)} 条，共 {totalReports} 条
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                  disabled={currentPage === 0}
                  className="p-2 text-gray-500 hover:text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-sm text-gray-700">
                  第 {currentPage + 1} / {totalPages} 页
                </span>
                <button
                  onClick={() => setCurrentPage(Math.min(totalPages - 1, currentPage + 1))}
                  disabled={currentPage >= totalPages - 1}
                  className="p-2 text-gray-500 hover:text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
            </>
        )}
      </main>

      {showGradeModal && selectedReport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full mx-4">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">评分</h3>
              <button
                onClick={() => setShowGradeModal(false)}
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-4">
              <div className="mb-4">
                <p className="text-sm text-gray-500 mb-1">实验项目</p>
                <p className="font-medium text-gray-900">{selectedReport.experiment_name || selectedReport.title}</p>
              </div>
              <div className="mb-4">
                <p className="text-sm text-gray-500 mb-1">课程</p>
                <p className="font-medium text-gray-900">{selectedReport.course_name || '-'}</p>
              </div>
              <div className="mb-4">
                <p className="text-sm text-gray-500 mb-1">学生</p>
                <p className="font-medium text-gray-900">
                  {selectedReport.author_name} ({selectedReport.author_student_id})
                </p>
                <p className="text-sm text-gray-500">{selectedReport.author_college}</p>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  分数 (0-100)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={gradeScore}
                  onChange={(e) => setGradeScore(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  评语
                </label>
                <textarea
                  value={gradeFeedback}
                  onChange={(e) => setGradeFeedback(e.target.value)}
                  rows={4}
                  placeholder="输入评语..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="flex items-center justify-end px-6 py-4 border-t border-gray-200 space-x-3">
              <button
                onClick={() => setShowGradeModal(false)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                取消
              </button>
              <button
                onClick={submitGrade}
                disabled={isGrading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {isGrading ? '保存中...' : '保存评分'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
