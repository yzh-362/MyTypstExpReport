import React, { useState } from 'react';
import { PlotData, PlotType } from '../store/useNotebookStore';
import { LineChart, BarChart3, Activity, Grid3X3, Sparkles } from 'lucide-react';

interface PlotEditorProps {
  data: PlotData;
  onChange: (data: PlotData) => void;
  readOnly?: boolean;
}

const plotTypeIcons: Record<PlotType, React.ReactNode> = {
  line: <LineChart className="w-4 h-4" />,
  scatter: <Activity className="w-4 h-4" />,
  bar: <BarChart3 className="w-4 h-4" />,
  heatmap: <Grid3X3 className="w-4 h-4" />,
  smooth: <Sparkles className="w-4 h-4" />,
};

const plotTypeLabels: Record<PlotType, string> = {
  line: '折线图',
  scatter: '散点图',
  bar: '柱状图',
  heatmap: '热图',
  smooth: '平滑曲线',
};

export default function PlotEditor({ data, onChange, readOnly = false }: PlotEditorProps) {
  const [localData, setLocalData] = useState<PlotData>(data);

  const updateField = <K extends keyof PlotData>(field: K, value: PlotData[K]) => {
    if (readOnly) return;
    const newData = { ...localData, [field]: value };
    setLocalData(newData);
    onChange(newData);
  };

  const parseArrayInput = (input: string): number[] => {
    return input
      .split(/[,，\s]+/)
      .map(s => parseFloat(s.trim()))
      .filter(n => !isNaN(n));
  };

  const arrayToString = (arr: number[]): string => arr.join(', ');

  const isHeatmap = localData.type === 'heatmap';

  return (
    <div className="p-4 bg-white rounded-lg border border-gray-200">
      {/* Plot Type Selector */}
      <div className="flex flex-wrap gap-2 mb-4">
        {(Object.keys(plotTypeLabels) as PlotType[]).map((type) => (
          <button
            key={type}
            onClick={() => updateField('type', type)}
            disabled={readOnly}
            className={`flex items-center space-x-1 px-3 py-1.5 rounded-md text-sm transition-colors ${
              localData.type === type
                ? 'bg-blue-100 text-blue-700 border border-blue-300'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            } ${readOnly ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {plotTypeIcons[type]}
            <span>{plotTypeLabels[type]}</span>
          </button>
        ))}
      </div>

      {/* Common Fields */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div>
          <label className="block text-xs text-gray-500 mb-1">图表标题</label>
          <input
            type="text"
            value={localData.title || ''}
            onChange={(e) => updateField('title', e.target.value)}
            readOnly={readOnly}
            className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="输入标题"
          />
        </div>
        {!isHeatmap && (
          <>
            <div>
              <label className="block text-xs text-gray-500 mb-1">X轴标签</label>
              <input
                type="text"
                value={localData.xLabel || ''}
                onChange={(e) => updateField('xLabel', e.target.value)}
                readOnly={readOnly}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="X轴"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Y轴标签</label>
              <input
                type="text"
                value={localData.yLabel || ''}
                onChange={(e) => updateField('yLabel', e.target.value)}
                readOnly={readOnly}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Y轴"
              />
            </div>
          </>
        )}
      </div>

      {/* Data Input */}
      {isHeatmap ? (
        <div className="mb-4">
          <label className="block text-xs text-gray-500 mb-1">热图矩阵数据 (每行一个数组)</label>
          <textarea
            value={localData.matrix?.map(row => `[${row.join(', ')}]`).join('\n') || ''}
            onChange={(e) => {
              if (readOnly) return;
              const lines = e.target.value.split('\n');
              const matrix = lines
                .map(line => {
                  const match = line.match(/\[(.*?)\]/);
                  if (match) {
                    return match[1].split(/[,\s]+/).map(s => parseFloat(s.trim())).filter(n => !isNaN(n));
                  }
                  return [];
                })
                .filter(row => row.length > 0);
              updateField('matrix', matrix);
            }}
            readOnly={readOnly}
            className="w-full h-24 px-2 py-1 text-sm font-mono border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="[1, 2, 3]\n[4, 5, 6]\n[7, 8, 9]"
          />
          <div className="mt-2">
            <label className="block text-xs text-gray-500 mb-1">单元格大小 (pt)</label>
            <input
              type="number"
              value={localData.cellSize || 20}
              onChange={(e) => updateField('cellSize', parseInt(e.target.value) || 20)}
              readOnly={readOnly}
              className="w-24 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div>
            <label className="block text-xs text-gray-500 mb-1">X值 (逗号分隔)</label>
            <textarea
              value={arrayToString(localData.xValues || [])}
              onChange={(e) => updateField('xValues', parseArrayInput(e.target.value))}
              readOnly={readOnly}
              className="w-full h-20 px-2 py-1 text-sm font-mono border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="1, 2, 3, 4, 5"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Y值 (逗号分隔)</label>
            <textarea
              value={arrayToString(localData.yValues || [])}
              onChange={(e) => updateField('yValues', parseArrayInput(e.target.value))}
              readOnly={readOnly}
              className="w-full h-20 px-2 py-1 text-sm font-mono border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="2, 4, 6, 8, 10"
            />
          </div>
        </div>
      )}

      {/* Options */}
      {!isHeatmap && (
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="checkbox"
              checked={localData.showPoints ?? true}
              onChange={(e) => updateField('showPoints', e.target.checked)}
              disabled={readOnly}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-600">显示数据点</span>
          </label>

          {(localData.type === 'line' || localData.type === 'scatter') && (
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={localData.showRegression ?? false}
                onChange={(e) => updateField('showRegression', e.target.checked)}
                disabled={readOnly}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm text-gray-600">显示回归线</span>
            </label>
          )}

          {localData.type === 'bar' && (
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-600">柱状图数据:</span>
              <input
                type="text"
                value={arrayToString(localData.barData || [])}
                onChange={(e) => updateField('barData', parseArrayInput(e.target.value))}
                readOnly={readOnly}
                className="w-32 px-2 py-1 text-sm font-mono border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="1, 2, 3"
              />
            </div>
          )}
        </div>
      )}

      {/* Preview */}
      <div className="mt-4 p-3 bg-gray-50 rounded border border-gray-200">
        <div className="text-xs text-gray-500 mb-2">Typst 代码预览:</div>
        <pre className="text-xs font-mono text-gray-700 whitespace-pre-wrap">
          {isHeatmap 
            ? `#simple-heatmap((${localData.matrix?.map(r => `(${r.join(', ')})`).join(', ') || ''}), cell-size: ${localData.cellSize || 20}pt)`
            : localData.type === 'bar'
            ? `#simple-bar-chart((${localData.yValues?.join(', ') || ''}))`
            : `#simple-line-plot(
  (${localData.xValues?.join(', ') || ''}),
  (${localData.yValues?.join(', ') || ''}),
  title: "${localData.title || ''}",
  x-label: "${localData.xLabel || ''}",
  y-label: "${localData.yLabel || ''}",
  show-points: ${localData.showPoints ?? true},
  ${localData.showRegression ? `regression-data: linear-regression((${localData.xValues?.join(', ') || ''}), (${localData.yValues?.join(', ') || ''})),` : ''}
  ${localData.type === 'smooth' ? 'smooth: true,' : ''}
)`}
        </pre>
      </div>
    </div>
  );
}
