import type { ConferenceSession, PosterItem, SessionCategory } from '../data/conferenceData';

interface PdfTextItem {
  str: string;
  width?: number;
  transform: number[];
}

export interface ParsedScheduleResult {
  sessions: ConferenceSession[];
  posters: PosterItem[];
  venues: string[];
  dayLabels: Partial<Record<0 | 1 | 2 | 3 | 4, string>>;
  stats: {
    sessionCount: number;
    posterCount: number;
    venueCount: number;
    dayCount: number;
    chairsDetected: number;
    speakersDetected: number;
  };
  warnings: string[];
}

/** Persistent lightweight learning memory so user corrections improve future PDF imports. */
export interface ScheduleParserMemory {
  venueAliases: Record<string, string>;
  chairKeywords: string[];
}

const MEMORY_KEY = 'ph26_schedule_parser_memory_v1';

export function loadParserMemory(): ScheduleParserMemory {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(MEMORY_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ScheduleParserMemory>;
      return {
        venueAliases: parsed.venueAliases ?? {},
        chairKeywords: Array.isArray(parsed.chairKeywords) ? parsed.chairKeywords : [],
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { venueAliases: {}, chairKeywords: [] };
}

function saveParserMemory(memory: ScheduleParserMemory): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
    }
  } catch {
    // Ignore storage errors
  }
}

/** Teaches the parser a venue alias (e.g. "Sem. Rm 2" -> "Seminar Room 2") for future uploads. */
export function learnVenueAlias(alias: string, canonical: string): void {
  const key = alias.trim().toLowerCase();
  const value = canonical.trim();
  if (!key || !value || key === value.toLowerCase()) return;
  const memory = loadParserMemory();
  memory.venueAliases[key] = value;
  saveParserMemory(memory);
}

/** Teaches the parser a new moderator/chair/introducer phrase (e.g. "session anchor") for future uploads. */
export function learnChairRole(phrase: string): void {
  const clean = phrase.trim().toLowerCase().replace(/[^a-z0-9\s-]/g, '');
  if (!clean || clean.length < 2) return;
  const memory = loadParserMemory();
  if (!memory.chairKeywords.includes(clean)) {
    memory.chairKeywords.push(clean);
    saveParserMemory(memory);
  }
}

/** Extracts clean, column-aware, line-ordered text from a PDF, CSV, or plain text file. */
export async function extractTextFromFile(file: File): Promise<string> {
  const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  if (!isPdf) {
    return file.text();
  }

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const allLines: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageWidth = page.getViewport({ scale: 1 }).width || 595;
    const midX = pageWidth * 0.48;
    const rows = new Map<number, { x: number; w: number; str: string }[]>();

    for (const item of content.items) {
      const textItem = item as PdfTextItem;
      if (!textItem.str || !textItem.str.trim()) continue;
      const y = Math.round((textItem.transform?.[5] ?? 0) / 4) * 4;
      const x = textItem.transform?.[4] ?? 0;
      const w = textItem.width ?? 0;
      const existing = rows.get(y) ?? [];
      existing.push({ x, w, str: textItem.str.trim() });
      rows.set(y, existing);
    }

    const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
    const leftBuf: string[] = [];
    const rightBuf: string[] = [];
    const flushColumns = () => {
      for (const l of leftBuf) allLines.push(l);
      for (const r of rightBuf) allLines.push(r);
      leftBuf.length = 0;
      rightBuf.length = 0;
    };

    for (const y of sortedYs) {
      const items = (rows.get(y) ?? []).sort((a, b) => a.x - b.x);
      const hasLeft = items.some((it) => it.x < midX - 20);
      const hasRight = items.some((it) => it.x >= midX - 5);
      const bigGap =
        items.length >= 2 &&
        items.some((it, idx) => idx > 0 && it.x - (items[idx - 1].x + items[idx - 1].w) > 36);

      const lineTextRaw = items.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim();
      const hasTableTime = TIME_RANGE_RE.test(lineTextRaw);
      if (hasLeft && hasRight && bigGap && !hasTableTime && items.length <= 4) {
        const leftText = items.filter((it) => it.x < midX - 5).map((it) => it.str).join(' ').trim();
        const rightText = items.filter((it) => it.x >= midX - 5).map((it) => it.str).join(' ').trim();
        if (leftText) leftBuf.push(leftText);
        if (rightText) rightBuf.push(rightText);
      } else {
        flushColumns();
        const lineText = items.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim();
        if (lineText) allLines.push(lineText);
      }
    }
    flushColumns();
  }

  return allLines.join('\n');
}

const NOISE_LINE_RE =
  /^(?:page\s+\d+(?:\s+of\s+\d+)?|https?:\/\/\S+|www\.\S+|draft\b.*subject\s+to\s+change|confidential\b|copyright\b.*|©.*)$/i;

const TIME_TOKEN = String.raw`(?:\d{1,2}[:.]\d{2}\s*(?:AM|PM|am|pm)?|\d{1,2}\s*(?:AM|PM|am|pm))`;
const TIME_RANGE_RE = new RegExp(
  String.raw`(?:^|\s)(${TIME_TOKEN})\s*(?:[-–—]+|to)\s*(${TIME_TOKEN})(?=\s|$|[|:;,)])|^\s*(${TIME_TOKEN})(?:\s+onwards?)?(?=\s|$|[|:;,)])`,
  'i'
);

