import React, { useState, useEffect } from 'react';
import { X, Calendar, BookOpen, Building2, GraduationCap, FlaskConical } from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuth } from '../contexts/AuthContext';

interface Experiment {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  course_id: string;
  course_name: string | null;
  created_at: string;
}

interface ReportCreationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    experimentId: string;
    experimentDate: string;
    experimentLocation: string;
  }) => void;
}

const COLLEGES = [
  '计算机学院',
  '电子信息学院',
  '机械工程学院',
  '材料科学与工程学院',
  '化学化工学院',
  '物理学院',
  '数学学院',
  '经济管理学院',
  '人文学院',
  '外国语学院',
  '建筑学院',
  '土木工程学院',
  '环境科学与工程学院',
  '生物医学工程学院',
  '自动化学院',
  '电气工程学院',
];

const MAJORS: Record<string, string[]> = {
  '计算机学院': ['计算机科学与技术', '软件工程', '人工智能', '数据科学与大数据技术', '网络空间安全'],
  '电子信息学院': ['电子信息工程', '通信工程', '微电子科学与工程', '集成电路设计'],
  '机械工程学院': ['机械工程', '机械设计制造及其自动化', '车辆工程', '工业设计'],
  '材料科学与工程学院': ['材料科学与工程', '高分子材料与工程', '材料物理', '材料化学'],
  '化学化工学院': ['化学', '应用化学', '化学工程与工艺', '制药工程'],
  '物理学院': ['物理学', '应用物理学', '光电信息科学与工程'],
  '数学学院': ['数学与应用数学', '信息与计算科学', '统计学'],
  '经济管理学院': ['经济学', '金融学', '工商管理', '会计学', '市场营销'],
  '人文学院': ['汉语言文学', '历史学', '哲学', '新闻传播学'],
  '外国语学院': ['英语', '日语', '德语', '法语', '西班牙语'],
  '建筑学院': ['建筑学', '城乡规划', '风景园林'],
  '土木工程学院': ['土木工程', '工程管理', '给排水科学与工程'],
  '环境科学与工程学院': ['环境科学', '环境工程', '资源环境科学'],
  '生物医学工程学院': ['生物医学工程', '生物信息学', '生物技术'],
  '自动化学院': ['自动化', '测控技术与仪器', '机器人工程'],
  '电气工程学院': ['电气工程及其自动化', '智能电网信息工程'],
};

