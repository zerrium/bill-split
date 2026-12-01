import { useState, useCallback, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { AppContext } from './store/context';
import type { BillData, Step, Theme } from './types';
import { useThemeEffect } from './hooks/useTheme';
import { saveState } from './utils/storage';
import { APP_SLUG } from './config';
import Layout from './components/Layout';
import PayersStep from './components/steps/PayersStep';
import ScanStep from './components/steps/ScanStep';
import ItemsStep from './components/steps/ItemsStep';
import ResultStep from './components/steps/ResultStep';
import StepIndicator from './components/StepIndicator';

export function makeFreshBill(): BillData {
  return {
    id: uuidv4(),
    title: '',
    date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    payers: [],
    items: [],
    taxRate: 0,
    taxAmount: 0,
    taxMode: 'rate',
    tipAmount: 0,
    serviceCharge: 0,
    currency: 'USD',
  };
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(`${APP_SLUG}_state`);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p?.bill || !p?.step) return null;
    return p as { bill: BillData; step: Step; theme: Theme };
  } catch {
    return null;
  }
}

const persisted = loadPersistedState();

export default function App() {
  const [bill, setBillState] = useState<BillData>(persisted?.bill ?? makeFreshBill());
  const [step, setStepState] = useState<Step>(persisted?.step ?? 'payers');
  const [theme, setThemeState] = useState<Theme>(persisted?.theme ?? 'auto');
  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatus, setOcrStatus] = useState('');

  useThemeEffect(theme);

  const billRef  = useRef(bill);
  const stepRef  = useRef(step);
  const themeRef = useRef(theme);
  useEffect(() => { billRef.current  = bill;  }, [bill]);
  useEffect(() => { stepRef.current  = step;  }, [step]);
  useEffect(() => { themeRef.current = theme; }, [theme]);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleSave = useCallback((b: BillData, s: Step, t: Theme) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveState({ bill: b, step: s, theme: t, savedAt: Date.now() });
    }, 600);
  }, []);

  useEffect(() => {
    const handler = () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveState({ bill: billRef.current, step: stepRef.current, theme: themeRef.current, savedAt: Date.now() });
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  const setBill = useCallback((b: BillData) => {
    setBillState(b);
    billRef.current = b;
    scheduleSave(b, stepRef.current, themeRef.current);
  }, [scheduleSave]);

  const setStep = useCallback((s: Step) => {
    setStepState(s);
    stepRef.current = s;
    scheduleSave(billRef.current, s, themeRef.current);
  }, [scheduleSave]);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    themeRef.current = t;
    scheduleSave(billRef.current, stepRef.current, t);
  }, [scheduleSave]);

  const handleSetOcrProgress = useCallback((p: number, status?: string) => {
    setOcrProgress(p);
    if (status) setOcrStatus(status);
  }, []);

  return (
    <AppContext.Provider value={{
      bill, setBill,
      step, setStep,
      theme, setTheme,
      isProcessing, setProcessing: setIsProcessing,
      ocrProgress, ocrStatus,
      setOcrProgress: handleSetOcrProgress,
      makeFreshBill,
    }}>
      <Layout>
        <StepIndicator currentStep={step} />
        <div className="animate-fade-in">
          {step === 'payers' && <PayersStep />}
          {step === 'scan'   && <ScanStep />}
          {step === 'items'  && <ItemsStep />}
          {step === 'result' && <ResultStep />}
        </div>
      </Layout>
    </AppContext.Provider>
  );
}
