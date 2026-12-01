import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import type { BillData, PayerSummary } from '../types';
import { formatCurrency, getBillTotals } from './calculations';
import { APP_NAME, APP_SLUG } from '../config';

export async function exportToPDF(bill: BillData, summaries: PayerSummary[]): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { subtotal, taxAmount, total, serviceCharge } = getBillTotals(bill);
  const currency = bill.currency;

  doc.setFillColor(99, 102, 241);
  doc.rect(0, 0, 210, 35, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text(APP_NAME, 15, 16);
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
    item.quantity > 1 ? `x${item.quantity}` : '-',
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

  const totalsData: string[][] = [
    ['Subtotal', formatCurrency(subtotal, currency)],
    ...(taxAmount > 0 ? [[bill.taxMode === 'rate' ? `Tax (${bill.taxRate}%)` : 'Tax', formatCurrency(taxAmount, currency)]] : []),
    ...(bill.tipAmount > 0 ? [['Tip', formatCurrency(bill.tipAmount, currency)]] : []),
    ...(serviceCharge > 0 ? [['Service charge', formatCurrency(serviceCharge, currency)]] : []),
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

    const personRows: string[][] = summary.items.map(pi => [
      pi.item.name,
      pi.item.assignedTo.length > 1 ? `/${pi.item.assignedTo.length}` : '-',
      formatCurrency(pi.amount, currency),
    ]);
    if (summary.taxShare > 0) personRows.push(['Tax share', '', formatCurrency(summary.taxShare, currency)]);
    if (summary.tipShare > 0) personRows.push(['Tip share', '', formatCurrency(summary.tipShare, currency)]);
    if (summary.serviceChargeShare > 0) personRows.push(['Service charge share', '', formatCurrency(summary.serviceChargeShare, currency)]);

    autoTable(doc, {
      startY: y,
      body: personRows,
      theme: 'plain',
      bodyStyles: { fontSize: 8, textColor: [60, 60, 60] },
      columnStyles: {
        0: { cellWidth: 110 },
        1: { cellWidth: 20, halign: 'center', textColor: [140, 140, 140] },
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
    doc.text(`${APP_NAME} — Generated ${new Date().toLocaleString()}`, 15, 290);
    doc.text(`Page ${i} of ${pageCount}`, 195, 290, { align: 'right' });
  }

  doc.save(`${APP_SLUG}-${bill.date}.pdf`);
}

export async function exportToImage(elementId: string): Promise<void> {
  const element = document.getElementById(elementId);
  if (!element) return;

  const rootStyles = getComputedStyle(document.documentElement);
  const themeBackground = rootStyles.getPropertyValue('--bg').trim() || rootStyles.backgroundColor || '#ffffff';

  const interactive = element.querySelectorAll<HTMLElement>('.result-interactive');
  const exportOnly  = element.querySelectorAll<HTMLElement>('.result-export-only');
  interactive.forEach(el => { el.style.display = 'none'; });
  exportOnly.forEach(el => { el.style.display = 'block'; });

  await raf2();
  await document.fonts?.ready;

  const clone = element.cloneNode(true) as HTMLElement;
  // clone.style.cssText = '';
  clone.style.width = '100%';
  clone.style.boxSizing = 'border-box';
  clone.style.overflow  = 'visible';
  clone.style.maxHeight = 'none';
  clone.style.height    = 'auto';

  clone.querySelectorAll<HTMLElement>('.result-interactive').forEach(el => { el.style.display = 'none'; });
  clone.querySelectorAll<HTMLElement>('.result-export-only').forEach(el => { el.style.display = 'block'; });

  clone.querySelectorAll<HTMLElement>('*').forEach(el => {
    el.style.animation = 'none';
    el.style.transition = 'none';
  });

  clone.querySelectorAll<HTMLElement>('.overflow-hidden').forEach(el => {
    el.style.overflow = 'visible';
  });
  clone.querySelectorAll<HTMLElement>('.card').forEach(el => {
    el.style.width = '100%';
    el.style.boxSizing = 'border-box';
  });

  const EXPORT_WIDTH = 480;
  const wrapper = document.createElement('div');
  wrapper.style.cssText = [
    'position:fixed',
    'top:0',
    'left:-99999px',
    `width:${EXPORT_WIDTH}px`,
    `background:${themeBackground}`,
    'padding:8px',
    'box-sizing:border-box',
    'overflow:visible',
    'z-index:-1',
    'pointer-events:none',
  ].join(';');

  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  await raf2();
  await document.fonts?.ready;

  const totalH = wrapper.scrollHeight;

  try {
    const canvas = await html2canvas(wrapper, {
      backgroundColor: themeBackground,
      scale: 2,
      useCORS: true,
      logging: false,
      width:        EXPORT_WIDTH,
      height:       totalH,
      windowWidth:  EXPORT_WIDTH,
      windowHeight: totalH,
      x: 0,
      y: 0,
      scrollX: 0,
      scrollY: 0,
    });

    const link = document.createElement('a');
    link.download = `${APP_SLUG}-${new Date().toISOString().split('T')[0]}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } finally {
    document.body.removeChild(wrapper);
    interactive.forEach(el => { el.style.display = ''; });
    exportOnly.forEach(el => { el.style.display = 'none'; });
  }
}

function raf2(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}