const DAY_NUMBER_RE = /\bday\s*([0-4])\b(?:\s*[:\-–—·,]\s*(.+))?/i;
const DATE_HEADER_RE =
  /\b(?:(?:mon|tue|wed|thu|fri|sat|sun)(?:day|nesday|sday|rday)?[,\s]+)?(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*(?:\s+\d{4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/i;

const BASE_CHAIR_TERMS = [
  'session\\s+chairs?',
  'co-?chairs?',
  'chairpersons?',
  'programme\\s+anchors?',
  'program\\s+anchors?',
  'session\\s+anchors?',
  'moderators?',
  'moderated\\s+by',
  'presiders?',
  'presiding',
  'conveners?',
  'convenors?',
  'facilitators?',
  'introducers?',
  'introduced\\s+by',
  'introduction\\s+by',
  'opening\\s+remarks\\s+by',
  'hosted\\s+by',
  'hosts?',
  'emcee',
  'anchors?',
  'chief\\s+guest',
  'chief',
  'chairs?',
];

const CHAIR_INLINE_BY_RE =
  /\b(?:moderated\s+by|introduced\s+by|introduction\s+by|chaired\s+by|hosted\s+by|presided\s+by)\s+([^|;,)\n]+)/i;

const SPEAKER_LABEL_RE =
  /\b(?:keynote\s+speakers?|plenary\s+speakers?|invited\s+speakers?|speakers?|presenters?|presented\s+by|talk\s+by|lecture\s+by|keynote\s+by|authors?|by)\s*[:\-–—]?\s*([^|;,)\n]+)/i;

const VENUE_LABEL_RE = /\b(?:venues?|rooms?|halls?|locations?)\s*[:\-–—]\s*([^|;\n]+)/i;
const VENUE_AT_RE = /\s+(?:@|at)\s+((?:(?:main|new|old|grand|seminar|lecture|poster|exhibition|dining|conference)\s+)*(?:auditorium|aud\.?|hall|room|rm\.?|lh|stage|theatre|theater|foyer|lobby|lawn|atrium|gallery|ballroom|pavilion|cent(?:er|re)|online|zoom|teams|virtual)[^|;,()\n]*)/i;
const VENUE_KEYWORD_RE =
  /\b(?:(?:main|new|old|grand|seminar|lecture|poster|exhibition|dining|conference)\s+)*(?:auditorium|aud\.?|hall|seminar\s+room|sem\.?\s+rm\.?|lecture\s+hall|room|rm\.?|lh|stage|theatre|theater|foyer|lobby|lawn|atrium|gallery|ballroom|pavilion|online|zoom|teams|virtual)\b(?:\s*[-#]?\s*[A-Za-z0-9]+(?:\s*\([^)]+\))?)?/i;

const TRACK_HEADER_RE = /^track\s+[A-Z0-9]+\s*[-–—:]\s*(.+)$/i;

const SLOT_CODE_RE = /^(?:[A-Z]{2,4}\d?|[A-C]\dB?|SP\d)$/;
const CATEGORY_BANNER_RE =
  /^(?:ceremony|plenary\s+lecture(?:\s*\([^)]*\))?|plenary\s+talk(?:\s*\([^)]*\))?(?:\s*[–—-]\s*online)?|tutorial\s+lecture|joint\s+lecture|special\s+event|poster\s+session|industry\s+focus|keynote\s+lecture|invited\s+talk|oral\s+talk)$/i;
const TITLE_LABEL_RE = /^title\s*[:\-–—]\s*(.+)$/i;
const STANDALONE_VENUE_RE =
  /^(?:(?:main|new|old|grand|seminar|lecture|poster|exhibition|dining|conference)\s+)*(?:auditorium|aud\.?|hall|room|rm\.?|foyer|lobby|lawn|exhibition\s+area)(?:\s*[-#]?\s*[A-Za-z0-9]+(?:\s*\([^)]+\))?)?$/i;

function stripSlotCode(text: string): { code?: string; rest: string } {
  const tokens = text.trim().split(/\s+/);
  if (tokens.length > 0 && SLOT_CODE_RE.test(tokens[0])) {
    return { code: tokens[0], rest: tokens.slice(1).join(' ').trim() };
  }
  return { rest: text.trim() };
}

function isPlaceholderTitle(title: string): boolean {
  const t = title.trim();
  return !t || t === 'Session' || SLOT_CODE_RE.test(t);
}

const PERSON_PREFIX_RE = /\b(?:Prof\.?|Dr\.?|Mr\.?|Mrs\.?|Ms\.?|Er\.?)\s+[A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,3}/i;

const POSTER_ITEM_RE =
  /^(?:[-•*·]\s*)?(?:poster\s*(?:id|no\.?|#)?\s*[:\-]?\s*|board\s*(?:no\.?|#)?\s*[:\-]?\s*|paper\s*(?:id|no\.?|#)\s*[:\-]?\s*|\[?\bP\s*[-#]?\s*\d{1,3}\b\]?\s*[:\-–—.]?\s*)/i;

const NUMBERED_BULLET_RE = /^(?:[-•*·]\s*)(\d{1,3})[.)]\s+/;

const CATEGORY_ACCENT: Record<SessionCategory, string> = {
  keynote: '#0b3a4b',
  talk: '#1a73e8',
  poster: '#64748b',
  break: '#b06000',
  special: '#9f1239',
};

function buildChairLabelRegex(memory: ScheduleParserMemory): RegExp {
  const customTerms = memory.chairKeywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'));
  const allTerms = [...BASE_CHAIR_TERMS, ...customTerms].join('|');
  return new RegExp(`\\b(?:${allTerms})\\s*[:\\-–—]\\s*([^|;)\\n]+)`, 'i');
}

/** Converts e.g. "2:30 PM", "9.15 am", "2 PM", or "14:00" into 24-hour "HH:MM". */
function normalizeTime(raw: string, fallbackMeridiem?: 'AM' | 'PM'): string {
  const cleaned = raw.trim().replace(/\./g, ':').toUpperCase();
  const match = cleaned.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/);
  if (!match) return raw.trim();
  let hour = Number(match[1]);
  const minute = match[2] ?? '00';
  const ampm = (match[3] as 'AM' | 'PM' | undefined) ?? fallbackMeridiem;

  // Smart trailing AM/PM inheritance: e.g. "12:00 - 1:00 PM" keeps 12:00 as PM, "10.30 - 11.45 AM" keeps 10:30 as AM
  if (ampm === 'PM' && hour < 12) {
    if (!match[3] && hour >= 8 && hour <= 11) {
      // Keep morning hour in cases like "10:00 - 1:00 PM"
    } else {
      hour += 12;
    }
  }
  if (ampm === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${minute}`;
}

function normalizeTimeRange(startRaw: string, endRaw?: string): { start: string; end: string } {
  const endMeridiem = endRaw?.toUpperCase().includes('PM')
    ? 'PM'
    : endRaw?.toUpperCase().includes('AM')
      ? 'AM'
      : undefined;
  const start = normalizeTime(startRaw, endMeridiem);
  if (!endRaw) return { start, end: addMinutes(start, 60) };
  let end = normalizeTime(endRaw);
  // Fix "12:00 - 1:00 PM" -> 12:00 to 13:00, and "4:00 - 5:30 PM" -> 16:00 to 17:30
  const sH = Number(start.slice(0, 2));
  const eH = Number(end.slice(0, 2));
  if (endMeridiem === 'PM' && eH > sH && eH >= 12 && sH < 12 && sH >= 1 && sH <= 7) {
    return { start: `${String(sH + 12).padStart(2, '0')}:${start.slice(3)}`, end };
  }
  if (eH < sH && sH < 12 && eH <= 11) {
    end = `${String(eH + 12).padStart(2, '0')}:${end.slice(3)}`;
  }
  return { start, end };
}

function addMinutes(hhmm: string, mins: number): string {
  const match = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!match) return '10:00';
  const total = Number(match[1]) * 60 + Number(match[2]) + mins;
  const wrapped = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`;
}

// Offline Naive Bayes classifier (adapted from scheduleParser.js — zero network, zero dependencies)
const CLASSIFIER_EXAMPLES: Record<string, string> = {
  tea: 'tea break|coffee break|high tea|morning tea|evening refreshments|networking coffee|tea and snacks|refreshments',
  lunch: 'lunch|lunch break|networking lunch|working lunch|buffet lunch|lunch and exhibition visit',
  dinner: 'conference dinner|gala dinner|banquet|welcome reception dinner|dinner',
  keynote: 'keynote lecture|keynote address|plenary talk|plenary session|plenary lecture|nobel laureate|distinguished lecture',
  invited: 'invited talk|invited lecture|invited speaker session|joint lecture',
  oral: 'oral session|oral presentations|contributed talks|technical session|parallel session|flash talk',
  poster: 'poster session|poster presentation|posters and interaction|e-poster viewing',
  ceremony: 'inauguration|inaugural function|opening ceremony|valedictory|closing ceremony|award distribution|panel|special event|clinic',
  registration: 'registration|registration and kit collection|on-site registration|badge collection',
  workshop: 'workshop|tutorial|hands-on training|short course',
};

const NB_TOKENS = (s: string) => s.toLowerCase().match(/[a-z]+/g) || [];
const NB_MODEL: Record<string, { counts: Record<string, number>; total: number }> = {};
const NB_VOCAB = new Set<string>();
for (const [label, text] of Object.entries(CLASSIFIER_EXAMPLES)) {
  const counts: Record<string, number> = {};
  let total = 0;
  for (const w of NB_TOKENS(text)) {
    counts[w] = (counts[w] || 0) + 1;
    total++;
    NB_VOCAB.add(w);
  }
  NB_MODEL[label] = { counts, total };
}

/** Offline Naive Bayes session-type classifier; returns `other` (confidence 0) when no known word is present. */
export function classifySessionType(text: string): { type: string; confidence: number } {
  const words = NB_TOKENS(text).filter((w) => NB_VOCAB.has(w));
  if (!words.length) return { type: 'other', confidence: 0 };
  const scores = Object.entries(NB_MODEL).map(([label, m]) => [
    label,
    words.reduce((s, w) => s + Math.log(((m.counts[w] || 0) + 0.1) / (m.total + 0.1 * NB_VOCAB.size)), 0),
  ] as const);
  const max = Math.max(...scores.map((s) => s[1]));
  const sum = scores.reduce((a, s) => a + Math.exp(s[1] - max), 0);
  const [type] = scores.find((s) => s[1] === max)!;
  return { type, confidence: +(1 / sum).toFixed(2) };
}

function classifyCategory(title: string, track?: string): SessionCategory {
  const titleHit = classifySessionType(title);
  const { type, confidence } = titleHit.confidence >= 0.6 ? titleHit : classifySessionType(`${title} ${track ?? ''}`);
  if (confidence >= 0.6) {
    if (type === 'poster') return 'poster';
    if (type === 'keynote') return 'keynote';
    if (type === 'tea' || type === 'lunch' || type === 'dinner' || type === 'registration') return 'break';
    if (type === 'ceremony') return 'special';
    if (type === 'invited' || type === 'oral' || type === 'workshop') return 'talk';
  }
  const lower = `${title} ${track ?? ''}`.toLowerCase();
  if (/\b(?:poster|board\s*#)\b/.test(lower)) return 'poster';
  if (/\b(?:keynote|plenary|nobel|distinguished\s+lecture|invited\s+lecture)\b/.test(lower)) return 'keynote';
  if (/\b(?:tea|hi-?tea|high\s+tea|coffee|refreshments?|breakfast|lunch|dinner|banquet|gala\s+dinner|meal|break|registration|check-?in|networking\s+break)\b/.test(lower)) {
    return 'break';
  }
  if (/\b(?:inauguration|opening\s+ceremony|closing\s+ceremony|valedictory|award|panel|ceremony|cultural|clinic)\b/.test(lower)) {
    return 'special';
  }
  return 'talk';
}

function cleanField(value: string | undefined): string | undefined {
  if (!value) return undefined;
  let trimmed = value
    .replace(/^[\s\-–—:|.,]+|[\s\-–—:|.,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  // Only strip unmatched outer parentheses so "Auditorium 1 (Main)" keeps its closing ")"
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Builds a fuzzy key so "Aud 1", "Auditorium-1", "Main Aud.", and "Sem. Rm 2" cluster cleanly. */
function venueCanonicalKey(raw: string, memory: ScheduleParserMemory): string {
  const lower = raw.trim().toLowerCase();
  if (memory.venueAliases[lower]) {
    return memory.venueAliases[lower].toLowerCase();
  }
  return lower
    .replace(/\((?:main|hall|room|floor|level)[^)]*\)/g, '')
    .replace(/\baud\.?\b/g, 'auditorium')
    .replace(/\bsem\.?\b/g, 'seminar')
    .replace(/\brm\.?\b/g, 'room')
    .replace(/\blh\b/g, 'lecture hall')
    .replace(/\bconf\.?\b/g, 'conference')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Normalizes venue variants to a single canonical name per distinct venue. */
function normalizeVenueList(
  rawVenues: string[],
  memory: ScheduleParserMemory
): { map: Map<string, string>; unique: string[] } {
  const groups = new Map<string, Map<string, number>>();
  for (const v of rawVenues) {
    const cleaned = cleanField(v) ?? 'Main Hall';
    const aliasTarget = memory.venueAliases[cleaned.toLowerCase()];
    const display = aliasTarget ?? cleaned;
    const key = venueCanonicalKey(display, memory) || display.toLowerCase();
    const counts = groups.get(key) ?? new Map<string, number>();
    counts.set(display, (counts.get(display) ?? 0) + 1);
    groups.set(key, counts);
  }

  const map = new Map<string, string>();
  const unique: string[] = [];
  for (const [key, counts] of groups.entries()) {
    // Prefer the most frequent; break ties toward fuller, expanded names (no trailing periods/abbreviations)
    const best = Array.from(counts.entries()).sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      const aAbbr = /\b(?:aud|sem|rm)\./i.test(a[0]) ? 1 : 0;
      const bAbbr = /\b(?:aud|sem|rm)\./i.test(b[0]) ? 1 : 0;
      if (aAbbr !== bAbbr) return aAbbr - bAbbr;
      return b[0].length - a[0].length;
    })[0][0];
    map.set(key, best);
    unique.push(best);
  }
  return { map, unique };
}

function extractChairFromText(text: string, chairLabelRe: RegExp): { chair?: string; rest: string } {
  // Handle parenthesized chair first: "(Facilitator: Dr. Nidhi Shah)"
  const parenMatch = text.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const innerLabel = parenMatch[1].match(chairLabelRe);
    if (innerLabel) {
      return {
        chair: cleanField(innerLabel[1]),
        rest: text.replace(parenMatch[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
    const innerBy = parenMatch[1].match(CHAIR_INLINE_BY_RE);
    if (innerBy) {
      return {
        chair: cleanField(innerBy[1]),
        rest: text.replace(parenMatch[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }

  const labelMatch = text.match(chairLabelRe);
  if (labelMatch) {
    const chair = cleanField(labelMatch[1]);
    return { chair, rest: text.replace(labelMatch[0], ' ').replace(/\s+/g, ' ').trim() };
  }
  const byMatch = text.match(CHAIR_INLINE_BY_RE);
  if (byMatch) {
    const chair = cleanField(byMatch[1]);
    return { chair, rest: text.replace(byMatch[0], ' ').replace(/\s+/g, ' ').trim() };
  }
  return { rest: text };
}

function extractSpeakerFromText(text: string): { speaker?: string; rest: string } {
  const labelMatch = text.match(SPEAKER_LABEL_RE);
  if (labelMatch) {
    const candidate = cleanField(labelMatch[1]);
    if (candidate) {
      return { speaker: candidate, rest: text.replace(labelMatch[0], ' ').replace(/\s+/g, ' ').trim() };
    }
  }
  const personMatch = text.match(PERSON_PREFIX_RE);
  if (personMatch) {
    const candidate = cleanField(personMatch[0]);
    if (candidate && text.length > candidate.length + 6) {
      return { speaker: candidate, rest: text.replace(personMatch[0], ' ').replace(/\s+/g, ' ').trim() };
    }
  }
  return { rest: text };
}

function extractVenueFromText(text: string): { venue?: string; rest: string } {
  const labelMatch = text.match(VENUE_LABEL_RE);
  if (labelMatch) {
    return { venue: cleanField(labelMatch[1]), rest: text.replace(labelMatch[0], ' ').replace(/\s+/g, ' ').trim() };
  }
  const atMatch = text.match(VENUE_AT_RE);
  if (atMatch) {
    return { venue: cleanField(atMatch[1]), rest: text.replace(atMatch[0], ' ').replace(/\s+/g, ' ').trim() };
  }
  const atSplit = text.split(/\s+@\s+/);
  if (atSplit.length >= 2) {
    return { venue: cleanField(atSplit[atSplit.length - 1]), rest: atSplit.slice(0, -1).join(' @ ').trim() };
  }
  const kwMatch = text.match(VENUE_KEYWORD_RE);
  if (kwMatch) {
    const candidate = cleanField(kwMatch[0]);
    if (candidate && text.length > candidate.length + 4) {
      return { venue: candidate, rest: text.replace(kwMatch[0], ' ').replace(/\s+/g, ' ').trim() };
    }
  }
  return { rest: text };
}

function isLikelyDateHeader(line: string): boolean {
  if (TIME_RANGE_RE.test(line)) return false;
  if (line.length > 90) return false;
  return DAY_NUMBER_RE.test(line) || DATE_HEADER_RE.test(line);
}

function parseDayHeader(
  line: string,
  seenDates: string[],
  currentDay: 0 | 1 | 2 | 3 | 4
): { day: 0 | 1 | 2 | 3 | 4; label: string } | null {
  if (!isLikelyDateHeader(line)) return null;

  const dayMatch = line.match(DAY_NUMBER_RE);
  if (dayMatch) {
    const num = Math.min(4, Math.max(0, Number(dayMatch[1]))) as 0 | 1 | 2 | 3 | 4;
    const label = cleanField(line) ?? `Day ${num}`;
    if (!seenDates.includes(label.toLowerCase())) seenDates.push(label.toLowerCase());
    return { day: num, label };
  }

  const dateMatch = line.match(DATE_HEADER_RE);
  if (dateMatch) {
    const token = dateMatch[1].toLowerCase();
    let idx = seenDates.indexOf(token);
    if (idx === -1) {
      seenDates.push(token);
      idx = seenDates.length - 1;
    }
    const day = Math.min(4, Math.max(0, idx)) as 0 | 1 | 2 | 3 | 4;
    const label = cleanField(line) ?? `Day ${day + 1}`;
    return { day, label };
  }

  return { day: currentDay, label: line.trim() };
}

function splitPosterDetails(raw: string): { title: string; presenter: string; college: string } {
  let presenter = 'TBA';
  let college = 'Affiliation TBA';
  let title = raw;

  const dashSplit = raw.split(/\s+[—–-]\s+|\s+by\s+/i);
  if (dashSplit.length >= 2) {
    title = cleanField(dashSplit[0]) ?? raw;
    const who = dashSplit.slice(1).join(' - ').trim();
    const paren = who.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    if (paren) {
      presenter = cleanField(paren[1]) ?? who;
      college = cleanField(paren[2]) ?? college;
    } else {
      const comma = who.split(',');
      presenter = cleanField(comma[0]) ?? who;
      if (comma[1]) college = cleanField(comma.slice(1).join(',')) ?? college;
    }
  } else {
    const { speaker, rest } = extractSpeakerFromText(raw);
    if (speaker) {
      presenter = speaker;
      title = cleanField(rest) ?? raw;
    }
  }

  return { title, presenter, college };
}

function parsePosterLine(
  line: string,
  index: number,
  activePosterTime: string,
  activeTrack: string,
  inPosterBlock: boolean
): PosterItem | null {
  const stripped = line.replace(/^[-•*·]\s*/, '').trim();

  // Handle pipe-delimited poster rows: "P-01 | Title | Presenter | College | Track"
  // or "P-01 | Title — Presenter (College)"
  if (stripped.includes('|')) {
    const parts = stripped.split('|').map((p) => p.trim());
    const first = parts[0] ?? '';
    if (!POSTER_ITEM_RE.test(first) && !/^poster\b/i.test(first)) return null;
    if (parts.length < 2) return null;
    const board = cleanField(first) ?? `P-${String(index + 1).padStart(2, '0')}`;
    if (parts.length === 2 || !parts[2]) {
      const split = splitPosterDetails(parts[1] ?? 'Untitled Poster');
      return {
        id: `pers-poster-${index + 1}`,
        board,
        time: activePosterTime,
        title: split.title,
        presenter: split.presenter,
        email: '',
        phone: '',
        college: split.college,
        track: activeTrack,
      };
    }
    const title = cleanField(parts[1]) ?? 'Untitled Poster';
    const presenter = cleanField(parts[2]) ?? 'TBA';
    const college = cleanField(parts[3]) ?? 'Affiliation TBA';
    const track = cleanField(parts[4]) ?? activeTrack;
    return {
      id: `pers-poster-${index + 1}`,
      board,
      time: activePosterTime,
      title,
      presenter,
      email: '',
      phone: '',
      college,
      track,
    };
  }

  // Handle numbered bullets inside a poster block (e.g. "- 14. Tunable Micro-Ring Resonators - Vikram Rao (IIT Delhi)")
  if (inPosterBlock) {
    const numMatch = line.match(NUMBERED_BULLET_RE);
    if (numMatch) {
      const board = `P-${numMatch[1]}`;
      const remainder = line.slice(numMatch[0].length).trim();
      const split = splitPosterDetails(remainder);
      return {
        id: `pers-poster-${index + 1}`,
        board,
        time: activePosterTime,
        title: split.title,
        presenter: split.presenter,
        email: '',
        phone: '',
        college: split.college,
        track: activeTrack,
      };
    }
  }

  const prefixMatch = stripped.match(POSTER_ITEM_RE);
  if (!prefixMatch) return null;

  const board = cleanField(prefixMatch[0].replace(/[[\]]/g, '')) || `P-${String(index + 1).padStart(2, '0')}`;
  const remainder = stripped.slice(prefixMatch[0].length).trim();
  if (!remainder) return null;

  const split = splitPosterDetails(remainder);

  return {
    id: `pers-poster-${index + 1}`,
    board,
    time: activePosterTime,
    title: split.title,
    presenter: split.presenter,
    email: '',
    phone: '',
    college: split.college,
    track: activeTrack,
  };
}

/**
 * Smart client-side schedule parser (0 MB model download).
 * Handles structured pipe files, messy prose flyers, 2-column tracks,
 * normalized venues, role synonyms, separate poster lists, and learned aliases.
 */
export function parseScheduleText(rawText: string, defaultDay: 0 | 1 | 2 | 3 | 4 = 0): ParsedScheduleResult {
  const memory = loadParserMemory();
  const chairLabelRe = buildChairLabelRegex(memory);

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !NOISE_LINE_RE.test(l));

  const sessions: ConferenceSession[] = [];
  const posters: PosterItem[] = [];
  const dayLabels: Partial<Record<0 | 1 | 2 | 3 | 4, string>> = {};
  const seenDates: string[] = [];
  const warnings: string[] = [];

  let currentDay: 0 | 1 | 2 | 3 | 4 = defaultDay;
  let activeTrackVenue: string | undefined;
  let inPosterBlock = false;
  let activePosterTime = 'Poster Session';
  let activePosterTrack = 'General Posters';
  let lastSession: ConferenceSession | null = null;

  for (const line of lines) {
    // 1. Day / Date header
    const dayHeader = parseDayHeader(line, seenDates, currentDay);
    if (dayHeader) {
      currentDay = dayHeader.day;
      dayLabels[currentDay] = dayHeader.label;
      activeTrackVenue = undefined;
      inPosterBlock = false;
      lastSession = null;
      continue;
    }

    // 2. Track / Venue section header (e.g. "TRACK A - Main Aud.")
    const trackMatch = line.match(TRACK_HEADER_RE);
    if (trackMatch && !TIME_RANGE_RE.test(line)) {
      activeTrackVenue = cleanField(trackMatch[1]);
      inPosterBlock = false;
      lastSession = null;
      continue;
    }

    // 3. Pipe-delimited poster row check (before general pipe session parsing)
    const pipePoster = line.includes('|')
      ? parsePosterLine(line, posters.length, activePosterTime, activePosterTrack, inPosterBlock)
      : null;
    if (pipePoster) {
      posters.push(pipePoster);
      continue;
    }

    // 4. Structured pipe-delimited session: Time | Title | Venue | Speaker | Chair
    if (line.includes('|') && TIME_RANGE_RE.test(line)) {
      const parts = line.split('|').map((p) => p.trim());
      const timeMatch = parts[0].match(TIME_RANGE_RE);
      if (timeMatch) {
        const { start, end } = normalizeTimeRange(timeMatch[1] || timeMatch[3] || '09:00', timeMatch[2]);
        const firstRest = parts[0].replace(timeMatch[0], ' ').replace(/^[\s\-–—:|]+/, '').trim();
        let title = 'Session';
        let venue = activeTrackVenue || 'Main Hall';
        let speaker: string | undefined;
        let chair: string | undefined;
        let extras: string[];

        if (firstRest.length > 0) {
          const chairRes = extractChairFromText(firstRest, chairLabelRe);
          const venueRes = extractVenueFromText(chairRes.rest);
          const speakerRes = extractSpeakerFromText(venueRes.rest);
          title = cleanField(speakerRes.rest) || 'Session';
          venue = venueRes.venue || activeTrackVenue || 'Main Hall';
          speaker = speakerRes.speaker;
          chair = chairRes.chair;
          extras = parts.slice(1);
        } else {
          title = cleanField(parts[1]) || 'Session';
          venue = cleanField(parts[2]) || activeTrackVenue || 'Main Hall';
          extras = parts.slice(3);
        }

        for (const extra of extras) {
          if (!extra) continue;
          const chairHit = chairLabelRe.test(extra) || CHAIR_INLINE_BY_RE.test(extra);
          if (chairHit) {
            chair = extractChairFromText(extra, chairLabelRe).chair ?? chair;
          } else if (!speaker) {
            speaker = cleanField(extra.replace(/^(?:speakers?|presenters?|by)\s*[:\-]\s*/i, ''));
          } else if (!chair) {
            chair = cleanField(extra.replace(/^(?:chairs?|moderators?)\s*[:\-]\s*/i, ''));
          }
        }

        const category = classifyCategory(title);
        const session: ConferenceSession = {
          id: `pers-${sessions.length}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 12)}`,
          indexLabel: `${sessions.length + 1}`,
          day: currentDay,
          start,
          end,
          title,
          venue,
          speaker,
          chair,
          category,
          accentColor: CATEGORY_ACCENT[category],
          summary: [
            speaker ? `Speaker: ${speaker}` : '',
            chair ? `Chair/Moderator: ${chair}` : '',
          ]
            .filter(Boolean)
            .join(' · ') || 'Uploaded schedule session.',
        };
        sessions.push(session);
        lastSession = session;
        inPosterBlock = category === 'poster';
        if (inPosterBlock) {
          activePosterTime = `${dayLabels[currentDay] ? `${dayLabels[currentDay]} · ` : ''}${start}–${end}`;
          activePosterTrack = title.replace(/poster\s*(?:presentation\s*)?session/i, '').replace(/[\-–—:]+/g, '').trim() || 'General Posters';
        }
        continue;
      }
    }

    // 5. Individual poster entry (inside a poster block or explicitly prefixed like "P-01", "[P12]", "Board #3", "Paper ID: 12")
    const posterItem = parsePosterLine(line, posters.length, activePosterTime, activePosterTrack, inPosterBlock);
    if (posterItem && (inPosterBlock || POSTER_ITEM_RE.test(line.replace(/^[-•*·]\s*/, '').trim()))) {
      posters.push(posterItem);
      continue;
    }

    // 6. Free-form session line starting with or containing a time range
    const timeMatch = line.match(TIME_RANGE_RE);
    if (timeMatch) {
      const { start, end } = normalizeTimeRange(timeMatch[1] || timeMatch[3] || '09:00', timeMatch[2]);
      let rest = line.replace(timeMatch[0], ' ').replace(/^[\s\-–—:|]+/, '').trim();

      // Strip leading table slot code (e.g. "REG", "INA", "PLN", "TB1", "TUA", "LUN", "DIN", "A1")
      const { code: slotCode, rest: withoutCode } = stripSlotCode(rest);
      rest = withoutCode;

      if (!rest && !slotCode) continue;

      const chairRes = extractChairFromText(rest, chairLabelRe);
      rest = chairRes.rest;
      const venueRes = extractVenueFromText(rest);
      rest = venueRes.rest;
      const speakerRes = extractSpeakerFromText(rest);
      rest = speakerRes.rest;

      let title = cleanField(rest) || 'Session';
      let track: string | undefined;
      if (CATEGORY_BANNER_RE.test(title)) {
        track = title;
        title = 'Session';
      }
      const venue = venueRes.venue || activeTrackVenue || 'Main Hall';
      const category = classifyCategory(title, track);

      const session: ConferenceSession = {
        id: `pers-${sessions.length}-${(slotCode ?? title).toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 12)}`,
        indexLabel: slotCode ?? `${sessions.length + 1}`,
        day: currentDay,
        start,
        end,
        title,
        venue,
        track,
        speaker: speakerRes.speaker,
        chair: chairRes.chair,
        category,
        accentColor: CATEGORY_ACCENT[category],
        summary: [
          speakerRes.speaker ? `Speaker: ${speakerRes.speaker}` : '',
          chairRes.chair ? `Chair/Moderator: ${chairRes.chair}` : '',
        ]
          .filter(Boolean)
          .join(' · ') || 'Uploaded schedule session.',
      };
      sessions.push(session);
      lastSession = session;
      inPosterBlock = category === 'poster';
      if (inPosterBlock) {
        activePosterTime = `${dayLabels[currentDay] ? `${dayLabels[currentDay]} · ` : ''}${start}–${end}`;
        activePosterTrack = title.replace(/poster\s*(?:presentation\s*)?session/i, '').replace(/[\-–—:]+/g, '').trim() || 'General Posters';
      }
      continue;
    }

    // 7. Continuation line belonging to the previous session (e.g., "Title: ...", "CEREMONY", "Inauguration", "Auditorium 1", "Moderator: Dr. X")
    if (lastSession && !inPosterBlock) {
      // Explicit "Title: ..." promotes the real talk title only if current title is still a placeholder
      const titleLabelMatch = line.match(TITLE_LABEL_RE);
      if (titleLabelMatch) {
        const nextTitle = cleanField(titleLabelMatch[1]);
        if (nextTitle && isPlaceholderTitle(lastSession.title)) {
          lastSession.title = nextTitle;
          lastSession.category = classifyCategory(lastSession.title, lastSession.track);
          lastSession.accentColor = CATEGORY_ACCENT[lastSession.category];
          continue;
        }
      }

      // Category banners like "CEREMONY", "PLENARY LECTURE", "SPECIAL EVENT", "TUTORIAL LECTURE"
      if (CATEGORY_BANNER_RE.test(line)) {
        lastSession.track = lastSession.track ? `${lastSession.track} · ${line}` : line;
        lastSession.category = classifyCategory(lastSession.title, lastSession.track);
        lastSession.accentColor = CATEGORY_ACCENT[lastSession.category];
        if (lastSession.category === 'poster') {
          inPosterBlock = true;
        }
        continue;
      }

      const chairRes = extractChairFromText(line, chairLabelRe);
      if (chairRes.chair) {
        lastSession.chair = lastSession.chair ? `${lastSession.chair}; ${chairRes.chair}` : chairRes.chair;
        continue;
      }
      const speakerRes = extractSpeakerFromText(line);
      if (speakerRes.speaker && SPEAKER_LABEL_RE.test(line)) {
        lastSession.speaker = lastSession.speaker ? `${lastSession.speaker}; ${speakerRes.speaker}` : speakerRes.speaker;
        continue;
      }
      const venueRes = extractVenueFromText(line);
      if (venueRes.venue && VENUE_LABEL_RE.test(line)) {
        lastSession.venue = venueRes.venue;
        continue;
      }
      // Standalone venue line like "Auditorium 1" or "Poster Hall"
      if (STANDALONE_VENUE_RE.test(line) && line.length < 48) {
        lastSession.venue = cleanField(line) ?? lastSession.venue;
        continue;
      }
      // If the session only had a slot code (e.g. INA, PLN, TB1, LUN, DIN), promote this line as the real title!
      if (isPlaceholderTitle(lastSession.title) && !PERSON_PREFIX_RE.test(line) && line.length <= 120) {
        lastSession.title = cleanField(line) ?? lastSession.title;
        lastSession.category = classifyCategory(lastSession.title, lastSession.track);
        lastSession.accentColor = CATEGORY_ACCENT[lastSession.category];
        continue;
      }
      if (!lastSession.speaker && PERSON_PREFIX_RE.test(line) && line.length < 80) {
        lastSession.speaker = cleanField(line);
        continue;
      }
      if (line.length <= 140) {
        lastSession.summary = `${lastSession.summary} ${line}`.trim();
      }
    }
  }

  // Normalize venue names across all sessions so variants collapse into canonical venues
  const { map: venueMap, unique: venues } = normalizeVenueList(
    sessions.map((s) => s.venue),
    memory
  );
  for (const s of sessions) {
    const key = venueCanonicalKey(s.venue, memory) || s.venue.toLowerCase();
    s.venue = venueMap.get(key) ?? s.venue;
    const summaryParts = [
      s.speaker ? `Speaker: ${s.speaker}` : '',
      s.chair ? `Chair/Moderator: ${s.chair}` : '',
    ].filter(Boolean);
    if (summaryParts.length > 0) {
      s.summary = summaryParts.join(' · ');
    }
  }

  // Deduplicate identical (day, start, end, title, venue) rows
  const seenKeys = new Set<string>();
  const dedupedSessions = sessions.filter((s) => {
    const k = `${s.day}|${s.start}|${s.end}|${s.title.toLowerCase()}|${s.venue.toLowerCase()}`;
    if (seenKeys.has(k)) return false;
    seenKeys.add(k);
    return true;
  });

  // Detect hall clashes across overlapping sessions on the same day (adapted from scheduleParser.js)
  let clashCount = 0;
  for (let i = 0; i < dedupedSessions.length; i++) {
    for (let j = i + 1; j < dedupedSessions.length; j++) {
      const a = dedupedSessions[i];
      const b = dedupedSessions[j];
      if (a.day !== b.day || !(a.start < b.end && b.start < a.end)) continue;
      if (a.venue && a.venue === b.venue && a.category !== 'break' && b.category !== 'break') {
        clashCount++;
      }
    }
  }
  if (clashCount > 0) {
    warnings.push(`${clashCount} possible hall clash${clashCount === 1 ? '' : 'es'} detected (overlapping sessions sharing the same venue).`);
  }

  const daySet = new Set(dedupedSessions.map((s) => s.day));
  if (dedupedSessions.length === 0) {
    warnings.push('No timed sessions detected. Try checking the format: HH:MM-HH:MM | Title | Venue | Speaker | Chair.');
  }

  return {
    sessions: dedupedSessions,
    posters,
    venues,
    dayLabels,
    stats: {
      sessionCount: dedupedSessions.length,
      posterCount: posters.length,
      venueCount: venues.length,
      dayCount: daySet.size,
      chairsDetected: dedupedSessions.filter((s) => Boolean(s.chair)).length,
      speakersDetected: dedupedSessions.filter((s) => Boolean(s.speaker)).length,
    },
    warnings,
  };
}

/** Converts extracted PDF/text lines into clean `Start-End | Title | Venue | Speaker | Chair` lines. */
export function normalizeScheduleLines(rawText: string): string {
  const result = parseScheduleText(rawText);
  if (result.sessions.length === 0) {
    return rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .slice(0, 40)
      .join('\n');
  }

  const out: string[] = [];
  let lastDay: number | null = null;
  for (const s of result.sessions) {
    if (result.dayLabels[s.day] && s.day !== lastDay) {
      out.push(result.dayLabels[s.day]!);
      lastDay = s.day;
    }
    const cols = [`${s.start}-${s.end}`, s.title, s.venue];
    if (s.speaker || s.chair) cols.push(s.speaker ?? '');
    if (s.chair) cols.push(`Chair: ${s.chair}`);
    out.push(cols.join(' | '));
  }
  for (const p of result.posters) {
    out.push(`${p.board} | ${p.title} | ${p.presenter} | ${p.college} | ${p.track}`);
  }
  return out.slice(0, 120).join('\n');
}
