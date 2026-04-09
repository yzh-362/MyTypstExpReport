import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';

// New cell types aligned with Typst template functions
export type CellType =
  | 'typst'           // Raw Typst content
  | 'plot'            // simple-line-plot, simple-bar-chart, simple-heatmap
  | 'question'        // question-box
  | 'code-block'      // Python code with pyodide execution
  | 'table-v2';       // Visual table editor -> Typst table

// Plot types supported by the template
export type PlotType = 'line' | 'scatter' | 'bar' | 'heatmap' | 'smooth';

export interface PlotData {
  type: PlotType;
  title?: string;
  xLabel?: string;
  yLabel?: string;
  xValues: number[];
  yValues: number[];
  showPoints?: boolean;
  showRegression?: boolean;
  smooth?: boolean;
  barData?: number[];
  // For heatmap
  matrix?: number[][];
  cellSize?: number;
}

export interface QuestionData {
  title: string;
  questions: string[];  // List of questions
}

export interface CodeBlockData {
  code: string;
  output?: string;
  executed?: boolean;
  language: 'python' | 'javascript' | 'typst';
}

export interface TableV2Data {
  rows: number;
  cols: number;
  headers: string[];
  data: string[][];  // 2D array of cell values
  caption?: string;
}

export interface ImageData {
  src: string;  // base64 or URL
  caption?: string;
  width?: string;  // e.g., "80%", "10cm"
}

export interface Cell {
  id: string;
  type: CellType;
  content: string;  // For typst type
  sectionName?: string;
  data?: PlotData | QuestionData | CodeBlockData | TableV2Data | ImageData;
  isLocked?: boolean;  // If true, cell cannot be edited or deleted
  indentLevel?: number;  // Indentation level for the cell (0 = no indent)
}

interface NotebookState {
  cells: Cell[];
  templateContent: string;  // The Typst template library (read-only)
  setCells: (cells: Cell[]) => void;
  setTemplateContent: (content: string) => void;
  addCell: (index: number, type: CellType) => void;
  updateCell: (id: string, updates: string | Partial<Cell>) => void;
  deleteCell: (id: string) => void;
  moveCell: (id: string, direction: 'up' | 'down') => void;
  changeCellType: (id: string, type: CellType) => void;
  adjustIndent: (id: string, delta: number) => void;  // Adjust cell indentation level
}

// Default data generators for each type
const createDefaultData = (type: CellType): Cell['data'] => {
  switch (type) {
    case 'plot':
      return {
        type: 'line',
        xValues: [1, 2, 3, 4, 5],
        yValues: [2, 4, 6, 8, 10],
        title: '示例图表',
        xLabel: 'X轴',
        yLabel: 'Y轴',
        showPoints: true,
        showRegression: false,
        smooth: false,
      } as PlotData;
    
    case 'question':
      return {
        title: '问题与思考',
        questions: [
          '请描述实验的主要现象',
          '分析实验结果与理论预期的差异',
          '提出改进实验的建议',
        ],
      } as QuestionData;
    
    case 'code-block':
      return {
        code: '# 在此输入Python代码\nimport numpy as np\n\nx = np.array([1, 2, 3, 4, 5])\ny = x * 2\nprint(y)',
        output: '',
        executed: false,
        language: 'python',
      } as CodeBlockData;
    
    case 'table-v2':
      return {
        rows: 3,
        cols: 3,
        headers: ['列1', '列2', '列3'],
        data: [
          ['数据1', '数据2', '数据3'],
          ['数据4', '数据5', '数据6'],
        ],
        caption: '实验数据表',
      } as TableV2Data;
    
    case 'image':
      return {
        src: '',
        caption: '实验装置图',
        width: '80%',
      } as ImageData;
    
    default:
      return undefined;
  }
};

export const useNotebookStore = create<NotebookState>((set) => ({
  cells: [],
  templateContent: '',  // Will be loaded from backend
  setCells: (cells) => set({ cells }),
  setTemplateContent: (content) => set({ templateContent: content }),
  addCell: (index, type) => set((state) => {
    const newCell: Cell = { 
      id: uuidv4(), 
      type, 
      content: type === 'typst' ? '' : '',
      data: createDefaultData(type),
      isLocked: false,
    };
    const newCells = [...state.cells];
    newCells.splice(index + 1, 0, newCell);
    return { cells: newCells };
  }),
  updateCell: (id, updates) => set((state) => ({
    cells: state.cells.map(cell => {
      if (cell.id === id) {
        // Prevent editing locked cells
        if (cell.isLocked) return cell;
        
        if (typeof updates === 'string') {
          return { ...cell, content: updates };
        }
        return { ...cell, ...updates };
      }
      return cell;
    })
  })),
  deleteCell: (id) => set((state) => ({
    cells: state.cells.filter(cell => {
      // Prevent deleting locked cells
      if (cell.id === id && cell.isLocked) return true;
      return cell.id !== id;
    })
  })),
  moveCell: (id, direction) => set((state) => {
    const index = state.cells.findIndex(c => c.id === id);
    if (index < 0) return state;
    if (direction === 'up' && index === 0) return state;
    if (direction === 'down' && index === state.cells.length - 1) return state;

    const newCells = [...state.cells];
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    [newCells[index], newCells[swapIndex]] = [newCells[swapIndex], newCells[index]];
    return { cells: newCells };
  }),
  changeCellType: (id, type) => set((state) => ({
    cells: state.cells.map(cell => {
      if (cell.id === id) {
        // Prevent changing locked cells
        if (cell.isLocked) return cell;
        
        return { 
          ...cell, 
          type,
          data: createDefaultData(type),
          content: type === 'typst' ? cell.content : '',
        };
      }
      return cell;
    })
  })),
  adjustIndent: (id, delta) => set((state) => ({
    cells: state.cells.map(cell => {
      if (cell.id === id) {
        const currentIndent = cell.indentLevel ?? 0;
        const newIndent = Math.max(0, currentIndent + delta);
        return { ...cell, indentLevel: newIndent };
      }
      return cell;
    })
  }))
}));
