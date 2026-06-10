import { useState, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { AppContext } from './store/context';
import { BillData, Step, Theme } from './types';
import { useThemeEffect } from './hooks/useTheme';
import Layout from './components/Layout';
import PayersStep from './components/steps/PayersStep';
import ScanStep from './components/steps/ScanStep';
import ItemsStep from './components/steps/ItemsStep';
import ResultStep from './components/steps/ResultStep';
import StepIndicator from './components/StepIndicator';

const initialBill: BillData = {
  id: uuidv4(),
  title: '',
  date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
  payers: [],
  items: [],
  taxRate: 0,
  tipAmount: 0,
  currency: 'USD',
};

export default function App() {
  const [bill, setBill] = useState<BillData>(initialBill);
  const [step, setStep] = useState<Step>('payers');
  const [theme, setTheme] = useState<Theme>('auto');
  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatus, setOcrStatus] = useState('');

  useThemeEffect(theme);

  const handleSetOcrProgress = useCallback((p: number, status?: string) => {
    setOcrProgress(p);
    if (status) setOcrStatus(status);
  }, []);

  const steps: Step[] = ['payers', 'scan', 'items', 'result'];
  const stepIndex = steps.indexOf(step);

  return (
    <AppContext.Provider value={{
      bill, setBill,
      step, setStep,
      theme, setTheme,
      isProcessing, setProcessing: setIsProcessing,
      ocrProgress, ocrStatus,
      setOcrProgress: handleSetOcrProgress,
    }}>
      <Layout>
        <StepIndicator currentStep={step} />
        <div className="animate-fade-in">
          {step === 'payers' && <PayersStep />}
          {step === 'scan' && <ScanStep />}
          {step === 'items' && <ItemsStep />}
          {step === 'result' && <ResultStep />}
        </div>
      </Layout>
    </AppContext.Provider>
  );
}
