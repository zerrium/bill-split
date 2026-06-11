import { createContext, type Dispatch, type SetStateAction, useContext } from 'react';
import type { BillData, Step, Theme } from '../types';

export interface AppState {
  bill: BillData;
  step: Step;
  theme: Theme;
  isProcessing: boolean;
  ocrProgress: number;
  ocrStatus: string;
}

export interface AppActions {
  setBill: Dispatch<SetStateAction<BillData>> | ((b: any) => void);
  setStep: (step: Step) => void;
  setTheme: (theme: Theme) => void;
  setProcessing: (v: boolean) => void;
  setOcrProgress: (p: number, status?: string) => void;
  makeFreshBill: () => BillData;
}

export const AppContext = createContext<(AppState & AppActions) | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
