import { useState, KeyboardEvent } from 'react';
import { Plus, Trash2, UserPlus, ArrowRight, DollarSign } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { useApp } from '../../store/context';
import { getPayerColor } from '../../utils/colors';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'IDR', 'SGD', 'AUD', 'JPY', 'CAD', 'MYR', 'THB'];

export default function PayersStep() {
  const { bill, setBill, setStep } = useApp();
  const [newName, setNewName] = useState('');

  const addPayer = () => {
    const name = newName.trim();
    if (!name || bill.payers.find(p => p.name.toLowerCase() === name.toLowerCase())) return;
    setBill({
      ...bill,
      payers: [
        ...bill.payers,
        { id: uuidv4(), name, color: getPayerColor(bill.payers.length) },
      ],
    });
    setNewName('');
  };

  const removePayer = (id: string) => {
    setBill({ ...bill, payers: bill.payers.filter(p => p.id !== id) });
  };

  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') addPayer();
  };

  const canProceed = bill.payers.length >= 2;

  return (
    <div className="animate-slide-up space-y-6">
      <div>
        <h2 className="section-title">Who's splitting this bill?</h2>
        <p className="section-desc">Add everyone who will share the receipt. You need at least 2 people.</p>
      </div>

      {/* Bill settings */}
      <div className="card space-y-4">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Bill Details</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Bill name</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. Dinner at Noma"
              value={bill.title}
              onChange={e => setBill({ ...bill, title: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Currency</label>
            <select
              className="input-field"
              value={bill.currency}
              onChange={e => setBill({ ...bill, currency: e.target.value })}
            >
              {CURRENCIES.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Payers list */}
      <div className="card space-y-3">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
          Participants <span className="text-[var(--text-muted)] font-normal">({bill.payers.length})</span>
        </h3>

        {bill.payers.length === 0 && (
          <div className="text-center py-8">
            <div className="w-12 h-12 rounded-2xl bg-[var(--surface-2)] flex items-center justify-center mx-auto mb-3">
              <UserPlus size={20} style={{ color: 'var(--text-muted)' }} />
            </div>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No participants yet.<br />Add names below.</p>
          </div>
        )}

        <div className="space-y-2">
          {bill.payers.map((payer, idx) => (
            <div
              key={payer.id}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl animate-fade-in"
              style={{ backgroundColor: 'var(--surface-2)' }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                style={{ backgroundColor: payer.color }}
              >
                {payer.name.charAt(0).toUpperCase()}
              </div>
              <span className="flex-1 text-sm font-medium" style={{ color: 'var(--text)' }}>{payer.name}</span>
              <button
                onClick={() => removePayer(payer.id)}
                className="p-1.5 rounded-lg transition-colors hover:bg-red-500/10 text-[var(--text-muted)] hover:text-red-400"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        {/* Add payer input */}
        <div className="flex gap-2 pt-1">
          <input
            type="text"
            className="input-field"
            placeholder="Add a name…"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={handleKey}
            maxLength={30}
          />
          <button
            onClick={addPayer}
            disabled={!newName.trim()}
            className="flex-shrink-0 w-12 h-[46px] rounded-xl bg-indigo-500 text-white flex items-center justify-center 
                       transition-all hover:bg-indigo-600 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus size={18} />
          </button>
        </div>
      </div>

      {/* Quick add suggestions */}
      {bill.payers.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {['Alice', 'Bob', 'Charlie', 'Dave'].map(name => (
            <button
              key={name}
              onClick={() => setBill({
                ...bill,
                payers: [...bill.payers, { id: uuidv4(), name, color: getPayerColor(bill.payers.length) }]
              })}
              className="px-3 py-1.5 text-xs rounded-full border transition-colors hover:border-indigo-400 hover:text-indigo-400"
              style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
            >
              + {name}
            </button>
          ))}
        </div>
      )}

      <button
        onClick={() => setStep('scan')}
        disabled={!canProceed}
        className="btn-primary w-full flex items-center justify-center gap-2"
      >
        Continue to Scan Receipt
        <ArrowRight size={16} />
      </button>

      {!canProceed && (
        <p className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
          Add at least 2 participants to continue
        </p>
      )}
    </div>
  );
}
