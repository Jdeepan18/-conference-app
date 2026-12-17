import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface PdfTextItem {
  str: string;
  transform: number[];
}

/** Extracts clean, line-ordered text from a PDF, CSV, or plain text file. */
export async function extractTextFromFile(file: File): Promise<string> {
  const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  if (!isPdf) {
    return file.text();
  }

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const allLines: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const rows = new Map<number, { x: number; str: string }[]>();

    for (const item of content.items) {
      const textItem = item as PdfTextItem;
      if (!textItem.str || !textItem.str.trim()) continue;
      const y = Math.round((textItem.transform?.[5] ?? 0) / 4) * 4;
      const x = textItem.transform?.[4] ?? 0;
      const existing = rows.get(y) ?? [];
      existing.push({ x, str: textItem.str.trim() });
      rows.set(y, existing);
    }

    const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const lineItems = (rows.get(y) ?? []).sort((a, b) => a.x - b.x);
      const lineText = lineItems.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim();
      if (lineText) allLines.push(lineText);
    }
  }

  return allLines.join('\n');
}

const TIME_RANGE_RE =
  /(\b\d{1,2}[:.]\d{2}\s*(?:AM|PM|am|pm)?\s*[-–—to]+\s*\d{1,2}[:.]\d{2}\s*(?:AM|PM|am|pm)?|\b\d{1,2}[:.]\d{2}\s*(?:AM|PM|am|pm)?)/;

/** Converts extracted PDF/text lines into clean `Start-End | Title | Venue` schedule lines. */
export function normalizeScheduleLines(rawText: string): string {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const normalized: string[] = [];
  for (const line of lines) {
    if (line.includes('|')) {
      normalized.push(line);
      continue;
    }
    const match = line.match(TIME_RANGE_RE);
    if (!match) continue;
    const rawTime = match[0].replace(/\./g, ':').replace(/\s+to\s+/i, '-').replace(/\s*[–—]\s*/, '-').trim();
    const rest = line.replace(match[0], '').replace(/^[\s\-–—:|]+/, '').trim();
    if (!rest) continue;

    // Split optional venue if separated by tab, comma, or " - " / " @ "
    const venueSplit = rest.split(/\s+(?:@|\||—)\s+|\t+/);
    const title = venueSplit[0]?.trim() || rest;
    const venue = venueSplit[1]?.trim() || 'Main Hall';
    normalized.push(`${rawTime} | ${title} | ${venue}`);
  }

  if (normalized.length > 0) {
    return normalized.slice(0, 60).join('\n');
  }
  return lines.slice(0, 40).join('\n');
}
