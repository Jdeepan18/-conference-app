import type { RoleInvite } from '../data/conferenceData';
import { MAX_SHEET_BYTES, assertUploadSize } from './safe';

export interface ImportedExhibitor {
  name: string;
  email: string;
  booth: string;
  phone?: string;
}

const clean = (v: unknown) => String(v ?? '').trim();

/** Split one CSV line, honouring "quoted, values". */
const splitCsvLine = (line: string): string[] => {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else quoted = !quoted;
    } else if ((ch === ',' || ch === ';' || ch === '\t') && !quoted) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
};

export const parseCsvRows = (text: string): string[][] =>
  text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim()).map(splitCsvLine);

/** Read a CSV or Excel file into rows of cells. */
export const readTableFile = async (file: File): Promise<string[][]> => {
  assertUploadSize(file, MAX_SHEET_BYTES);
  if (/\.(xlsx|xls)$/i.test(file.name)) {
    const { readSheet } = await import('read-excel-file/browser');
    const rows = await readSheet(file);
    return rows.map((r) => r.map(clean));
  }
  return parseCsvRows(await file.text());
};

const find = (header: string[], words: string[]) =>
  header.findIndex((h) => words.some((w) => h.toLowerCase().includes(w)));

/** Turn rows into exhibitors. Uses header names when present, else column order: company, email, booth, phone. */
export const rowsToExhibitors = (rows: string[][]): { items: ImportedExhibitor[]; skipped: number } => {
  if (!rows.length) return { items: [], skipped: 0 };
  const first = rows[0].map((c) => c.toLowerCase());
  const hasHeader = first.some((c) => /email|mail|company|exhibitor|booth|stall|name/.test(c)) && !first.some((c) => c.includes('@'));
  let iName = 0, iEmail = 1, iBooth = 2, iPhone = 3;
  let body = rows;
  if (hasHeader) {
    const h = rows[0];
    iEmail = find(h, ['email', 'mail']);
    iBooth = find(h, ['booth', 'stall', 'stand', 'number', 'no.']);
    iPhone = find(h, ['phone', 'mobile', 'contact']);
    iName = find(h, ['company', 'exhibitor', 'organisation', 'organization', 'name']);
    if (iName === -1) iName = 0;
    if (iEmail === -1) iEmail = 1;
    body = rows.slice(1);
  }
  const items: ImportedExhibitor[] = [];
  let skipped = 0;
  for (const r of body) {
    const email = clean(r[iEmail]).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      skipped += 1;
      continue;
    }
    items.push({
      name: clean(r[iName]) || email.split('@')[0],
      email,
      booth: iBooth >= 0 ? clean(r[iBooth]) : '',
      phone: iPhone >= 0 ? clean(r[iPhone]) || undefined : undefined,
    });
  }
  return { items, skipped };
};

/** Merge imported exhibitors into the invite list (same e-mail updates, new e-mail adds). */
export const mergeExhibitors = (prev: RoleInvite[], items: ImportedExhibitor[]) => {
  let added = 0;
  let updated = 0;
  const next = [...prev];
  for (const it of items) {
    const idx = next.findIndex((i) => i.email.toLowerCase() === it.email && i.role === 'exhibitor');
    if (idx >= 0) {
      next[idx] = {
        ...next[idx],
        name: it.name || next[idx].name,
        boothNumber: it.booth || next[idx].boothNumber,
        boothOrChannel: it.booth ? `Booth ${it.booth}` : next[idx].boothOrChannel,
      };
      updated += 1;
    } else {
      next.push({
        id: `inv-${Date.now()}-${next.length}`,
        name: it.name,
        email: it.email,
        role: 'exhibitor',
        boothNumber: it.booth || undefined,
        boothOrChannel: it.booth ? `Booth ${it.booth}` : 'Booth to be allotted',
        status: 'Invited',
        inviteLink: `?invite=exhibitor&email=${it.email}`,
      });
      added += 1;
    }
  }
  return { next, added, updated };
};
