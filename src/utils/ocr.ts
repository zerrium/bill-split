import Tesseract, { PSM } from 'tesseract.js';
import type { LineItem } from '../types';
import { v4 as uuidv4 } from 'uuid';

export async function runOCR(
  imageSource: File | string,
  onProgress: (progress: number, status: string) => void
): Promise<string> {
  // Keep the OCR engine, WASM cores, and language data inside the PWA.
  const worker = await Tesseract.createWorker('eng+ind', 1, {
    workerPath: '/tesseract/worker.min.js',
    corePath: '/tesseract',
    langPath: '/tessdata',
    cacheMethod: 'write',
    logger: (m) => {
      if (m.status === 'recognizing text') {
        onProgress(Math.round(m.progress * 100), 'Reading text from receipt…');
      } else if (m.status === 'loading tesseract core') {
        onProgress(5, 'Loading OCR engine…');
      } else if (m.status === 'initializing tesseract') {
        onProgress(10, 'Initializing OCR…');
      } else if (m.status === 'loading language traineddata') {
        onProgress(20, 'Loading language data…');
      } else if (m.status === 'initializing api') {
        onProgress(30, 'Preparing engine…');
      }
    },
  });

  try {
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      preserve_interword_spaces: '1',
    });
    const result = await worker.recognize(imageSource);
    return result.data.text;
  } finally {
    await worker.terminate();
  }
}

interface ParsedItem {
  name: string;
  price: number;
  quantity: number;
}

export function parseReceiptText(text: string): ParsedItem[] {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const items: ParsedItem[] = [];

  // Receipts commonly use decimal prices (2.50) or whole-number prices with
  // thousands separators (12.000 / 15,000), especially for IDR. Match the
  // final numeric token so item names may contain numbers too.
  const pricePattern = /(?:\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,]\d{1,2})?\s*$/;
  // Words to exclude (headers, totals, etc.)
  const skipKeywords = /^(total|subtotal|sub.total|tax|vat|gst|tip|gratuity|cash|change|card|visa|mastercard|amex|receipt|invoice|order|table|server|thank|welcome|phone|address|date|time|bill|check|payment|balance|amount|due|paid|discount|promo|coupon|loyalty|points|earn|redeem)/i;

  for (const line of lines) {
    if (skipKeywords.test(line)) continue;
    if (line.length < 3) continue;

    const priceMatch = line.match(pricePattern);
    if (!priceMatch) continue;

    const price = parseReceiptPrice(priceMatch[0]);
    if (isNaN(price) || price <= 0 || price > 100_000_000) continue;

    // Extract name: everything before the price
    let name = line.slice(0, priceMatch.index).trim();
    // Remove leading quantity like "2x " or "2 "
    let quantity = 1;
    const qtyMatch = name.match(/^(\d+)\s*[xX*]\s*/);
    if (qtyMatch) {
      quantity = parseInt(qtyMatch[1], 10);
      name = name.slice(qtyMatch[0].length).trim();
    }

    // Clean up name
    name = name.replace(/[^\w\s&',.-]/g, ' ').replace(/\s+/g, ' ').trim();
    if (name.length < 2) continue;

    // Capitalize properly
    name = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();

    items.push({ name, price, quantity });
  }

  return items;
}

function parseReceiptPrice(raw: string): number {
  const value = raw.trim().replace(/\s/g, '');
  const lastComma = value.lastIndexOf(',');
  const lastDot = value.lastIndexOf('.');
  const separator = Math.max(lastComma, lastDot);

  if (separator < 0) return Number(value);

  const fractionDigits = value.length - separator - 1;
  // Three digits after a separator is normally a thousands group: 12.000.
  if (fractionDigits === 3) return Number(value.replace(/[.,]/g, ''));

  // One or two digits after a separator is a decimal price: 2.50 / 2,50.
  if (fractionDigits <= 2) {
    const integerPart = value.slice(0, separator).replace(/[.,]/g, '');
    const fractionPart = value.slice(separator + 1);
    return Number(`${integerPart}.${fractionPart}`);
  }

  return Number(value.replace(/[.,]/g, ''));
}

export function convertToLineItems(parsed: ParsedItem[]): LineItem[] {
  return parsed.map(p => ({
    id: uuidv4(),
    name: p.name,
    price: p.price,
    quantity: p.quantity,
    assignedTo: [],
  }));
}

// Pre-process image for better OCR: enhance contrast, etc.
export async function preprocessImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      // Scale up for better OCR if small
      const scale = Math.max(1, Math.min(3, 2000 / Math.max(img.width, img.height)));
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;

      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Apply grayscale + contrast enhancement
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      for (let i = 0; i < data.length; i += 4) {
        // Grayscale
        const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        // Increase contrast
        const enhanced = Math.min(255, Math.max(0, (gray - 128) * 1.5 + 128));
        // Threshold for cleaner text
        const final = enhanced > 140 ? 255 : enhanced < 90 ? 0 : enhanced;
        data[i] = final;
        data[i + 1] = final;
        data[i + 2] = final;
      }

      ctx.putImageData(imageData, 0, 0);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = url;
  });
}
