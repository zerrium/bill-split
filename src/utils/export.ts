import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import type { BillData, PayerSummary } from '../types';
import { formatCurrency, getBillTotals } from './calculations';

export async function exportToPDF(bill: BillData, summaries: PayerSummary[]): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { subtotal, taxAmount, total } = getBillTotals(bill);
  const currency = bill.currency;

  doc.setFillColor(99, 102, 241);
  doc.rect(0, 0, 210, 35, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('BillSplit', 15, 16);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(bill.title || 'Receipt Split', 15, 24);
  doc.text(bill.date, 195, 24, { align: 'right' });

  let y = 45;

  doc.setTextColor(30, 30, 30);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Bill Summary', 15, y);
  y += 6;

  const itemRows = bill.items.map(item => [
    item.name,
    item.quantity > 1 ? `×${item.quantity}` : '—',
    formatCurrency(item.price, currency),
    formatCurrency(item.price * item.quantity, currency),
    item.assignedTo.length === 0
      ? 'Unassigned'
      : bill.payers.filter(p => item.assignedTo.includes(p.id)).map(p => p.name).join(', '),
  ]);

  autoTable(doc, {
    startY: y,
    head: [['Item', 'Qty', 'Unit Price', 'Total', 'Assigned To']],
    body: itemRows,
    theme: 'striped',
    headStyles: { fillColor: [99, 102, 241], textColor: 255, fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 8, textColor: [30, 30, 30] },
    columnStyles: {
      0: { cellWidth: 60 }, 1: { cellWidth: 15, halign: 'center' },
      2: { cellWidth: 28, halign: 'right' }, 3: { cellWidth: 28, halign: 'right' },
      4: { cellWidth: 55 },
    },
    margin: { left: 15, right: 15 },
  });

  y = (doc as any).lastAutoTable.finalY + 6;

  const totalsData = [
    ['Subtotal', formatCurrency(subtotal, currency)],
    ...(bill.taxRate > 0 ? [[`Tax (${bill.taxRate}%)`, formatCurrency(taxAmount, currency)]] : []),
    ...(bill.tipAmount > 0 ? [['Tip', formatCurrency(bill.tipAmount, currency)]] : []),
    ['TOTAL', formatCurrency(total, currency)],
  ];

  autoTable(doc, {
    startY: y,
    body: totalsData,
    theme: 'plain',
    bodyStyles: { fontSize: 9 },
    columnStyles: { 0: { cellWidth: 40 }, 1: { cellWidth: 30, halign: 'right' } },
    margin: { left: 130, right: 15 },
    didParseCell: (data) => {
      if (data.row.index === totalsData.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 11;
        data.cell.styles.textColor = [99, 102, 241];
      }
    },
  });

  y = (doc as any).lastAutoTable.finalY + 12;

  if (y > 240) { doc.addPage(); y = 20; }

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 30, 30);
  doc.text('Per Person Breakdown', 15, y);
  y += 6;

  for (const summary of summaries) {
    if (y > 250) { doc.addPage(); y = 20; }

    doc.setFillColor(245, 245, 255);
    doc.roundedRect(15, y, 180, 8, 2, 2, 'F');
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(99, 102, 241);
    doc.text(summary.payer.name, 20, y + 5.5);
    doc.setTextColor(30, 30, 30);
    doc.text(formatCurrency(summary.total, currency), 190, y + 5.5, { align: 'right' });
    y += 10;

    const personRows = summary.items.map(pi => [
      pi.item.name,
      pi.item.assignedTo.length > 1 ? `÷${pi.item.assignedTo.length}` : '—',
      formatCurrency(pi.amount, currency),
    ]);
    if (summary.taxShare > 0) personRows.push(['Tax share', '', formatCurrency(summary.taxShare, currency)]);
    if (summary.tipShare > 0) personRows.push(['Tip share', '', formatCurrency(summary.tipShare, currency)]);

    autoTable(doc, {
      startY: y,
      body: personRows,
      theme: 'plain',
      bodyStyles: { fontSize: 8, textColor: [60, 60, 60] },
      columnStyles: {
        0: { cellWidth: 110 }, 1: { cellWidth: 20, halign: 'center', textColor: [140, 140, 140] },
        2: { cellWidth: 40, halign: 'right' },
      },
      margin: { left: 20, right: 15 },
    });
    y = (doc as any).lastAutoTable.finalY + 6;
  }

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(160, 160, 160);
    doc.text(`BillSplit — Generated ${new Date().toLocaleString()}`, 15, 290);
    doc.text(`Page ${i} of ${pageCount}`, 195, 290, { align: 'right' });
  }

  doc.save(`billsplit-${bill.date}.pdf`);
}

/**
 * Export the result section as a PNG image.
 * Before capturing, temporarily show the "always-expanded" duplicate cards
 * and hide the interactive (collapsible) ones, so all breakdowns appear.
 */
export async function exportToImage(elementId: string): Promise<void> {
  const element = document.getElementById(elementId);
  if (!element) return;

  // Swap visibility: show export-only cards, hide interactive ones
  const interactive = element.querySelectorAll<HTMLElement>('.result-interactive');
  const exportOnly = element.querySelectorAll<HTMLElement>('.result-export-only');

  interactive.forEach(el => { el.style.display = 'none'; });
  exportOnly.forEach(el => { el.style.display = 'block'; });

  try {
    const canvas = await html2canvas(element, {
      backgroundColor: '#ffffff',
      scale: 2,
      useCORS: true,
      logging: false,
    });

    const link = document.createElement('a');
    link.download = `billsplit-${new Date().toISOString().split('T')[0]}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } finally {
    // Always restore UI state
    interactive.forEach(el => { el.style.display = ''; });
    exportOnly.forEach(el => { el.style.display = 'none'; });
  }
}
