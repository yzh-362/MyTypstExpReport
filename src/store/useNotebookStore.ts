import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';

export type CellType = 'code' | 'typst' | 'table' | 'plot';

export interface Cell {
  id: string;
  type: CellType;
  content: string;
  sectionName?: string;
  language?: string;
  data?: any;
}

interface NotebookState {
  cells: Cell[];
  setCells: (cells: Cell[]) => void;
  addCell: (index: number, type: CellType) => void;
  updateCell: (id: string, updates: string | Partial<Cell>) => void;
  deleteCell: (id: string) => void;
  moveCell: (id: string, direction: 'up' | 'down') => void;
  changeCellType: (id: string, type: CellType) => void;
}

export const useNotebookStore = create<NotebookState>((set) => ({
  cells: [],
  setCells: (cells) => set({ cells }),
  addCell: (index, type) => set((state) => {
    const newCell: Cell = { id: uuidv4(), type, content: '' };
    const newCells = [...state.cells];
    newCells.splice(index + 1, 0, newCell);
    return { cells: newCells };
  }),
  updateCell: (id, updates) => set((state) => ({
    cells: state.cells.map(cell => {
      if (cell.id === id) {
        if (typeof updates === 'string') {
          return { ...cell, content: updates };
        }
        return { ...cell, ...updates };
      }
      return cell;
    })
  })),
  deleteCell: (id) => set((state) => ({
    cells: state.cells.filter(cell => cell.id !== id)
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
    cells: state.cells.map(cell => cell.id === id ? { ...cell, type } : cell)
  }))
}));
