import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import { Upload, Plus, Trash2 } from 'lucide-react';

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
          // Filter out empty rows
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

  // Ensure we have at least an empty 2x2 table
  const displayData = data && data.length > 0 ? data : [['', ''], ['', '']];

  return (
    <div className="flex flex-col space-y-4">
      <div className="flex items-center space-x-4 bg-gray-50 p-2 rounded-md border">
        <input
          type="file"
          accept=".csv,.txt"
          className="hidden"
          ref={fileInputRef}
          onChange={handleFileUpload}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center space-x-1 px-3 py-1.5 bg-white border border-gray-300 rounded text-sm hover:bg-gray-50 transition-colors"
        >
          <Upload className="w-4 h-4" />
          <span>Import CSV/TXT</span>
        </button>
        <div className="flex items-center space-x-2">
          <span className="text-sm text-gray-600">Delimiter:</span>
          <input
            type="text"
            value={delimiter}
            onChange={(e) => setDelimiter(e.target.value)}
            className="w-12 px-2 py-1 text-sm border rounded"
            placeholder=","
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse border border-gray-300">
          <tbody>
            {displayData.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, colIndex) => (
                  <td key={colIndex} className="border border-gray-300 relative group">
                    <input
                      type="text"
                      value={cell}
                      onChange={(e) => updateCell(rowIndex, colIndex, e.target.value)}
                      className="w-full min-w-[80px] p-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    {rowIndex === 0 && (
                      <button
                        onClick={() => deleteCol(colIndex)}
                        className="absolute -top-6 left-1/2 transform -translate-x-1/2 p-1 text-red-500 opacity-0 group-hover:opacity-100 hover:bg-red-50 rounded"
                        title="Delete Column"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </td>
                ))}
                <td className="w-8 border-none p-1">
                  <button
                    onClick={() => deleteRow(rowIndex)}
                    className="p-1 text-red-500 hover:bg-red-50 rounded"
                    title="Delete Row"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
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
          <span>Add Row</span>
        </button>
        <button
          onClick={addCol}
          className="flex items-center space-x-1 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add Column</span>
        </button>
      </div>
    </div>
  );
}
