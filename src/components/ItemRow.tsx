import type { LineItem } from "../types";
import { Check, Trash2, Users } from "lucide-react";
import {useState} from "react";

interface ItemRowProps {
    item: LineItem;
    payers: { id: string; name: string; color: string }[];
    onChange: (u: Partial<LineItem>) => void;
    onRemove: () => void;
    onAssignAll: () => void;
    onToggle: (id: string) => void;
}

export function ItemRow({ item, payers, onChange, onRemove, onAssignAll, onToggle, }: ItemRowProps) {
    const hasAssignment = item.assignedTo.length > 0;
    const [qty, setQty] = useState(item?.quantity || '1');
    const [price, setPrice] = useState(item?.price || '');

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
                            inputMode="numeric"
                            pattern="^[0-9]*$"
                            className="input-field w-20 text-center text-sm font-mono"
                            value={qty}
                            min={1} max={999}
                            onChange={e => {
                                const regex = /^[0-9]*$/
                                const v = e.target.value
                                if (v === '' || regex.test(v)) {
                                    setQty(v)
                                }
                            }}
                            onBlur={() => {
                                const v = parseInt(qty as string)
                                if (!v || v < 1) {
                                    onChange({ quantity: 1 });
                                    setQty(1)
                                } else {
                                    onChange({ quantity: Math.max(1, v || 1) })
                                    setQty(Math.max(1, v || 1))
                                }
                            }}
                            title="Quantity"
                        />
                    </div>

                    <div className="flex flex-col">
                        <label className="label text-[10px] mb-1">Price</label>
                        <input
                            inputMode="decimal"
                            pattern="^\d*(?:[.,]\d{0,2})?$"
                            className="input-field w-32 text-right text-sm font-mono"
                            placeholder="0.00"
                            value={price}
                            min={0} step={0.01}
                            onChange={e => {
                                const regex = /^\d*(?:[.,]\d{0,2})?$/
                                const v = e.target.value?.replaceAll(',', '.')
                                if (v === '' || regex.test(v)) {
                                    setPrice(v)
                                }
                            }}
                            onBlur={() => {
                                const v = parseFloat((price || '0') as string)
                                onChange({ price: Math.max(0, v || 0) })
                                setPrice(Math.max(0, v || 0))
                            }}
                            title="Price"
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