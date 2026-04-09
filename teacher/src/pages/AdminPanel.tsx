import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client';
import {
  Search,
  Users,
  BookOpen,
  FlaskConical,
  Lock,
  Save,
  X,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Edit2,
} from 'lucide-react';

interface Student {
  id: string;
  display_name: string;
  student_id: string;
  email: string;
  college: string | null;
  major: string | null;
  has_password: boolean;
  created_at: string;
}

interface Course {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  created_at: string;
}

interface Experiment {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  course_id: string;
  course_name: string | null;
  created_at: string;
}

type TabType = 'students' | 'courses' | 'experiments';

export default function AdminPanel() {
  const [activeTab, setActiveTab] = useState<TabType>('students');

  // Students state
  const [students, setStudents] = useState<Student[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentCollege, setStudentCollege] = useState('');
  const [studentMajor, setStudentMajor] = useState('');
  const [studentPage, setStudentPage] = useState(0);
  const [totalStudents, setTotalStudents] = useState(0);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Courses state
  const [courses, setCourses] = useState<Course[]>([]);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [courseForm, setCourseForm] = useState({ code: '', name: '', description: '' });

  // Experiments state
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [experimentCourseFilter, setExperimentCourseFilter] = useState('');
  const [editingExperiment, setEditingExperiment] = useState<Experiment | null>(null);
  const [experimentForm, setExperimentForm] = useState({
    course_id: '',
    name: '',
    description: '',
    location: '',
  });

  const pageSize = 10;

  // Load students
  const loadStudents = useCallback(async () => {
    try {
      const result = await apiClient.listStudents({
        skip: studentPage * pageSize,
        limit: pageSize,
        search: studentSearch || undefined,
        college: studentCollege || undefined,
        major: studentMajor || undefined,
      });
      setStudents(result.students);
      setTotalStudents(result.total);
    } catch (error) {
      console.error('Failed to load students:', error);
      alert('加载学生列表失败');
    }
  }, [studentPage, studentSearch, studentCollege, studentMajor]);

  // Load courses
  const loadCourses = useCallback(async () => {
    try {
      const result = await apiClient.adminListCourses();
      setCourses(result);
    } catch (error) {
      console.error('Failed to load courses:', error);
      alert('加载课程列表失败');
    }
  }, []);

  // Load experiments
  const loadExperiments = useCallback(async () => {
    try {
      const result = await apiClient.adminListExperiments(
        experimentCourseFilter || undefined
      );
      setExperiments(result);
    } catch (error) {
      console.error('Failed to load experiments:', error);
      alert('加载实验项目列表失败');
    }
  }, [experimentCourseFilter]);

  useEffect(() => {
    if (activeTab === 'students') loadStudents();
    if (activeTab === 'courses') loadCourses();
    if (activeTab === 'experiments') {
      loadCourses();
      loadExperiments();
    }
  }, [activeTab, loadStudents, loadCourses, loadExperiments]);

  // Student password update
  const handleUpdatePassword = async () => {
    if (!editingStudent || !newPassword) return;
    if (newPassword !== confirmPassword) {
      alert('两次输入的密码不一致，请重新输入');
      return;
    }
    try {
      await apiClient.updateStudentPassword(editingStudent.id, newPassword);
      alert('密码更新成功');
      setEditingStudent(null);
      setNewPassword('');
      setConfirmPassword('');
      loadStudents();
    } catch (error) {
      console.error('Failed to update password:', error);
      alert('密码更新失败');
    }
  };

  // Course CRUD
  const handleCreateCourse = async () => {
    try {
      await apiClient.createCourse(courseForm);
      alert('课程创建成功');
      setCourseForm({ code: '', name: '', description: '' });
      loadCourses();
    } catch (error) {
      console.error('Failed to create course:', error);
      alert('课程创建失败');
    }
  };

  const handleUpdateCourse = async () => {
    if (!editingCourse) return;
    try {
      await apiClient.updateCourse(editingCourse.id, courseForm);
      alert('课程更新成功');
      setEditingCourse(null);
      setCourseForm({ code: '', name: '', description: '' });
      loadCourses();
    } catch (error) {
      console.error('Failed to update course:', error);
      alert('课程更新失败');
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!confirm('确定要删除这门课程吗？')) return;
    try {
      await apiClient.deleteCourse(courseId);
      alert('课程删除成功');
      loadCourses();
    } catch (error) {
      console.error('Failed to delete course:', error);
      alert('课程删除失败');
    }
  };

  // Experiment CRUD
  const handleCreateExperiment = async () => {
    try {
      await apiClient.createExperiment(experimentForm);
      alert('实验项目创建成功');
      setExperimentForm({ course_id: '', name: '', description: '', location: '' });
      loadExperiments();
    } catch (error) {
      console.error('Failed to create experiment:', error);
      alert('实验项目创建失败');
    }
  };

  const handleUpdateExperiment = async () => {
    if (!editingExperiment) return;
    try {
      await apiClient.updateExperiment(editingExperiment.id, experimentForm);
      alert('实验项目更新成功');
      setEditingExperiment(null);
      setExperimentForm({ course_id: '', name: '', description: '', location: '' });
      loadExperiments();
    } catch (error) {
      console.error('Failed to update experiment:', error);
      alert('实验项目更新失败');
    }
  };

  const handleDeleteExperiment = async (experimentId: string) => {
    if (!confirm('确定要删除这个实验项目吗？')) return;
    try {
      await apiClient.deleteExperiment(experimentId);
      alert('实验项目删除成功');
      loadExperiments();
    } catch (error) {
      console.error('Failed to delete experiment:', error);
      alert('实验项目删除失败');
    }
  };

  const totalStudentPages = Math.ceil(totalStudents / pageSize);

  return (
    <div className="bg-white rounded-lg shadow">
      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-8 px-6">
          <button
            onClick={() => setActiveTab('students')}
            className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
              activeTab === 'students'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>学生管理</span>
          </button>
          <button
            onClick={() => setActiveTab('courses')}
            className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
              activeTab === 'courses'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>课程管理</span>
          </button>
          <button
            onClick={() => setActiveTab('experiments')}
            className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
              activeTab === 'experiments'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <FlaskConical className="w-4 h-4" />
            <span>实验项目管理</span>
          </button>
        </nav>
      </div>

      <div className="p-6">
        {/* Students Tab */}
        {activeTab === 'students' && (
          <div>
            <div className="flex flex-wrap items-center gap-4 mb-6">
              <div className="flex-1 min-w-[300px]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="搜索学生姓名或学号..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <input
                type="text"
                placeholder="筛选学院..."
                value={studentCollege}
                onChange={(e) => setStudentCollege(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                placeholder="筛选专业..."
                value={studentMajor}
                onChange={(e) => setStudentMajor(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={() => {
                  setStudentPage(0);
                  loadStudents();
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                搜索
              </button>
            </div>

            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">姓名</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">学号</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">学院</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">专业</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">密码状态</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {students.map((student) => (
                  <tr key={student.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-900">{student.display_name}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{student.student_id}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{student.college || '-'}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{student.major || '-'}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 text-xs rounded-full ${
                          student.has_password
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {student.has_password ? '已设置' : '未设置'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => {
                          setEditingStudent(student);
                          setNewPassword('');
                          setConfirmPassword('');
                        }}
                        className="text-blue-600 hover:text-blue-800 flex items-center space-x-1 ml-auto"
                      >
                        <Lock className="w-4 h-4" />
                        <span>修改密码</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            <div className="flex items-center justify-between mt-6">
              <div className="text-sm text-gray-500">
                共 {totalStudents} 名学生
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setStudentPage((p) => Math.max(0, p - 1))}
                  disabled={studentPage === 0}
                  className="p-2 border rounded-lg disabled:opacity-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm text-gray-600">
                  第 {studentPage + 1} / {totalStudentPages || 1} 页
                </span>
                <button
                  onClick={() => setStudentPage((p) => Math.min(totalStudentPages - 1, p + 1))}
                  disabled={studentPage >= totalStudentPages - 1}
                  className="p-2 border rounded-lg disabled:opacity-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Courses Tab */}
        {activeTab === 'courses' && (
          <div>
            <div className="mb-6 p-4 bg-gray-50 rounded-lg">
              <h3 className="text-sm font-medium text-gray-700 mb-4">
                {editingCourse ? '编辑课程' : '添加课程'}
              </h3>
              <div className="grid grid-cols-3 gap-4">
                <input
                  type="text"
                  placeholder="课程代码"
                  value={courseForm.code}
                  onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                  className="px-4 py-2 border border-gray-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="课程名称"
                  value={courseForm.name}
                  onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                  className="px-4 py-2 border border-gray-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="课程描述（可选）"
                  value={courseForm.description}
                  onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                  className="px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end space-x-2 mt-4">
                {editingCourse && (
                  <button
                    onClick={() => {
                      setEditingCourse(null);
                      setCourseForm({ code: '', name: '', description: '' });
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    取消
                  </button>
                )}
                <button
                  onClick={editingCourse ? handleUpdateCourse : handleCreateCourse}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center space-x-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingCourse ? '保存' : '创建'}</span>
                </button>
              </div>
            </div>

            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">课程代码</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">课程名称</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">描述</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {courses.map((course) => (
                  <tr key={course.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-900">{course.code || '-'}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{course.name}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{course.description || '-'}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => {
                            setEditingCourse(course);
                            setCourseForm({
                              code: course.code || '',
                              name: course.name,
                              description: course.description || '',
                            });
                          }}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCourse(course.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Experiments Tab */}
        {activeTab === 'experiments' && (
          <div>
            <div className="mb-6 p-4 bg-gray-50 rounded-lg">
              <h3 className="text-sm font-medium text-gray-700 mb-4">
                {editingExperiment ? '编辑实验项目' : '添加实验项目'}
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <select
                  value={experimentForm.course_id}
                  onChange={(e) => setExperimentForm({ ...experimentForm, course_id: e.target.value })}
                  className="px-4 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="">选择课程</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="实验项目名称"
                  value={experimentForm.name}
                  onChange={(e) => setExperimentForm({ ...experimentForm, name: e.target.value })}
                  className="px-4 py-2 border border-gray-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="实验地点（可选）"
                  value={experimentForm.location}
                  onChange={(e) => setExperimentForm({ ...experimentForm, location: e.target.value })}
                  className="px-4 py-2 border border-gray-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="实验描述（可选）"
                  value={experimentForm.description}
                  onChange={(e) => setExperimentForm({ ...experimentForm, description: e.target.value })}
                  className="px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end space-x-2 mt-4">
                {editingExperiment && (
                  <button
                    onClick={() => {
                      setEditingExperiment(null);
                      setExperimentForm({ course_id: '', name: '', description: '', location: '' });
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    取消
                  </button>
                )}
                <button
                  onClick={editingExperiment ? handleUpdateExperiment : handleCreateExperiment}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center space-x-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingExperiment ? '保存' : '创建'}</span>
                </button>
              </div>
            </div>

            <div className="mb-4">
              <select
                value={experimentCourseFilter}
                onChange={(e) => setExperimentCourseFilter(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg"
              >
                <option value="">全部课程</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.name}
                  </option>
                ))}
              </select>
            </div>

            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">实验名称</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">所属课程</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">地点</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {experiments.map((exp) => (
                  <tr key={exp.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-900">{exp.name}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{exp.course_name || '-'}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{exp.location || '-'}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => {
                            setEditingExperiment(exp);
                            setExperimentForm({
                              course_id: exp.course_id,
                              name: exp.name,
                              description: exp.description || '',
                              location: exp.location || '',
                            });
                          }}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteExperiment(exp.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Password Modal */}
      {editingStudent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium">修改学生密码</h3>
              <button
                onClick={() => {
                  setEditingStudent(null);
                  setNewPassword('');
                  setConfirmPassword('');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              学生：{editingStudent.display_name}（{editingStudent.student_id}）
            </p>
            <input
              type="text"
              placeholder="输入新密码"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-3"
            />
            <input
              type="text"
              placeholder="再次确认新密码"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-4"
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => {
                  setEditingStudent(null);
                  setNewPassword('');
                  setConfirmPassword('');
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={handleUpdatePassword}
                disabled={!newPassword || !confirmPassword}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
