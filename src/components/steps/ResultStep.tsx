import { useState } from 'react';
import { ArrowLeft, Download, Image, Receipt, RefreshCw } from 'lucide-react';
import { useApp } from '../../store/context';
import { APP_NAME } from '../../config';
import { calculateSplit, formatCurrency, getBillTotals } from '../../utils/calculations';
import { exportToPDF, exportToImage } from '../../utils/export';
import { clearState } from '../../utils/storage';
import ConfirmDialog from '../ConfirmDialog';
import { PersonCard } from "../PersonCard.tsx";

export default function ResultStep() {
  const { bill, setBill, setStep, makeFreshBill } = useApp();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [showNewBillConfirm, setShowNewBillConfirm] = useState(false);

  const summaries = calculateSplit(bill);
  const { subtotal, taxAmount, total, serviceCharge } = getBillTotals(bill);

  const handleExportPDF = async () => {
    setExporting(true);
    try { await exportToPDF(bill, summaries); } finally { setExporting(false); }
  };

  const handleExportImage = async () => {
    setExporting(true);
    try { await exportToImage('result-export'); } finally { setExporting(false); }
  };

  const handleConfirmNewBill = () => {
    clearState();
    setBill(makeFreshBill());
    setStep('payers');
    setShowNewBillConfirm(false);
  };

  return (
    <>
      {showNewBillConfirm && (
        <ConfirmDialog
          title="Start a new bill?"
          message="This will clear all current data including payers, items, and the bill details. This cannot be undone."
          confirmLabel="Yes, clear it"
          cancelLabel="Keep editing"
          danger
          onConfirm={handleConfirmNewBill}
          onCancel={() => setShowNewBillConfirm(false)}
        />
      )}

      <div className="animate-slide-up space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="section-title">Here's the split</h2>
            <p className="section-desc">Breakdown of who owes what.</p>
          </div>
          <button
            onClick={() => setShowNewBillConfirm(true)}
            className="btn-ghost flex items-center gap-1.5 text-xs mt-1"
          >
            <RefreshCw size={12} />
            New bill
          </button>
        </div>

        {/* ── Exportable region ───────────────────────────────────────────── */}
        <div id="result-export" className="space-y-4 p-1">

          {/* Bill header card */}
          <div className="card" style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Receipt size={16} className="text-white/70" />
                  <span className="text-white/70 text-xs font-medium uppercase tracking-wider">{APP_NAME}</span>
                </div>
                <h3 className="text-white font-bold text-lg leading-tight">
                  {bill.title || 'Shared Bill'}
                </h3>
                <p className="text-white/60 text-xs mt-1">{bill.date}</p>
              </div>
              <div className="text-right">
                <div className="text-white/70 text-xs mb-1">Total</div>
                <div className="text-white font-bold text-2xl font-mono">
                  {formatCurrency(total, bill.currency)}
                </div>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-white/20 flex justify-between text-xs text-white/60">
              <span>{bill.items.length} items</span>
              <span>{bill.payers.length} people</span>
              {taxAmount > 0 && <span>Tax {bill.taxMode === 'rate' ? `${bill.taxRate}%` : formatCurrency(taxAmount, bill.currency)}</span>}
              {bill.tipAmount > 0 && <span>Tip {formatCurrency(bill.tipAmount, bill.currency)}</span>}
              {serviceCharge > 0 && <span>Service {formatCurrency(serviceCharge, bill.currency)}</span>}
            </div>
          </div>

          {/* Per-person cards — interactive (collapsible) in normal view */}
          <div className="space-y-3 result-interactive">
            {summaries.map(summary => (
              <PersonCard
                key={summary.payer.id}
                summary={summary}
                currency={bill.currency}
                isExpanded={expanded === summary.payer.id}
                onToggle={() => setExpanded(expanded === summary.payer.id ? null : summary.payer.id)}
              />
            ))}
          </div>

          {/* Per-person cards — always fully expanded, only shown in exported image */}
          <div className="space-y-3 result-export-only" style={{ display: 'none' }}>
            {summaries.map(summary => (
              <PersonCard
                key={`export-${summary.payer.id}`}
                summary={summary}
                currency={bill.currency}
                isExpanded
                exportMode
                onToggle={() => {}}
              />
            ))}
          </div>

          {/* Bill breakdown */}
          <div className="card space-y-2">
            <h4 className="text-sm font-semibold mb-3" style={{ color: 'var(--text)' }}>Bill breakdown</h4>
            {bill.items.map(item => (
              <div key={item.id} className="flex items-center justify-between text-sm py-1.5 border-b last:border-0" style={{ borderColor: 'var(--border)' }}>
                <div className="flex-1 min-w-0">
                  <span style={{ color: 'var(--text)' }}>{item.name}</span>
                  {item.quantity > 1 && <span className="text-xs ml-1.5" style={{ color: 'var(--text-muted)' }}>×{item.quantity}</span>}
                </div>
                <div className="flex items-center gap-3 ml-3">
                  <div className="flex gap-1">
                    {bill.payers.filter(p => item.assignedTo.includes(p.id)).map(p => (
                      <span key={p.id} className="w-4 h-4 rounded-full text-[8px] text-white flex items-center justify-center font-bold" style={{ backgroundColor: p.color }}>
                        {p.name.charAt(0)}
                      </span>
                    ))}
                  </div>
                  <span className="font-mono text-xs font-medium" style={{ color: 'var(--text)' }}>
                    {formatCurrency(item.price * item.quantity, bill.currency)}
                  </span>
                </div>
              </div>
            ))}

            <div className="pt-2 space-y-1">
              <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                <span>Subtotal</span>
                <span className="font-mono">{formatCurrency(subtotal, bill.currency)}</span>
              </div>
              {taxAmount > 0 && (
                <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span>{bill.taxMode === 'rate' ? `Tax (${bill.taxRate}%)` : 'Tax'}</span>
                  <span className="font-mono">{formatCurrency(taxAmount, bill.currency)}</span>
                </div>
              )}
              {bill.tipAmount > 0 && (
                <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span>Tip</span>
                  <span className="font-mono">{formatCurrency(bill.tipAmount, bill.currency)}</span>
                </div>
              )}
              {serviceCharge > 0 && (
                <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span>Service charge</span>
                  <span className="font-mono">{formatCurrency(serviceCharge, bill.currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold pt-2 border-t" style={{ borderColor: 'var(--border)', marginTop: '0.5rem' }}>
                <span style={{ color: 'var(--text)' }}>Total</span>
                <span className="font-mono text-indigo-400">{formatCurrency(total, bill.currency)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Buttons ────────────────────────────────────────────────────── */}
        <div className="space-y-2 no-print">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleExportPDF}
              disabled={exporting}
              className="btn-primary flex items-center justify-center gap-2 text-sm"
            >
              <Download size={15} />
              {exporting ? 'Exporting…' : 'Export PDF'}
            </button>
            <button
              onClick={handleExportImage}
              disabled={exporting}
              className="btn-secondary flex items-center justify-center gap-2 text-sm"
            >
              <Image size={15} />
              {exporting ? 'Saving…' : 'Save as Image'}
            </button>
          </div>
          <button onClick={() => setStep('items')} className="btn-ghost w-full flex items-center justify-center gap-2 text-sm">
            <ArrowLeft size={14} />
            Edit items
          </button>
        </div>
      </div>
    </>
  );
}
