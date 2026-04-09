import React, { useState, useEffect } from 'react';
import { TableV2Data } from '../store/useNotebookStore';
import { Plus, Minus, Trash2, Table } from 'lucide-react';

interface TableV2EditorProps {
  data: TableV2Data;
  onChange: (data: TableV2Data) => void;
  readOnly?: boolean;
}

export default function TableV2Editor({ data, onChange, readOnly = false }: TableV2EditorProps) {
  const [localData, setLocalData] = useState<TableV2Data>(data);

  useEffect(() => {
    setLocalData(data);
  }, [data]);

  const updateField = <K extends keyof TableV2Data>(field: K, value: TableV2Data[K]) => {
    if (readOnly) return;
    const newData = { ...localData, [field]: value };
    setLocalData(newData);
    onChange(newData);
  };

  const updateHeader = (index: number, value: string) => {
    if (readOnly) return;
    const newHeaders = [...localData.headers];
    newHeaders[index] = value;
    updateField('headers', newHeaders);
  };

  const updateCell = (rowIndex: number, colIndex: number, value: string) => {
    if (readOnly) return;
    const newData = [...localData.data];
    if (!newData[rowIndex]) {
      newData[rowIndex] = [];
    }
    newData[rowIndex][colIndex] = value;
    updateField('data', newData);
  };

  const addRow = () => {
    if (readOnly) return;
    const newRow = Array(localData.cols).fill('');
    updateField('data', [...localData.data, newRow]);
    updateField('rows', localData.rows + 1);
  };

  const removeRow = (index: number) => {
    if (readOnly || localData.rows <= 1) return;
    const newData = localData.data.filter((_, i) => i !== index);
    updateField('data', newData);
    updateField('rows', localData.rows - 1);
  };

  const addCol = () => {
    if (readOnly) return;
    const newHeaders = [...localData.headers, `列${localData.cols + 1}`];
    const newData = localData.data.map(row => [...row, '']);
    updateField('headers', newHeaders);
    updateField('data', newData);
    updateField('cols', localData.cols + 1);
  };

  const removeCol = (index: number) => {
    if (readOnly || localData.cols <= 1) return;
    const newHeaders = localData.headers.filter((_, i) => i !== index);
    const newData = localData.data.map(row => row.filter((_, i) => i !== index));
    updateField('headers', newHeaders);
    updateField('data', newData);
    updateField('cols', localData.cols - 1);
  };

  // Generate Typst table code
  const generateTypstCode = () => {
    const headers = localData.headers.map(h => `[${h}]`).join(', ');
    const cells = localData.data
      .flatMap(row => row.map(cell => `[${cell || ''}]`))
      .join(', ');
    
    return `#figure(
  table(
    columns: ${localData.cols},
    ${headers},
    ${cells}
  ),
  caption: "${localData.caption || '表格'}"
)`;
  };

  return (
    <div className="p-4 bg-white rounded-lg border border-gray-200">
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <Table className="w-4 h-4 text-gray-500" />
          <span className="text-sm text-gray-600">表格编辑器</span>
        </div>
        {!readOnly && (
          <div className="flex items-center space-x-1">
            <button
              onClick={addRow}
              className="flex items-center space-x-1 px-2 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>行</span>
            </button>
            <button
              onClick={addCol}
              className="flex items-center space-x-1 px-2 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>列</span>
            </button>
          </div>
        )}
      </div>

      {/* Caption Input */}
      <div className="mb-4">
        <label className="block text-xs text-gray-500 mb-1">表格标题</label>
        <input
          type="text"
          value={localData.caption || ''}
          onChange={(e) => updateField('caption', e.target.value)}
          readOnly={readOnly}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="输入表格标题"
        />
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="p-1 w-8"></th>
              {localData.headers.map((header, colIndex) => (
                <th key={colIndex} className="p-1 relative">
                  <div className="flex items-center space-x-1">
                    <input
                      type="text"
                      value={header}
                      onChange={(e) => updateHeader(colIndex, e.target.value)}
                      readOnly={readOnly}
                      className="w-full px-2 py-1 text-sm font-medium bg-blue-50 border border-blue-200 rounded text-center"
                      placeholder={`列${colIndex + 1}`}
                    />
                    {!readOnly && localData.cols > 1 && (
                      <button
                        onClick={() => removeCol(colIndex)}
                        className="p-0.5 text-gray-400 hover:text-red-600"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {localData.data.map((row, rowIndex) => (
              <tr key={rowIndex}>
                <td className="p-1 text-center">
                  <div className="flex items-center justify-center space-x-1">
                    <span className="text-xs text-gray-400">{rowIndex + 1}</span>
                    {!readOnly && localData.rows > 1 && (
                      <button
                        onClick={() => removeRow(rowIndex)}
                        className="p-0.5 text-gray-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </td>
                {Array.from({ length: localData.cols }).map((_, colIndex) => (
                  <td key={colIndex} className="p-1">
                    <input
                      type="text"
                      value={row[colIndex] || ''}
                      onChange={(e) => updateCell(rowIndex, colIndex, e.target.value)}
                      readOnly={readOnly}
                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-center"
                      placeholder=""
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Stats */}
      <div className="mt-3 text-xs text-gray-500">
        {localData.rows} 行 × {localData.cols} 列
      </div>

      {/* Typst Preview */}
      <div className="mt-4 p-3 bg-gray-50 rounded border border-gray-200">
        <div className="text-xs text-gray-500 mb-2">Typst 代码预览:</div>
        <pre className="text-xs font-mono text-gray-700 whitespace-pre-wrap">
          {generateTypstCode()}
        </pre>
      </div>
    </div>
  );
}
