import Tesseract from 'tesseract.js';
import type { LineItem } from '../types';
import { v4 as uuidv4 } from 'uuid';

export async function runOCR(
  imageSource: File | string,
  onProgress: (progress: number, status: string) => void
): Promise<string> {
  const result = await Tesseract.recognize(imageSource, 'eng', {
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
  return result.data.text;
}

interface ParsedItem {
  name: string;
  price: number;
  quantity: number;
}

export function parseReceiptText(text: string): ParsedItem[] {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const items: ParsedItem[] = [];

  // Patterns for currency values
  const pricePattern = /(?:(?:\d{1,3}[.,])+\d{3}|\d+)[.,]\d{2}/;
  // Words to exclude (headers, totals, etc.)
  const skipKeywords = /^(total|subtotal|sub.total|tax|vat|gst|tip|gratuity|cash|change|card|visa|mastercard|amex|receipt|invoice|order|table|server|thank|welcome|phone|address|date|time|bill|check|payment|balance|amount|due|paid|discount|promo|coupon|loyalty|points|earn|redeem)/i;

  for (const line of lines) {
    if (skipKeywords.test(line)) continue;
    if (line.length < 3) continue;

    const priceMatch = line.match(pricePattern);
    if (!priceMatch) continue;

    const priceStr = priceMatch[0].replace(/,(\d{2})$/, '.$1').replace(/[^0-9.]/g, '');
    const price = parseFloat(priceStr);
    if (isNaN(price) || price <= 0 || price > 9999) continue;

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
