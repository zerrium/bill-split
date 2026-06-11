import { useState } from 'react';
import { Plus, Trash2, ArrowRight, ArrowLeft, Check, Users, DollarSign, Percent, AlertCircle } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { useApp } from '../../store/context';
import type { LineItem } from '../../types';
import ConfirmDialog from '../ConfirmDialog';

export default function ItemsStep() {
  const { bill, setBill, setStep } = useApp();
  const [showTaxTip, setShowTaxTip] = useState(bill.taxRate > 0 || bill.tipAmount > 0);
  // Track which item id is pending deletion; null = no dialog open
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const updateItem = (id: string, updates: Partial<LineItem>) => {
    setBill({ ...bill, items: bill.items.map(i => i.id === id ? { ...i, ...updates } : i) });
  };

  const confirmDelete = (id: string) => setPendingDeleteId(id);

  const executeDelete = () => {
    if (!pendingDeleteId) return;
    setBill({ ...bill, items: bill.items.filter(i => i.id !== pendingDeleteId) });
    setPendingDeleteId(null);
  };

  const addItem = () => {
    const newItem: LineItem = { id: uuidv4(), name: '', price: 0, quantity: 1, assignedTo: [] };
    setBill({ ...bill, items: [...bill.items, newItem] });
  };

  const toggleAssignment = (itemId: string, payerId: string) => {
    const item = bill.items.find(i => i.id === itemId);
    if (!item) return;
    const assignedTo = item.assignedTo.includes(payerId)
      ? item.assignedTo.filter(id => id !== payerId)
      : [...item.assignedTo, payerId];
    updateItem(itemId, { assignedTo });
  };

  const assignAll = (itemId: string) => {
    updateItem(itemId, { assignedTo: bill.payers.map(p => p.id) });
  };

  const pendingItem = bill.items.find(i => i.id === pendingDeleteId);
  const unassignedItems = bill.items.filter(i => i.assignedTo.length === 0);
  const canProceed = bill.items.length > 0 && unassignedItems.length === 0;
  const subtotal = bill.items.reduce((s, i) => s + i.price * i.quantity, 0);

  return (
    <>
      {pendingDeleteId && (
        <ConfirmDialog
          title="Remove this item?"
          message={
            pendingItem?.name
              ? `"${pendingItem.name}" will be removed from the bill.`
              : 'This item will be removed from the bill.'
          }
          confirmLabel="Remove"
          cancelLabel="Keep"
          danger
          onConfirm={executeDelete}
          onCancel={() => setPendingDeleteId(null)}
        />
      )}

      <div className="animate-slide-up space-y-5">
        <div>
          <h2 className="section-title">Review & assign items</h2>
          <p className="section-desc">Verify the items from the receipt and assign who ordered each one.</p>
        </div>

        <div className="space-y-3">
          {bill.items.map(item => (
            <ItemRow
              key={item.id}
              item={item}
              payers={bill.payers}
              onChange={updates => updateItem(item.id, updates)}
              onRemove={() => confirmDelete(item.id)}
              onAssignAll={() => assignAll(item.id)}
              onToggle={payerId => toggleAssignment(item.id, payerId)}
            />
          ))}

          <button
            onClick={addItem}
            className="w-full py-3 rounded-xl border border-dashed flex items-center justify-center gap-2 text-sm transition-colors hover:border-indigo-400 hover:text-indigo-400"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
          >
            <Plus size={15} />
            Add item
          </button>
        </div>

        {/* Tax & Tip */}
        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Tax & Tip</h3>
            <button
              onClick={() => setShowTaxTip(!showTaxTip)}
              className="text-xs text-indigo-400 hover:text-indigo-300"
            >
              {showTaxTip ? 'Hide' : 'Add tax or tip'}
            </button>
          </div>

          {showTaxTip && (
            <div className="grid grid-cols-2 gap-3 animate-fade-in">
              <div>
                <label className="label flex items-center gap-1"><Percent size={10} /> Tax Rate</label>
                <div className="relative">
                  <input
                    type="number"
                    className="input-field pr-8"
                    placeholder="0"
                    value={bill.taxRate || ''}
                    min={0} max={50} step={0.5}
                    onChange={e => setBill({ ...bill, taxRate: parseFloat(e.target.value) || 0 })}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: 'var(--text-muted)' }}>%</span>
                </div>
              </div>
              <div>
                <label className="label flex items-center gap-1"><DollarSign size={10} /> Tip Amount</label>
                <div className="relative">
                  <input
                    type="number"
                    className="input-field pr-8"
                    placeholder="0.00"
                    value={bill.tipAmount || ''}
                    min={0} step={0.01}
                    onChange={e => setBill({ ...bill, tipAmount: parseFloat(e.target.value) || 0 })}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: 'var(--text-muted)' }}>{bill.currency}</span>
                </div>
              </div>
            </div>
          )}

          <div className="pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="flex justify-between text-sm">
              <span style={{ color: 'var(--text-muted)' }}>Subtotal</span>
              <span className="font-mono font-semibold" style={{ color: 'var(--text)' }}>
                {new Intl.NumberFormat('en-US', { style: 'currency', currency: bill.currency }).format(subtotal)}
              </span>
            </div>
            {bill.taxRate > 0 && (
              <div className="flex justify-between text-sm mt-1">
                <span style={{ color: 'var(--text-muted)' }}>Tax ({bill.taxRate}%)</span>
                <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
                  {new Intl.NumberFormat('en-US', { style: 'currency', currency: bill.currency }).format(subtotal * bill.taxRate / 100)}
                </span>
              </div>
            )}
            {bill.tipAmount > 0 && (
              <div className="flex justify-between text-sm mt-1">
                <span style={{ color: 'var(--text-muted)' }}>Tip</span>
                <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
                  {new Intl.NumberFormat('en-US', { style: 'currency', currency: bill.currency }).format(bill.tipAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold mt-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <span style={{ color: 'var(--text)' }}>Total</span>
              <span className="font-mono text-indigo-400">
                {new Intl.NumberFormat('en-US', { style: 'currency', currency: bill.currency }).format(
                  subtotal + subtotal * bill.taxRate / 100 + bill.tipAmount
                )}
              </span>
            </div>
          </div>
        </div>

        {unassignedItems.length > 0 && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 animate-fade-in">
            <AlertCircle size={15} className="text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {unassignedItems.length} item{unassignedItems.length > 1 ? 's are' : ' is'} not assigned to anyone yet.
            </p>
          </div>
        )}

        <div className="flex gap-3">
          <button onClick={() => setStep('scan')} className="btn-secondary flex items-center gap-2 text-sm">
            <ArrowLeft size={14} />
            Back
          </button>
          <button
            onClick={() => setStep('result')}
            disabled={!canProceed}
            className="btn-primary flex-1 flex items-center justify-center gap-2"
          >
            Calculate Split
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </>
  );
}

function ItemRow({
  item, payers, onChange, onRemove, onAssignAll, onToggle,
}: {
  item: LineItem;
  payers: { id: string; name: string; color: string }[];
  onChange: (u: Partial<LineItem>) => void;
  onRemove: () => void;
  onAssignAll: () => void;
  onToggle: (id: string) => void;
}) {
  const hasAssignment = item.assignedTo.length > 0;

  return (
    <div className={`card space-y-3 transition-all ${!hasAssignment ? 'border-amber-500/30' : ''}`}>
      <div className="flex flex-wrap gap-2 items-start">
        <div className="flex-wrap flex-1">
          <label className="label text-[10px] mb-1">Item Name</label>
          <input
            type="text"
            className="input-field text-sm"
            style={{ minWidth: '240px', flex: '1 1 240px' }}
            placeholder="Item name…"
            value={item.name}
            onChange={e => onChange({ name: e.target.value })}
          />
        </div>

        <div className="flex gap-2 items-center flex-shrink-0">
          <div className="flex flex-col">
            <label className="label text-[10px] mb-1">Qty</label>
            <input
              type="number"
              className="input-field w-20 text-center text-sm font-mono"
              value={item.quantity}
              min={1} max={99}
              onChange={e => onChange({ quantity: Math.max(1, parseInt(e.target.value) || 1) })}
              title="Quantity"
            />
          </div>

          <div className="flex flex-col">
            <label className="label text-[10px] mb-1">Price</label>
            <input
              type="number"
              className="input-field w-32 text-right text-sm font-mono"
              placeholder="0.00"
              value={item.price || ''}
              min={0} step={0.01}
              onChange={e => onChange({ price: parseFloat(e.target.value) || 0 })}
            />
          </div>

          <button
            onClick={onRemove}
            className="p-2 rounded-lg hover:bg-red-500/10 text-[var(--text-muted)] hover:text-red-400 transition-colors self-end mb-0.5"
            title="Remove item"
          >
            <Trash2 size={24} />
          </button>
        </div>
      </div>

      {/* Assignment */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Who ordered this?</span>
          <button onClick={onAssignAll} className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1">
            <Users size={10} />
            All
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {payers.map(p => {
            const isSelected = item.assignedTo.includes(p.id);
            return (
              <button
                key={p.id}
                onClick={() => onToggle(p.id)}
                className={`payer-badge transition-all ${isSelected ? 'text-white' : ''}`}
                style={{
                  backgroundColor: isSelected ? p.color : 'var(--surface-2)',
                  color: isSelected ? 'white' : 'var(--text-muted)',
                  border: `1px solid ${isSelected ? p.color : 'var(--border)'}`,
                }}
              >
                {isSelected && <Check size={10} />}
                {p.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
