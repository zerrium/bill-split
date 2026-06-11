import type { BillData, Step, Theme } from '../types';
import { APP_SLUG } from '../config';

const KEY = `${APP_SLUG}_state`;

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
