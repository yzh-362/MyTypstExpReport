import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, setDoc, doc, deleteDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { Plus, FileText, Trash2, LogOut } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

interface Report {
  id: string;
  title: string;
  authorId: string;
  createdAt: string;
  updatedAt: string;
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [reportToDelete, setReportToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'reports'), where('authorId', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const reportsData = snapshot.docs.map(doc => doc.data() as Report);
      // Sort locally since we didn't create an index for createdAt
      reportsData.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      setReports(reportsData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reports');
    });

    return () => unsubscribe();
  }, [user]);

  const createNewReport = async () => {
    if (!user) return;
    const newId = uuidv4();
    const newReport = {
      id: newId,
      title: '未命名实验报告',
      authorId: user.uid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      cells: JSON.stringify([
        { id: uuidv4(), type: 'typst', sectionName: '= 实验目的', content: '' },
        { id: uuidv4(), type: 'typst', sectionName: '= 实验原理', content: '' },
        { id: uuidv4(), type: 'typst', sectionName: '= 实验主要仪器与试剂', content: '' },
        { id: uuidv4(), type: 'typst', sectionName: '= 实验步骤', content: '' },
        { id: uuidv4(), type: 'typst', sectionName: '= 实验数据与处理', content: '' },
        { id: uuidv4(), type: 'typst', sectionName: '= 实验总结', content: '' }
      ])
    };

    try {
      await setDoc(doc(db, 'reports', newId), newReport);
      navigate(`/editor/${newId}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `reports/${newId}`);
    }
  };

  const createExampleReport = async () => {
    if (!user) return;
    const newId = uuidv4();
    const newReport = {
      id: newId,
      title: '示例实验报告',
      authorId: user.uid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      cells: JSON.stringify([
        { 
          id: uuidv4(), 
          type: 'typst', 
          sectionName: '= 实验目的',
          content: '+ 了解并掌握 Typst 的基本语法。\n+ 学习使用本模板进行实验报告的排版。' 
        },
        { 
          id: uuidv4(), 
          type: 'typst', 
          sectionName: '= 实验原理',
          content: '本系统采用 Typst 作为排版引擎，支持双栏布局和实时预览。\n公式示例：$E = m c^2$' 
        },
        { 
          id: uuidv4(), 
          type: 'typst', 
          sectionName: '== 核心公式',
          content: '这里是实验原理的子章节。' 
        },
        { 
          id: uuidv4(), 
          type: 'typst', 
          sectionName: '= 实验数据与处理',
          content: '#simple-line-plot(\n  (1, 2, 3, 4, 5),\n  (2.1, 3.9, 6.2, 8.1, 9.8),\n  title: "线性拟合示例",\n  x-label: "时间 (s)",\n  y-label: "速度 (m/s)",\n  regression-data: linear-regression((1, 2, 3, 4, 5), (2.1, 3.9, 6.2, 8.1, 9.8))\n)' 
        }
      ])
    };

    try {
      await setDoc(doc(db, 'reports', newId), newReport);
      navigate(`/editor/${newId}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `reports/${newId}`);
    }
  };

  const confirmDelete = async () => {
    if (!reportToDelete) return;
    try {
      await deleteDoc(doc(db, 'reports', reportToDelete));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `reports/${reportToDelete}`);
    } finally {
      setReportToDelete(null);
    }
  };

  const deleteReport = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setReportToDelete(id);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center space-x-2">
              <FileText className="w-6 h-6 text-blue-600" />
              <span className="font-bold text-xl text-gray-900">My Reports</span>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">{user?.displayName || 'Student'}</span>
              <button
                onClick={signOut}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
                title="Sign out"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Recent Reports</h1>
          <button
            onClick={createNewReport}
            className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Plus className="w-5 h-5" />
            <span>New Report</span>
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : reports.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg border border-dashed border-gray-300">
            <FileText className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No reports</h3>
            <p className="mt-1 text-sm text-gray-500">Get started by creating a new experiment report.</p>
            <div className="mt-6 flex justify-center space-x-4">
              <button
                onClick={createNewReport}
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                <Plus className="w-5 h-5 mr-2" />
                New Report
              </button>
              <button
                onClick={createExampleReport}
                className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                <FileText className="w-5 h-5 mr-2" />
                Example Report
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
                      {report.title || 'Untitled Report'}
                    </h3>
                  </div>
                  <p className="text-sm text-gray-500">
                    Last updated: {new Date(report.updatedAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  onClick={(e) => deleteReport(report.id, e)}
                  className="absolute top-4 right-4 p-2 text-gray-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity rounded-full hover:bg-red-50"
                  title="Delete report"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Delete Confirmation Modal */}
      {reportToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-sm">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Delete Report</h3>
            <p className="text-sm text-gray-500 mb-6">
              Are you sure you want to delete this report? This action cannot be undone.
            </p>
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setReportToDelete(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