export default function ReportCreationDialog({ isOpen, onClose, onSubmit }: ReportCreationDialogProps) {
  const { user, updateUserProfile } = useAuth();
  const [step, setStep] = useState(1);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [loading, setLoading] = useState(false);

  // Form data
  const [college, setCollege] = useState(user?.college || '');
  const [major, setMajor] = useState(user?.major || '');
  const [experimentId, setExperimentId] = useState('');
  const [experimentDate, setExperimentDate] = useState('');
  const [experimentLocation, setExperimentLocation] = useState('');

  // Date slider
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [day, setDay] = useState(new Date().getDate());

  useEffect(() => {
    if (isOpen) {
      loadExperiments();
      // Check if user has college/major set
      if (user?.college && user?.major) {
        setCollege(user.college);
        setMajor(user.major);
        setStep(2); // Skip to experiment selection
      }
    }
  }, [isOpen, user]);

  // Update experiment date when slider changes
  useEffect(() => {
    const formattedMonth = month.toString().padStart(2, '0');
    const formattedDay = day.toString().padStart(2, '0');
    setExperimentDate(`${year}-${formattedMonth}-${formattedDay}`);
  }, [year, month, day]);

  const loadExperiments = async () => {
    try {
      setLoading(true);
      const data = await apiClient.listAllExperiments();
      setExperiments(data);
    } catch (error) {
      console.error('加载实验项目失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleNext = async () => {
    if (step === 1) {
      if (!college || !major) {
        alert('请选择学院和专业');
        return;
      }
      // Save college and major to user profile
      try {
        await updateUserProfile({ college, major });
      } catch (error) {
        console.error('保存用户信息失败:', error);
      }
      setStep(2);
    } else if (step === 2) {
      if (!experimentId) {
        alert('请选择实验项目');
        return;
      }
      const selectedExp = experiments.find(e => e.id === experimentId);
      if (selectedExp?.location) {
        setExperimentLocation(selectedExp.location);
      }
      setStep(3);
    }
  };

  const handleSubmit = () => {
    if (!experimentId || !experimentDate) {
      alert('请填写完整信息');
      return;
    }
    onSubmit({
      experimentId,
      experimentDate,
      experimentLocation,
    });
    // Reset form
    setStep(user?.college && user?.major ? 2 : 1);
    setExperimentId('');
    setExperimentDate('');
    setExperimentLocation('');
  };

  const handleClose = () => {
    setStep(user?.college && user?.major ? 2 : 1);
    setExperimentId('');
    setExperimentDate('');
    setExperimentLocation('');
    onClose();
  };

  const selectedExperiment = experiments.find(e => e.id === experimentId);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            {step === 1 && '填写基本信息'}
            {step === 2 && '选择实验项目'}
            {step === 3 && '选择实验日期'}
          </h2>
          <button
            onClick={handleClose}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress */}
        <div className="px-6 py-3 bg-gray-50">
          <div className="flex items-center space-x-2">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
              step >= 1 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'
            }`}>
              1
            </div>
            <div className={`flex-1 h-1 ${step >= 2 ? 'bg-blue-600' : 'bg-gray-200'}`} />
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
              step >= 2 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'
            }`}>
              2
            </div>
            <div className={`flex-1 h-1 ${step >= 3 ? 'bg-blue-600' : 'bg-gray-200'}`} />
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
              step >= 3 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'
            }`}>
              3
            </div>
          </div>
          <div className="flex justify-between mt-1 text-xs text-gray-500">
            <span>基本信息</span>
            <span>实验项目</span>
            <span>实验日期</span>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-4 max-h-[60vh] overflow-y-auto">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Building2 className="w-4 h-4 inline mr-1" />
                  学院
                </label>
                <select
                  value={college}
                  onChange={(e) => {
                    setCollege(e.target.value);
                    setMajor('');
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">请选择学院</option>
                  {COLLEGES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <GraduationCap className="w-4 h-4 inline mr-1" />
                  专业
                </label>
                <select
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  disabled={!college}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                  <option value="">请选择专业</option>
                  {college && MAJORS[college]?.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              {loading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="mt-2 text-gray-500">加载中...</p>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      <FlaskConical className="w-4 h-4 inline mr-1" />
                      实验项目
                    </label>
                    <select
                      value={experimentId}
                      onChange={(e) => {
                        setExperimentId(e.target.value);
                        const exp = experiments.find(ex => ex.id === e.target.value);
                        if (exp?.location) {
                          setExperimentLocation(exp.location);
                        }
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">请选择实验项目</option>
                      {experiments.map(exp => (
                        <option key={exp.id} value={exp.id}>
                          {exp.course_name} - {exp.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedExperiment && (
                    <div className="bg-blue-50 p-4 rounded-md">
                      <h4 className="font-medium text-blue-900 mb-1">
                        {selectedExperiment.name}
                      </h4>
                      <p className="text-sm text-blue-700 mb-2">
                        {selectedExperiment.description || '暂无描述'}
                      </p>
                      <p className="text-xs text-blue-600">
                        课程: {selectedExperiment.course_name}
                      </p>
                      {selectedExperiment.location && (
                        <p className="text-xs text-blue-600">
                          默认地点: {selectedExperiment.location}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      实验地点
                    </label>
                    <input
                      type="text"
                      value={experimentLocation}
                      onChange={(e) => setExperimentLocation(e.target.value)}
                      placeholder="请输入实验地点"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-4">
                  <Calendar className="w-4 h-4 inline mr-1" />
                  实验日期
                </label>

                {/* Date Display */}
                <div className="text-center mb-6">
                  <div className="text-3xl font-bold text-blue-600">
                    {year}年{month}月{day}日
                  </div>
                  <div className="text-gray-500 mt-1">
                    {experimentDate}
                  </div>
                </div>

                {/* Year Slider */}
                <div className="mb-4">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>年</span>
                    <span className="font-medium">{year}</span>
                  </div>
                  <input
                    type="range"
                    min={2020}
                    max={2030}
                    value={year}
                    onChange={(e) => setYear(parseInt(e.target.value))}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                  <div className="flex justify-between text-xs text-gray-400 mt-1">
                    <span>2020</span>
                    <span>2030</span>
                  </div>
                </div>

                {/* Month Slider */}
                <div className="mb-4">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>月</span>
                    <span className="font-medium">{month}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={12}
                    value={month}
                    onChange={(e) => setMonth(parseInt(e.target.value))}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                  <div className="flex justify-between text-xs text-gray-400 mt-1">
                    <span>1</span>
                    <span>12</span>
                  </div>
                </div>

                {/* Day Slider */}
                <div className="mb-4">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>日</span>
                    <span className="font-medium">{day}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={31}
                    value={day}
                    onChange={(e) => setDay(parseInt(e.target.value))}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                  <div className="flex justify-between text-xs text-gray-400 mt-1">
                    <span>1</span>
                    <span>31</span>
                  </div>
                </div>

                {/* Quick Select */}
                <div className="flex space-x-2 mt-4">
                  <button
                    onClick={() => {
                      const today = new Date();
                      setYear(today.getFullYear());
                      setMonth(today.getMonth() + 1);
                      setDay(today.getDate());
                    }}
                    className="px-3 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded-full text-gray-700"
                  >
                    今天
                  </button>
                  <button
                    onClick={() => {
                      const yesterday = new Date();
                      yesterday.setDate(yesterday.getDate() - 1);
                      setYear(yesterday.getFullYear());
                      setMonth(yesterday.getMonth() + 1);
                      setDay(yesterday.getDate());
                    }}
                    className="px-3 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded-full text-gray-700"
                  >
                    昨天
                  </button>
                  <button
                    onClick={() => {
                      const lastWeek = new Date();
                      lastWeek.setDate(lastWeek.getDate() - 7);
                      setYear(lastWeek.getFullYear());
                      setMonth(lastWeek.getMonth() + 1);
                      setDay(lastWeek.getDate());
                    }}
                    className="px-3 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded-full text-gray-700"
                  >
                    一周前
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-between px-6 py-4 border-t border-gray-200">
          {step > 1 ? (
            <button
              onClick={() => setStep(step - 1)}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
            >
              上一步
            </button>
          ) : (
            <button
              onClick={handleClose}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
            >
              取消
            </button>
          )}

          {step < 3 ? (
            <button
              onClick={handleNext}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              下一步
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              创建报告
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
