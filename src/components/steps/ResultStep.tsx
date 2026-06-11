import { useState } from 'react';
import { ArrowLeft, Download, Image, ChevronDown, ChevronUp, Receipt, RefreshCw } from 'lucide-react';
import { useApp } from '../../store/context';
import { APP_NAME } from '../../config';
import { calculateSplit, formatCurrency, getBillTotals } from '../../utils/calculations';
import { exportToPDF, exportToImage } from '../../utils/export';
import type { PayerSummary } from '../../types';
import { clearState } from '../../utils/storage';
import ConfirmDialog from '../ConfirmDialog';

export default function ResultStep() {
  const { bill, setBill, setStep, makeFreshBill } = useApp();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [showNewBillConfirm, setShowNewBillConfirm] = useState(false);

  const summaries = calculateSplit(bill);
  const { subtotal, taxAmount, total } = getBillTotals(bill);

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
              {bill.taxRate > 0 && <span>Tax {bill.taxRate}%</span>}
              {bill.tipAmount > 0 && <span>Tip {formatCurrency(bill.tipAmount, bill.currency)}</span>}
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
              {bill.taxRate > 0 && (
                <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span>Tax ({bill.taxRate}%)</span>
                  <span className="font-mono">{formatCurrency(taxAmount, bill.currency)}</span>
                </div>
              )}
              {bill.tipAmount > 0 && (
                <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span>Tip</span>
                  <span className="font-mono">{formatCurrency(bill.tipAmount, bill.currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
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

function PersonCard({
  summary, currency, isExpanded, onToggle, exportMode = false,
}: {
  summary: PayerSummary;
  currency: string;
  isExpanded: boolean;
  onToggle: () => void;
  exportMode?: boolean;
}) {
  const { payer, items, subtotal, taxShare, tipShare, total } = summary;

  return (
    <div className={`card ${exportMode ? 'overflow-visible' : 'overflow-hidden transition-all'}`}>
      <button onClick={onToggle} className="w-full flex items-center gap-3 text-left">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
          style={{ backgroundColor: payer.color }}
        >
          {payer.name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-sm" style={{ color: 'var(--text)' }}>{payer.name}</div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {items.length} item{items.length !== 1 ? 's' : ''}
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className="font-bold font-mono text-lg" style={{ color: payer.color }}>
            {formatCurrency(total, currency)}
          </div>
        </div>
        <div style={{ color: 'var(--text-muted)' }}>
          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </button>

      {isExpanded && (
        <div className={`mt-3 pt-3 border-t space-y-1.5 ${exportMode ? '' : 'animate-fade-in'}`} style={{ borderColor: 'var(--border)' }}>
          {items.map(({ item, amount, share }) => (
            <div key={item.id} className="flex items-center justify-between text-xs py-1">
              <div className="flex-1 min-w-0 flex items-center gap-2">
                <span style={{ color: 'var(--text)' }} className={exportMode ? 'whitespace-normal break-words leading-relaxed' : 'truncate'}>{item.name}</span>
                {share < 1 && (
                  <span className="flex-shrink-0 px-1.5 py-0.5 rounded text-[10px]"
                    style={{ backgroundColor: 'var(--surface-2)', color: 'var(--text-muted)' }}>
                    ÷{item.assignedTo.length}
                  </span>
                )}
              </div>
              <span className="font-mono ml-3 flex-shrink-0" style={{ color: 'var(--text)' }}>
                {formatCurrency(amount, currency)}
              </span>
            </div>
          ))}

          <div className="pt-1.5 border-t space-y-1" style={{ borderColor: 'var(--border)' }}>
            <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
              <span>Items subtotal</span>
              <span className="font-mono">{formatCurrency(subtotal, currency)}</span>
            </div>
            {taxShare > 0 && (
              <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                <span>Tax share</span>
                <span className="font-mono">{formatCurrency(taxShare, currency)}</span>
              </div>
            )}
            {tipShare > 0 && (
              <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                <span>Tip share</span>
                <span className="font-mono">{formatCurrency(tipShare, currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold pt-1.5 border-t" style={{ borderColor: 'var(--border)' }}>
              <span style={{ color: 'var(--text)' }}>Total owed</span>
              <span className="font-mono" style={{ color: payer.color }}>
                {formatCurrency(total, currency)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
