/**
 * File content extractors for DOCX, PPTX, CSV, JSON and plain text/PDF.
 * Returns an array of text pages/sections, consistent with unpdf's mergePages:false output.
 */

export type ParseResult = string[];

/**
 * Remove null bytes (PostgreSQL cannot store them) and ASCII control characters
 * that would corrupt vector-store metadata or embedding text.
 * Mirrors the sanitization in teachanything's RAG service.
 */
/**
 * Remove null bytes (code 0) and ASCII control characters (codes 1–8, 11–12, 14–31, 127).
 * PostgreSQL text fields cannot store null bytes; control characters corrupt embedding text.
 * Uses char-code comparison to avoid regex control-character lint rules.
 */
function sanitize(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 0) continue;           // null byte — drop entirely
    if ((c >= 1 && c <= 8) || c === 11 || c === 12 || (c >= 14 && c <= 31) || c === 127) {
      out += ' ';                    // other control chars — replace with space
    } else {
      out += text[i];
    }
  }
  return out.trim();
}

/** DOCX via mammoth */
export async function parseDocx(buffer: ArrayBuffer): Promise<ParseResult> {
  const mammoth = await import('mammoth');
  const nodeBuffer = Buffer.from(buffer);
  const { value } = await mammoth.extractRawText({ buffer: nodeBuffer });
  const clean = sanitize(value);
  if (!clean) throw new Error('Word document contains no readable text content');
  return [clean];
}

/**
 * PPTX via JSZip — extracts text per slide with explicit slide-number headers
 * and speaker notes, matching teachanything's slide-boundary format for better RAG.
 */
export async function parsePptx(buffer: ArrayBuffer): Promise<ParseResult> {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(buffer);

  // Helper: pull all <a:t> text runs from a slide/notes XML
  function extractTexts(xml: string): string[] {
    const texts: string[] = [];
    const re = /<a:t[^>]*>([^<]*)<\/a:t>/g;
    let m = re.exec(xml);
    while (m !== null) {
      const t = m[1].trim();
      if (t) texts.push(t);
      m = re.exec(xml);
    }
    return texts;
  }

  // Slide files sorted by number
  const slideEntries = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => {
      const na = Number.parseInt(a.match(/(\d+)/)?.[1] ?? '0');
      const nb = Number.parseInt(b.match(/(\d+)/)?.[1] ?? '0');
      return na - nb;
    });

  // Notes files keyed by slide number
  const notesMap = new Map<number, string>();
  for (const entry of Object.keys(zip.files)) {
    const m = entry.match(/^ppt\/notesSlides\/notesSlide(\d+)\.xml$/);
    if (!m) continue;
    const idx = Number.parseInt(m[1]);
    const xml = await zip.files[entry].async('string');
    const noteText = extractTexts(xml).join(' ').trim();
    if (noteText) notesMap.set(idx, noteText);
  }

  const pages: string[] = [];
  for (let i = 0; i < slideEntries.length; i++) {
    const entry = slideEntries[i];
    const slideNum = i + 1;
    const xml = await zip.files[entry].async('string');
    const slideText = extractTexts(xml).join(' ').trim();
    const notesText = notesMap.get(slideNum) ?? '';

    if (!slideText && !notesText) continue;

    let section = `--- Slide ${slideNum} ---\n${slideText}`;
    if (notesText) section += `\n\n[Speaker Notes]\n${notesText}`;
    pages.push(sanitize(section));
  }

  return pages.length > 0 ? pages : ['(No text found in presentation)'];
}

/** CSV via papaparse — converts each row to a human-readable line */
export async function parseCsv(buffer: ArrayBuffer): Promise<ParseResult> {
  const Papa = (await import('papaparse')).default;
  const text = new TextDecoder().decode(buffer);
  const result = Papa.parse<string[]>(text, { skipEmptyLines: true });
  if (result.errors.length && result.data.length === 0) {
    throw new Error(`CSV parse error: ${result.errors[0].message}`);
  }
  const rows = result.data as string[][];
  if (rows.length === 0) return ['(Empty CSV)'];

  const headers = rows[0];
  const lines = rows.slice(1).map((row) =>
    headers.map((h, i) => `${h}: ${row[i] ?? ''}`).join(' | '),
  );
  return [sanitize(lines.join('\n'))];
}

/** JSON — pretty-prints the structure so it's readable as a document */
export async function parseJson(buffer: ArrayBuffer): Promise<ParseResult> {
  const text = new TextDecoder().decode(buffer);
  try {
    const data = JSON.parse(text);
    return [sanitize(JSON.stringify(data, null, 2))];
  } catch {
    return [sanitize(text)];
  }
}

/** Markdown / plain text */
export function parseText(buffer: ArrayBuffer): ParseResult {
  return [sanitize(new TextDecoder().decode(buffer))];
}

export const SUPPORTED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', // pptx
  'application/msword', // doc (fallback: try mammoth, may not work)
  'text/csv',
  'application/csv',
  'application/json',
  'text/plain',
  'text/markdown',
  'text/x-markdown',
]);

export function isSupportedMimeType(mimeType: string): boolean {
  return (
    mimeType.startsWith('text/') ||
    SUPPORTED_MIME_TYPES.has(mimeType)
  );
}

export async function extractTextFromBuffer(
  buffer: ArrayBuffer,
  mimeType: string,
  fileName: string,
): Promise<ParseResult> {
  if (mimeType === 'application/pdf') {
    const { extractPdfPages } = await import('./pdf-extract');
    try {
      const pages = await extractPdfPages(buffer);
      if (pages.length > 0) return pages;
    } catch (err) {
      console.warn('[PDF] Layout extract failed, falling back to unpdf:', err);
    }
    const { extractText, getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const { text } = await extractText(pdf, { mergePages: false });
    return (Array.isArray(text) ? text : [text]).map(sanitize).filter(Boolean);
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimeType === 'application/msword' ||
    fileName.endsWith('.docx')
  ) {
    return parseDocx(buffer);
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
    fileName.endsWith('.pptx')
  ) {
    return parsePptx(buffer);
  }

  if (mimeType === 'text/csv' || mimeType === 'application/csv' || fileName.endsWith('.csv')) {
    return parseCsv(buffer);
  }

  if (mimeType === 'application/json' || fileName.endsWith('.json')) {
    return parseJson(buffer);
  }

  // Fallback: treat as plain text (covers .md, .txt, etc.)
  return parseText(buffer);
}
