import type { ReactNode } from 'react';
import { Sun, Moon, Monitor, Receipt } from 'lucide-react';
import { useApp } from '../store/context';
import type { Theme } from '../types';
import { APP_NAME } from '../config';

export default function Layout({ children }: { children: ReactNode }) {
  const { theme, setTheme } = useApp();

  const themes: { value: Theme; icon: ReactNode; label: string }[] = [
    { value: 'light', icon: <Sun size={14} />,     label: 'Light' },
    { value: 'auto',  icon: <Monitor size={14} />, label: 'Auto'  },
    { value: 'dark',  icon: <Moon size={14} />,    label: 'Dark'  },
  ];

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--bg)' }}>
      <header
        className="sticky top-0 z-40 border-b"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
              <Receipt size={16} className="text-white" />
            </div>
            <span className="font-bold text-base tracking-tight" style={{ color: 'var(--text)' }}>
              {APP_NAME}
            </span>
          </div>

          <div
            className="flex items-center gap-0.5 p-0.5 rounded-lg"
            style={{ backgroundColor: 'var(--surface-2)', border: '1px solid var(--border)' }}
          >
            {themes.map(t => (
              <button
                key={t.value}
                onClick={() => setTheme(t.value)}
                title={t.label}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all duration-150 ${
                  theme === t.value
                    ? 'bg-indigo-500 text-white shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {t.icon}
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 pb-16">
        {children}
        <footer className="mt-10 text-center">
          <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
            {APP_NAME} v{import.meta.env.VITE_APP_VERSION}
          </span>
        </footer>
      </main>
    </div>
  );
}
