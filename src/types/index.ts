export interface Payer {
  id: string;
  name: string;
  color: string;
}

export interface LineItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  assignedTo: string[]; // payer ids
}

export interface BillData {
  id: string;
  title: string;
  date: string;
  payers: Payer[];
  items: LineItem[];
  taxRate: number;
  tipAmount: number;
  currency: string;
}

export interface PayerSummary {
  payer: Payer;
  items: { item: LineItem; share: number; amount: number }[];
  subtotal: number;
  taxShare: number;
  tipShare: number;
  total: number;
}

export type Step = 'payers' | 'scan' | 'items' | 'result';
export type Theme = 'light' | 'dark' | 'auto';
