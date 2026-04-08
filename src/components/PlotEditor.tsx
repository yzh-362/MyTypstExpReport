import React from 'react';
import { useNotebookStore } from '../store/useNotebookStore';
import { Info } from 'lucide-react';

interface PlotData {
  tableId?: string;
  xCol?: number;
  yCol?: number;
  title?: string;
  xLabel?: string;
  yLabel?: string;
  type?: 'line' | 'bar' | 'scatter';
  regression?: boolean;
}

interface PlotEditorProps {
  data: PlotData;
  onChange: (data: PlotData) => void;
}

export default function PlotEditor({ data, onChange }: PlotEditorProps) {
  const { cells } = useNotebookStore();
  const tableCells = cells.filter(c => c.type === 'table');

  const selectedTable = tableCells.find(c => c.id === data.tableId);
  const tableData = selectedTable?.data as string[][] | undefined;
  
  const colsCount = tableData && tableData.length > 0 ? tableData[0].length : 0;
  
  // Helper to get column letter (A, B, C...)
  const getColLetter = (index: number) => {
    let letter = '';
    let temp = index;
    while (temp >= 0) {
      letter = String.fromCharCode(65 + (temp % 26)) + letter;
      temp = Math.floor(temp / 26) - 1;
    }
    return letter;
  };

  const colOptions = Array.from({ length: colsCount }, (_, i) => i);

  return (
    <div className="flex flex-col space-y-4 p-4 bg-gray-50 rounded-md border border-gray-200">
      {!selectedTable && (
        <div className="flex items-start space-x-2 bg-blue-50 text-blue-700 p-3 rounded-md border border-blue-100 mb-2">
          <Info className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium">图表需要基于表格数据生成</p>
            <p className="mt-1 opacity-90">请先在文档中创建一个表格（或使用现有表格），然后在此处选择它作为数据源。您可以直接将 Excel 数据粘贴到表格中。</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">数据源 (选择表格)</label>
          <select
            value={data.tableId || ''}
            onChange={(e) => onChange({ ...data, tableId: e.target.value })}
            className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 bg-white"
          >
            <option value="">请选择一个表格...</option>
            {tableCells.map((cell, idx) => (
              <option key={cell.id} value={cell.id}>
                {cell.sectionName || `未命名表格 ${idx + 1}`}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">图表类型</label>
          <select
            value={data.type || 'line'}
            onChange={(e) => onChange({ ...data, type: e.target.value as any })}
            className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 bg-white"
          >
            <option value="line">折线图 (Line Plot)</option>
            <option value="scatter">散点图 (Scatter Plot)</option>
            <option value="bar">柱状图 (Bar Chart)</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">X 轴数据列</label>
          <select
            value={data.xCol ?? ''}
            onChange={(e) => onChange({ ...data, xCol: parseInt(e.target.value) })}
            className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 bg-white disabled:bg-gray-100"
            disabled={!selectedTable}
          >
            <option value="">选择 X 轴列...</option>
            {colOptions.map(i => (
              <option key={i} value={i}>列 {getColLetter(i)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Y 轴数据列</label>
          <select
            value={data.yCol ?? ''}
            onChange={(e) => onChange({ ...data, yCol: parseInt(e.target.value) })}
            className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 bg-white disabled:bg-gray-100"
            disabled={!selectedTable}
          >
            <option value="">选择 Y 轴列...</option>
            {colOptions.map(i => (
              <option key={i} value={i}>列 {getColLetter(i)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">图表标题 (可选)</label>
          <input
            type="text"
            value={data.title || ''}
            onChange={(e) => onChange({ ...data, title: e.target.value })}
            className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 bg-white"
            placeholder="例如: 速度与时间的关系"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">X 轴标签 (可选)</label>
          <input
            type="text"
            value={data.xLabel || ''}
            onChange={(e) => onChange({ ...data, xLabel: e.target.value })}
            className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 bg-white"
            placeholder="例如: 时间 (s)"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Y 轴标签 (可选)</label>
          <input
            type="text"
            value={data.yLabel || ''}
            onChange={(e) => onChange({ ...data, yLabel: e.target.value })}
            className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 bg-white"
            placeholder="例如: 速度 (m/s)"
          />
        </div>

        <div className="flex items-center mt-6">
          <input
            type="checkbox"
            id={`regression-${data.tableId}`}
            checked={data.regression || false}
            onChange={(e) => onChange({ ...data, regression: e.target.checked })}
            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
          />
          <label htmlFor={`regression-${data.tableId}`} className="ml-2 block text-sm text-gray-900 cursor-pointer">
            显示线性拟合线 (Linear Regression)
          </label>
        </div>
      </div>
    </div>
  );
}
