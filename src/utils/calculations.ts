import type { BillData, PayerSummary } from '../types';

export function calculateSplit(bill: BillData): PayerSummary[] {
  const subtotal = bill.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const taxAmount = subtotal * (bill.taxRate / 100);
  // const totalWithTax = subtotal + taxAmount + bill.tipAmount;

  return bill.payers.map(payer => {
    const payerItems = bill.items
      .filter(item => item.assignedTo.includes(payer.id))
      .map(item => {
        const share = 1 / item.assignedTo.length;
        const amount = item.price * item.quantity * share;
        return { item, share, amount };
      });

    const payerSubtotal = payerItems.reduce((sum, pi) => sum + pi.amount, 0);
    const payerRatio = subtotal > 0 ? payerSubtotal / subtotal : 0;
    const payerTax = taxAmount * payerRatio;
    const payerTip = bill.tipAmount * payerRatio;

    return {
      payer,
      items: payerItems,
      subtotal: payerSubtotal,
      taxShare: payerTax,
      tipShare: payerTip,
      total: payerSubtotal + payerTax + payerTip,
    };
  });
}

export function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function getBillTotals(bill: BillData) {
  const subtotal = bill.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const taxAmount = subtotal * (bill.taxRate / 100);
  const total = subtotal + taxAmount + bill.tipAmount;
  return { subtotal, taxAmount, total };
}
