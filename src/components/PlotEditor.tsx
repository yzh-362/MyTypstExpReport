import React from 'react';
import { useNotebookStore } from '../store/useNotebookStore';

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
  const colOptions = Array.from({ length: colsCount }, (_, i) => i);

  return (
    <div className="flex flex-col space-y-4 p-4 bg-gray-50 rounded-md border">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Data Source (Table)</label>
          <select
            value={data.tableId || ''}
            onChange={(e) => onChange({ ...data, tableId: e.target.value })}
            className="w-full p-2 border rounded-md focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Select a table...</option>
            {tableCells.map(cell => (
              <option key={cell.id} value={cell.id}>
                {cell.sectionName || 'Unnamed Table'}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Plot Type</label>
          <select
            value={data.type || 'line'}
            onChange={(e) => onChange({ ...data, type: e.target.value as any })}
            className="w-full p-2 border rounded-md focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="line">Line Plot</option>
            <option value="scatter">Scatter Plot</option>
            <option value="bar">Bar Chart</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">X Column Index</label>
          <select
            value={data.xCol ?? ''}
            onChange={(e) => onChange({ ...data, xCol: parseInt(e.target.value) })}
            className="w-full p-2 border rounded-md focus:ring-blue-500 focus:border-blue-500"
            disabled={!selectedTable}
          >
            <option value="">Select X column...</option>
            {colOptions.map(i => (
              <option key={i} value={i}>Column {i + 1}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Y Column Index</label>
          <select
            value={data.yCol ?? ''}
            onChange={(e) => onChange({ ...data, yCol: parseInt(e.target.value) })}
            className="w-full p-2 border rounded-md focus:ring-blue-500 focus:border-blue-500"
            disabled={!selectedTable}
          >
            <option value="">Select Y column...</option>
            {colOptions.map(i => (
              <option key={i} value={i}>Column {i + 1}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Plot Title</label>
          <input
            type="text"
            value={data.title || ''}
            onChange={(e) => onChange({ ...data, title: e.target.value })}
            className="w-full p-2 border rounded-md focus:ring-blue-500 focus:border-blue-500"
            placeholder="e.g. Speed vs Time"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">X Axis Label</label>
          <input
            type="text"
            value={data.xLabel || ''}
            onChange={(e) => onChange({ ...data, xLabel: e.target.value })}
            className="w-full p-2 border rounded-md focus:ring-blue-500 focus:border-blue-500"
            placeholder="e.g. Time (s)"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Y Axis Label</label>
          <input
            type="text"
            value={data.yLabel || ''}
            onChange={(e) => onChange({ ...data, yLabel: e.target.value })}
            className="w-full p-2 border rounded-md focus:ring-blue-500 focus:border-blue-500"
            placeholder="e.g. Speed (m/s)"
          />
        </div>

        <div className="flex items-center mt-6">
          <input
            type="checkbox"
            id="regression"
            checked={data.regression || false}
            onChange={(e) => onChange({ ...data, regression: e.target.checked })}
            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
          />
          <label htmlFor="regression" className="ml-2 block text-sm text-gray-900">
            Show Linear Regression
          </label>
        </div>
      </div>
    </div>
  );
}
