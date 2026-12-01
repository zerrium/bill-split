import type { PayerSummary } from "../types";
import { formatCurrency } from "../utils/calculations.ts";
import { ChevronDown, ChevronUp } from "lucide-react";

interface PersonCardProps {
    summary: PayerSummary;
    currency: string;
    isExpanded: boolean;
    onToggle: () => void;
    exportMode?: boolean;
}

export function PersonCard({ summary, currency, isExpanded, onToggle, exportMode = false, }: PersonCardProps) {
    const { payer, items, subtotal, taxShare, tipShare, serviceChargeShare, total } = summary;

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
                        <div key={item.id} className="text-xs py-1" style={exportMode ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: '0.75rem' } : { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
                        <div className="text-xs" style={{ color: 'var(--text-muted)', ...(exportMode ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center' } : { display: 'flex', justifyContent: 'space-between' }) }}>
                            <span>Items subtotal</span>
                            <span className="font-mono">{formatCurrency(subtotal, currency)}</span>
                        </div>
                        {taxShare > 0 && (
                            <div className="text-xs" style={{ color: 'var(--text-muted)', ...(exportMode ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center' } : { display: 'flex', justifyContent: 'space-between' }) }}>
                                <span>Tax share</span>
                                <span className="font-mono">{formatCurrency(taxShare, currency)}</span>
                            </div>
                        )}
                        {serviceChargeShare > 0 && (
                          <div className="text-xs" style={{ color: 'var(--text-muted)', ...(exportMode ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center' } : { display: 'flex', justifyContent: 'space-between' }) }}>
                            <span>Service charge share</span>
                            <span className="font-mono" style={{ color: 'var(--text-muted)' }}>{formatCurrency(serviceChargeShare, currency)}</span>
                          </div>
                        )}
                        {tipShare > 0 && (
                            <div className="text-xs" style={{ color: 'var(--text-muted)', ...(exportMode ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center' } : { display: 'flex', justifyContent: 'space-between' }) }}>
                                <span>Tip share</span>
                                <span className="font-mono">{formatCurrency(tipShare, currency)}</span>
                            </div>
                        )}
                        <div className="text-sm font-bold pt-1.5 border-t" style={{ borderColor: 'var(--border)', ...(exportMode ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', marginTop: '0.5rem' } : { display: 'flex', justifyContent: 'space-between' }) }}>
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