/**
 * Layout-aware PDF text extraction for Node/serverless (Vercel + Inngest).
 * Uses unpdf's serverless PDF.js bundle — raw pdfjs-dist throws DOMMatrix is not defined.
 */

import { getDocumentProxy } from 'unpdf';

interface TextItem {
  str: string;
  x: number;
  y: number;
}

function groupIntoLines(items: TextItem[], yTolerance = 4): string[] {
  if (items.length === 0) return [];

  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: TextItem[][] = [];

  for (const item of sorted) {
    const line = lines.find(
      (group) => Math.abs(group[0].y - item.y) <= yTolerance,
    );
    if (line) line.push(item);
    else lines.push([item]);
  }

  return lines
    .map((line) => {
      line.sort((a, b) => a.x - b.x);
      return line
        .map((i) => i.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    })
    .filter(Boolean);
}

async function extractPageText(page: {
  getTextContent: () => Promise<{
    items: Array<{ str?: string; transform?: number[]; type?: string }>;
  }>;
}): Promise<string> {
  const content = await page.getTextContent();
  const items: TextItem[] = [];

  for (const raw of content.items) {
    if (raw.type && raw.type !== 'text') continue;
    const str = raw.str?.trim();
    const t = raw.transform;
    if (!str || !t || t.length < 6) continue;
    items.push({ str, x: t[4], y: t[5] });
  }

  return groupIntoLines(items).join('\n');
}

async function loadPdf(buffer: ArrayBuffer) {
  return getDocumentProxy(new Uint8Array(buffer));
}

/** Extract one string per PDF page with reading-order layout. */
export async function extractPdfPages(buffer: ArrayBuffer): Promise<string[]> {
  const pdf = await loadPdf(buffer);
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const text = await extractPageText(page);
    if (text) pages.push(text);
  }
  return pages;
}

/** Page count without extracting full text (for batched Inngest steps). */
export async function getPdfPageCount(buffer: ArrayBuffer): Promise<number> {
  const pdf = await loadPdf(buffer);
  return pdf.numPages;
}

/** Extract a 1-based inclusive page range — keeps each serverless step under 10s. */
export async function extractPdfPageRange(
  buffer: ArrayBuffer,
  startPage: number,
  endPage: number,
): Promise<string[]> {
  const pdf = await loadPdf(buffer);
  const from = Math.max(1, startPage);
  const to = Math.min(pdf.numPages, endPage);
  const pages: string[] = [];
  for (let i = from; i <= to; i++) {
    const page = await pdf.getPage(i);
    const text = await extractPageText(page);
    if (text) pages.push(text);
  }
  return pages;
}
