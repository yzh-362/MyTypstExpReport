import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../api/client';
import { Plus, FileText, Trash2, LogOut } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import ReportCreationDialog from '../components/ReportCreationDialog';

interface Report {
  id: string;
  title: string;
  author_id: string;
  created_at: string;
  updated_at: string;
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreationDialog, setShowCreationDialog] = useState(false);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    try {
      const data = await apiClient.listReports();
      // Sort by updated_at desc
      const sorted = data.sort((a, b) => 
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
      setReports(sorted);
    } catch (error) {
      console.error('加载报告失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateReport = async (data: {
    experimentId: string;
    experimentDate: string;
    experimentLocation: string;
  }) => {
    const defaultCells = [
      { id: uuidv4(), type: 'typst', sectionName: '实验目的', content: '' },
      { id: uuidv4(), type: 'typst', sectionName: '实验原理', content: '' },
      { id: uuidv4(), type: 'typst', sectionName: '实验主要仪器与试剂', content: '' },
      { id: uuidv4(), type: 'typst', sectionName: '实验步骤', content: '' },
      { id: uuidv4(), type: 'typst', sectionName: '实验数据与处理', content: '' },
      { id: uuidv4(), type: 'typst', sectionName: '实验总结', content: '' }
    ];

    try {
      const report = await apiClient.createReport(
        '未命名实验报告',
        defaultCells,
        data.experimentId,
        data.experimentDate,
        data.experimentLocation
      );
      setShowCreationDialog(false);
      navigate(`/editor/${report.id}`);
    } catch (error) {
      console.error('创建报告失败:', error);
      alert('创建报告失败');
    }
  };

  const createNewReport = async () => {
    setShowCreationDialog(true);
  };

  const createNewReportOld = async () => {
    const defaultCells = [
      { id: uuidv4(), type: 'typst', sectionName: '实验目的', content: '' },
      { id: uuidv4(), type: 'typst', sectionName: '实验原理', content: '' },
      { id: uuidv4(), type: 'typst', sectionName: '实验主要仪器与试剂', content: '' },
      { id: uuidv4(), type: 'typst', sectionName: '实验步骤', content: '' },
      { id: uuidv4(), type: 'typst', sectionName: '实验数据与处理', content: '' },
      { id: uuidv4(), type: 'typst', sectionName: '实验总结', content: '' }
    ];

    try {
      const report = await apiClient.createReport('未命名实验报告', defaultCells);
      navigate(`/editor/${report.id}`);
    } catch (error) {
      console.error('创建报告失败:', error);
      alert('创建报告失败');
    }
  };

  const createExampleReport = async () => {
    const exampleCells = [
      // 实验目的 - 文本单元格
      {
        id: uuidv4(),
        type: 'typst',
        sectionName: '实验目的',
        content: '+ 了解并掌握 Typst 的基本语法。\n+ 学习使用本模板进行实验报告的排版。'
      },
      // 实验原理 - 文本单元格
      {
        id: uuidv4(),
        type: 'typst',
        sectionName: '实验原理',
        content: '本系统采用 Typst 作为排版引擎，支持双栏布局和实时预览。\n公式示例：$E = m c^2$'
      },
      // 实验数据与处理 - 一级标题
      {
        id: uuidv4(),
        type: 'typst',
        sectionName: '实验数据与处理',
        content: ''
      },
      // Plot 单元格测试 - 二级标题 + plot 单元格
      {
        id: uuidv4(),
        type: 'typst',
        sectionName: '线性拟合分析',
        content: '',
        indentLevel: 1
      },
      {
        id: uuidv4(),
        type: 'plot',
        content: '',
        data: {
          type: 'line',
          xValues: [1, 2, 3, 4, 5],
          yValues: [2.1, 3.9, 6.2, 8.1, 9.8],
          title: '线性拟合示例',
          xLabel: '时间 (s)',
          yLabel: '速度 (m/s)',
          showPoints: true,
          showRegression: true
        },
        indentLevel: 1
      },
      // 代码单元格测试 - 二级标题 + 代码单元格
      {
        id: uuidv4(),
        type: 'typst',
        sectionName: '数据处理方法',
        content: '',
        indentLevel: 1
      },
      {
        id: uuidv4(),
        type: 'code-block',
        content: '',
        data: {
          code: '# 计算线性回归系数\nimport numpy as np\n\nx = np.array([1, 2, 3, 4, 5])\ny = np.array([2.1, 3.9, 6.2, 8.1, 9.8])\n\n# 使用最小二乘法拟合\ncoefficients = np.polyfit(x, y, 1)\nprint(f"斜率: {coefficients[0]:.4f}")\nprint(f"截距: {coefficients[1]:.4f}")\n\n# 计算 R²\ny_pred = np.polyval(coefficients, x)\nss_res = np.sum((y - y_pred) ** 2)\nss_tot = np.sum((y - np.mean(y)) ** 2)\nr_squared = 1 - (ss_res / ss_tot)\nprint(f"R² = {r_squared:.4f}")',
          language: 'python',
          executed: false,
          output: ''
        },
        indentLevel: 1
      },
      // 思考题单元格测试 - 二级标题 + 思考题单元格
      {
        id: uuidv4(),
        type: 'typst',
        sectionName: '问题与讨论',
        content: '',
        indentLevel: 1
      },
      {
        id: uuidv4(),
        type: 'question',
        content: '',
        data: {
          title: '实验思考题',
          questions: [
            '根据线性拟合结果，物体的加速度是多少？',
            '如果考虑空气阻力，速度-时间图像还会是直线吗？',
            '如何提高实验数据的测量精度？'
          ]
        },
        indentLevel: 1
      },
      // 表格单元格测试 - 二级标题 + 表格单元格
      {
        id: uuidv4(),
        type: 'typst',
        sectionName: '原始数据记录',
        content: '',
        indentLevel: 1
      },
      {
        id: uuidv4(),
        type: 'table-v2',
        content: '',
        data: {
          rows: 6,
          cols: 3,
          headers: ['时间 t (s)', '位置 x (m)', '速度 v (m/s)'],
          data: [
            ['1.0', '2.1', '2.1'],
            ['2.0', '6.0', '3.9'],
            ['3.0', '12.2', '6.2'],
            ['4.0', '20.3', '8.1'],
            ['5.0', '30.4', '9.8']
          ],
          caption: '实验测量数据表'
        },
        indentLevel: 1
      },
      // 多层级标题测试 - 三级标题
      {
        id: uuidv4(),
        type: 'typst',
        sectionName: '详细分析',
        content: '',
        indentLevel: 1
      },
      {
        id: uuidv4(),
        type: 'typst',
        sectionName: '误差分析',
        content: '本实验的主要误差来源包括：\n+ 时间测量误差\n+ 位置测量误差\n+ 空气阻力影响',
        indentLevel: 2
      },
      {
        id: uuidv4(),
        type: 'typst',
        sectionName: '改进建议',
        content: '为提高实验精度，建议：\n+ 使用光电门替代人工计时\n+ 增加测量次数，取平均值\n+ 在真空环境中进行实验',
        indentLevel: 2
      },
      // 实验总结
      {
        id: uuidv4(),
        type: 'typst',
        sectionName: '实验总结',
        content: '通过本次实验，我们验证了匀加速直线运动的基本规律，掌握了使用 Typst 进行实验报告排版的方法。'
      }
    ];

    try {
      const report = await apiClient.createReport('示例实验报告', exampleCells);
      navigate(`/editor/${report.id}`);
    } catch (error) {
      console.error('创建示例报告失败:', error);
      alert('创建示例报告失败');
    }
  };

  const deleteReport = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('确定要删除此报告吗？')) return;
    try {
      await apiClient.deleteReport(id);
      setReports(reports.filter(r => r.id !== id));
    } catch (error) {
      console.error('删除报告失败:', error);
      alert('删除失败');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center space-x-2">
              <FileText className="w-6 h-6 text-blue-600" />
              <span className="font-bold text-xl text-gray-900">我的报告</span>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">{user?.displayName || '学生'}</span>
              <button
                onClick={signOut}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
                title="退出登录"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">最近报告</h1>
          <button
            onClick={createNewReport}
            className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Plus className="w-5 h-5" />
            <span>新建报告</span>
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : reports.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg border border-dashed border-gray-300">
            <FileText className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">暂无报告</h3>
            <p className="mt-1 text-sm text-gray-500">开始创建新的实验报告</p>
            <div className="mt-6 flex justify-center space-x-4">
              <button
                onClick={createNewReport}
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                <Plus className="w-5 h-5 mr-2" />
                新建报告
              </button>
              <button
                onClick={createExampleReport}
                className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                <FileText className="w-5 h-5 mr-2" />
                示例报告
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reports.map((report) => (
              <div
                key={report.id}
                onClick={() => navigate(`/editor/${report.id}`)}
                className="bg-white overflow-hidden shadow-sm rounded-lg border border-gray-200 hover:shadow-md transition-shadow cursor-pointer group relative"
              >
                <div className="p-5">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="flex-shrink-0">
                      <FileText className="h-6 w-6 text-blue-500" />
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 truncate flex-1">
                      {report.title || '未命名报告'}
                    </h3>
                  </div>
                  <p className="text-sm text-gray-500">
                    最后更新：{new Date(report.updated_at).toLocaleDateString()}
                  </p>
                </div>
                <button
                  onClick={(e) => deleteReport(report.id, e)}
                  className="absolute top-4 right-4 p-2 text-gray-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity rounded-full hover:bg-red-50"
                  title="删除报告"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      <ReportCreationDialog
        isOpen={showCreationDialog}
        onClose={() => setShowCreationDialog(false)}
        onSubmit={handleCreateReport}
      />
    </div>
  );
}
