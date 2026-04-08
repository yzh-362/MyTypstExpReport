import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import { Upload, Plus, Trash2, ClipboardPaste } from 'lucide-react';

interface TableEditorProps {
  data: string[][];
  onChange: (data: string[][]) => void;
}

export default function TableEditor({ data, onChange }: TableEditorProps) {
  const [delimiter, setDelimiter] = useState(',');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      delimiter: delimiter,
      complete: (results) => {
        if (results.data && Array.isArray(results.data)) {
          const validData = results.data.filter((row: any) => row.some((cell: any) => cell !== '')) as string[][];
          onChange(validData);
        }
      },
      error: (error) => {
        alert('Failed to parse file: ' + error.message);
      }
    });
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>, rowIndex: number, colIndex: number) => {
    const pasteData = e.clipboardData.getData('text');
    if (!pasteData) return;

    // Parse TSV (Excel default) or CSV
    const rows = pasteData.split(/\r?\n/).filter(row => row.trim() !== '');
    const parsedData = rows.map(row => row.split('\t'));

    // If it's just a single cell paste, let default behavior happen
    if (parsedData.length === 1 && parsedData[0].length === 1) {
       return;
    }

    e.preventDefault();

    const newData = [...data.map(row => [...row])];
    
    // Expand rows if necessary
    const requiredRows = rowIndex + parsedData.length;
    while (newData.length < requiredRows) {
      newData.push(Array(newData[0]?.length || 2).fill(''));
    }

    // Expand cols if necessary
    const maxPastedCols = Math.max(...parsedData.map(r => r.length));
    const requiredCols = colIndex + maxPastedCols;
    if (newData[0].length < requiredCols) {
      newData.forEach(row => {
        while (row.length < requiredCols) {
          row.push('');
        }
      });
    }

    // Fill data
    parsedData.forEach((r, i) => {
      r.forEach((val, j) => {
        newData[rowIndex + i][colIndex + j] = val;
      });
    });

    onChange(newData);
  };

  const addRow = () => {
    const cols = data.length > 0 ? data[0].length : 2;
    onChange([...data, Array(cols).fill('')]);
  };

  const addCol = () => {
    onChange(data.map(row => [...row, '']));
  };

  const updateCell = (rowIndex: number, colIndex: number, value: string) => {
    const newData = [...data];
    newData[rowIndex] = [...newData[rowIndex]];
    newData[rowIndex][colIndex] = value;
    onChange(newData);
  };

  const deleteRow = (rowIndex: number) => {
    onChange(data.filter((_, i) => i !== rowIndex));
  };

  const deleteCol = (colIndex: number) => {
    onChange(data.map(row => row.filter((_, i) => i !== colIndex)));
  };

  const displayData = data && data.length > 0 ? data : [['', ''], ['', '']];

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

  return (
    <div className="flex flex-col space-y-4">
      <div className="flex items-center justify-between bg-gray-50 p-2 rounded-md border">
        <div className="flex items-center space-x-4">
          <input
            type="file"
            accept=".csv,.txt"
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileUpload}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center space-x-1 px-3 py-1.5 bg-white border border-gray-300 rounded text-sm hover:bg-gray-50 transition-colors shadow-sm"
          >
            <Upload className="w-4 h-4" />
            <span>导入 CSV/TXT</span>
          </button>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-600">分隔符:</span>
            <input
              type="text"
              value={delimiter}
              onChange={(e) => setDelimiter(e.target.value)}
              className="w-12 px-2 py-1 text-sm border rounded"
              placeholder=","
            />
          </div>
        </div>
        <div className="flex items-center text-sm text-gray-500 bg-white px-3 py-1.5 rounded border border-gray-200 shadow-sm">
          <ClipboardPaste className="w-4 h-4 mr-1.5" />
          <span>支持直接从 Excel 复制粘贴到下方表格</span>
        </div>
      </div>

      <div className="overflow-x-auto border border-gray-300 rounded-sm shadow-sm">
        <table className="min-w-full border-collapse bg-white">
          <thead>
            <tr>
              <th className="w-10 bg-gray-100 border-b border-r border-gray-300"></th>
              {displayData[0].map((_, colIndex) => (
                <th key={colIndex} className="bg-gray-100 border-b border-r border-gray-300 py-1 px-2 text-center text-xs font-medium text-gray-500 relative group">
                  {getColLetter(colIndex)}
                  <button
                    onClick={() => deleteCol(colIndex)}
                    className="absolute top-1 right-1 p-0.5 text-red-500 opacity-0 group-hover:opacity-100 hover:bg-red-100 rounded"
                    title="删除列"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayData.map((row, rowIndex) => (
              <tr key={rowIndex}>
                <td className="bg-gray-100 border-b border-r border-gray-300 text-center text-xs font-medium text-gray-500 relative group">
                  {rowIndex + 1}
                  <button
                    onClick={() => deleteRow(rowIndex)}
                    className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 p-0.5 text-red-500 opacity-0 group-hover:opacity-100 hover:bg-red-100 rounded bg-gray-100"
                    title="删除行"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </td>
                {row.map((cell, colIndex) => (
                  <td key={colIndex} className="border-b border-r border-gray-300 p-0 relative">
                    <input
                      type="text"
                      value={cell}
                      onChange={(e) => updateCell(rowIndex, colIndex, e.target.value)}
                      onPaste={(e) => handlePaste(e, rowIndex, colIndex)}
                      className="w-full h-full min-w-[80px] p-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:z-10 relative bg-transparent"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex space-x-2">
        <button
          onClick={addRow}
          className="flex items-center space-x-1 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>添加行</span>
        </button>
        <button
          onClick={addCol}
          className="flex items-center space-x-1 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>添加列</span>
        </button>
      </div>
    </div>
  );
}
