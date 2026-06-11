import { Users, ScanLine, ListChecks, BarChart3 } from 'lucide-react';
import type { Step } from '../types';

const STEPS = [
  { id: 'payers' as Step, label: 'People', icon: Users },
  { id: 'scan' as Step, label: 'Scan', icon: ScanLine },
  { id: 'items' as Step, label: 'Assign', icon: ListChecks },
  { id: 'result' as Step, label: 'Split', icon: BarChart3 },
];

export default function StepIndicator({ currentStep }: { currentStep: Step }) {
  const currentIdx = STEPS.findIndex(s => s.id === currentStep);

  return (
    <div className="flex items-center mb-8">
      {STEPS.map((step, idx) => {
        const Icon = step.icon;
        const isActive = idx === currentIdx;
        const isDone = idx < currentIdx;

        return (
          <div key={step.id} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-300 ${
                  isActive
                    ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/30 scale-110'
                    : isDone
                    ? 'bg-indigo-500/20 text-indigo-400'
                    : 'bg-[var(--surface-2)] text-[var(--text-muted)]'
                }`}
              >
                <Icon size={16} />
              </div>
              <span
                className={`text-[10px] font-medium whitespace-nowrap ${
                  isActive ? 'text-indigo-400' : isDone ? 'text-indigo-400/70' : 'text-[var(--text-muted)]'
                }`}
              >
                {step.label}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <div className="flex-1 mx-2 mb-4">
                <div className="h-px transition-all duration-500" style={{
                  background: isDone
                    ? 'linear-gradient(90deg, #6366f1, #818cf8)'
                    : 'var(--border)',
                }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
