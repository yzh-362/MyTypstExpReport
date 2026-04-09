import React, { useState } from 'react';
import { QuestionData } from '../store/useNotebookStore';
import { Plus, Trash2, HelpCircle } from 'lucide-react';

interface QuestionEditorProps {
  data: QuestionData;
  onChange: (data: QuestionData) => void;
  readOnly?: boolean;
}

export default function QuestionEditor({ data, onChange, readOnly = false }: QuestionEditorProps) {
  const [localData, setLocalData] = useState<QuestionData>(data);

  const updateField = <K extends keyof QuestionData>(field: K, value: QuestionData[K]) => {
    if (readOnly) return;
    const newData = { ...localData, [field]: value };
    setLocalData(newData);
    onChange(newData);
  };

  const addQuestion = () => {
    if (readOnly) return;
    const newQuestions = [...localData.questions, ''];
    updateField('questions', newQuestions);
  };

  const updateQuestion = (index: number, value: string) => {
    if (readOnly) return;
    const newQuestions = [...localData.questions];
    newQuestions[index] = value;
    updateField('questions', newQuestions);
  };

  const removeQuestion = (index: number) => {
    if (readOnly) return;
    const newQuestions = localData.questions.filter((_, i) => i !== index);
    updateField('questions', newQuestions);
  };

  return (
    <div className="p-4 bg-white rounded-lg border border-gray-200">
      {/* Title Input */}
      <div className="mb-4">
        <label className="block text-xs text-gray-500 mb-1">标题</label>
        <input
          type="text"
          value={localData.title}
          onChange={(e) => updateField('title', e.target.value)}
          readOnly={readOnly}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="问题与思考"
        />
      </div>

      {/* Questions List */}
      <div className="space-y-2">
        <label className="block text-xs text-gray-500">问题列表</label>
        {localData.questions.map((question, index) => (
          <div key={index} className="flex items-start space-x-2">
            <div className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium mt-1">
              {index + 1}
            </div>
            <textarea
              value={question}
              onChange={(e) => updateQuestion(index, e.target.value)}
              readOnly={readOnly}
              className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              rows={2}
              placeholder={`问题 ${index + 1}`}
            />
            {!readOnly && (
              <button
                onClick={() => removeQuestion(index)}
                className="p-1 text-gray-400 hover:text-red-600 mt-1"
                title="删除问题"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Add Question Button */}
      {!readOnly && (
        <button
          onClick={addQuestion}
          className="mt-3 flex items-center space-x-1 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>添加问题</span>
        </button>
      )}

      {/* Preview */}
      <div className="mt-4 p-3 bg-gray-50 rounded border border-gray-200">
        <div className="text-xs text-gray-500 mb-2">Typst 代码预览:</div>
        <pre className="text-xs font-mono text-gray-700 whitespace-pre-wrap">
          {`#question-box(title: "${localData.title}")[
${localData.questions.map((q, i) => `  + ${q || `问题 ${i + 1}`}`).join('\n')}
]`}
        </pre>
      </div>
    </div>
  );
}
