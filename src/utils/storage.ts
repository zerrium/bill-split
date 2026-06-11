import type { BillData, Step, Theme } from '../types';

const KEY = 'billsplit_state';

export interface PersistedState {
  bill: BillData;
  step: Step;
  theme: Theme;
  savedAt: number;
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Quota exceeded or private browsing – silently ignore
  }
}

export function loadState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedState;
    // Basic shape guard
    if (!parsed.bill || !parsed.step) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
