import { useState } from 'react';
import { Plus, ArrowRight, ArrowLeft, DollarSign, Percent, AlertCircle } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { useApp } from '../../store/context';
import type { LineItem } from '../../types';
import ConfirmDialog from '../ConfirmDialog';
import { ItemRow } from "../ItemRow.tsx";

export default function ItemsStep() {
  const { bill, setBill, setStep } = useApp();
  const [showTaxTip, setShowTaxTip] = useState(bill.taxRate > 0 || (bill.taxAmount ?? 0) > 0 || bill.tipAmount > 0 || (bill.serviceCharge ?? 0) > 0);
  // Track which item id is pending deletion; null = no dialog open
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [taxMode, setTaxMode] = useState<'rate' | 'amount'>(bill.taxMode ?? 'rate');
  const [tax, setTax] = useState(bill.taxMode === 'amount' ? (bill.taxAmount ?? bill.taxRate) || '' : bill.taxRate || '');
  const [tip, setTip] = useState(bill?.tipAmount || '');
  const [serviceCharge, setServiceCharge] = useState(bill?.serviceCharge || '');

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
  const taxAmount = taxMode === 'amount' ? (bill.taxAmount ?? bill.taxRate) : subtotal * bill.taxRate / 100;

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

        {/* Tax, Service Charge & Tip */}
        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Tax, Service Charge & Tip</h3>
            <button
              onClick={() => setShowTaxTip(!showTaxTip)}
              className="text-xs text-indigo-400 hover:text-indigo-300"
            >
              {showTaxTip ? 'Hide' : 'Add tax, service charge or tip'}
            </button>
          </div>

          {showTaxTip && (
            <div className="grid grid-cols-2 gap-3 animate-fade-in">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="label flex items-center gap-1 mb-0">{taxMode === 'rate' ? <Percent size={10} /> : <DollarSign size={10} />} {taxMode === 'rate' ? 'Tax Rate' : 'Tax Amount'}</label>
                  <button type="button" onClick={() => {
                    const nextMode = taxMode === 'rate' ? 'amount' : 'rate';
                    setTaxMode(nextMode);
                    setTax(nextMode === 'amount' ? (bill.taxAmount ?? taxAmount) : bill.taxRate);
                    setBill({ ...bill, taxMode: nextMode, taxAmount: nextMode === 'amount' ? taxAmount : bill.taxAmount });
                  }} className="text-[10px] text-indigo-400 hover:text-indigo-300">
                    Use {taxMode === 'rate' ? 'amount' : 'rate'}
                  </button>
                </div>
                <div className="relative">
                  <input
                    inputMode="decimal"
                    pattern="^\d*(?:[.,]\d{0,2})?$"
                    className="input-field pr-8"
                    placeholder="0"
                    value={tax}
                    min={0} max={taxMode === 'rate' ? 50 : undefined} step={taxMode === 'rate' ? 0.5 : 0.01}
                    onChange={e => {
                      const regex = /^\d*(?:[.,]\d{0,2})?$/
                      const v = e.target.value?.replaceAll(',', '.')
                      if (v === '' || regex.test(v)) {
                        setTax(v)
                      }
                    }}
                    onBlur={() => {
                      const v = parseFloat((tax || '0') as string)
                      setBill({ ...bill, taxRate: taxMode === 'rate' ? v : bill.taxRate, taxAmount: taxMode === 'amount' ? v : bill.taxAmount, taxMode })
                      setTax(v)
                    }}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: 'var(--text-muted)' }}>{taxMode === 'rate' ? '%' : bill.currency}</span>
                </div>
              </div>
              <div>
                <label className="label flex items-center gap-1"><DollarSign size={10} /> Tip Amount</label>
                <div className="relative">
                  <input
                    inputMode="decimal"
                    pattern="^\d*(?:[.,]\d{0,2})?$"
                    className="input-field pr-8"
                    placeholder="0.00"
                    value={tip}
                    min={0} step={0.01}
                    onChange={e => {
                      const regex = /^\d*(?:[.,]\d{0,2})?$/
                      const v = e.target.value?.replaceAll(',', '.')
                      if (v === '' || regex.test(v)) {
                        setTip(v)
                      }
                    }}
                    onBlur={() => {
                      const v = parseFloat((tip || '0') as string)
                      setBill({ ...bill, tipAmount: v })
                      setTip(v)
                    }}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: 'var(--text-muted)' }}>{bill.currency}</span>
                </div>
              </div>
              <div className="col-span-2">
                <label className="label flex items-center gap-1"><DollarSign size={10} /> Service charge</label>
                <div className="relative">
                  <input inputMode="decimal" className="input-field pr-12" placeholder="0.00" value={serviceCharge} min={0} step={0.01}
                    onChange={e => { const v = e.target.value.replaceAll(',', '.'); if (v === '' || /^\d*(?:[.,]\d{0,2})?$/.test(v)) setServiceCharge(v); }}
                    onBlur={() => { const v = parseFloat((serviceCharge || '0') as string); setBill({ ...bill, serviceCharge: v }); setServiceCharge(v); }}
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
            {taxAmount > 0 && (
              <div className="flex justify-between text-sm mt-1">
                <span style={{ color: 'var(--text-muted)' }}>{taxMode === 'rate' ? `Tax (${bill.taxRate}%)` : 'Tax'}</span>
                <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
                  {new Intl.NumberFormat('en-US', { style: 'currency', currency: bill.currency }).format(taxAmount)}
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
            {bill.serviceCharge > 0 && (
              <div className="flex justify-between text-sm mt-1 col-span-2">
                <span style={{ color: 'var(--text-muted)' }}>Service charge</span>
                <span className="font-mono" style={{ color: 'var(--text-muted)' }}>{new Intl.NumberFormat('en-US', { style: 'currency', currency: bill.currency }).format(bill.serviceCharge)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold mt-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <span style={{ color: 'var(--text)' }}>Total</span>
              <span className="font-mono text-indigo-400">
                {new Intl.NumberFormat('en-US', { style: 'currency', currency: bill.currency }).format(
                  subtotal + taxAmount + bill.tipAmount + (bill.serviceCharge || 0)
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
