import type { StayAssignment } from '../data/conferenceData';

export interface ImportedStay {
  attendeeName: string;
  attendeeEmail: string;
  contactPhone?: string;
  venue: string;
  room: string;
  checkIn: string;
  checkOut: string;
  nights: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const parseStayDate = (raw: string): Date | null => {
  const v = raw.trim();
  if (!v) return null;
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); // day first, as used in India
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  // "9 Dec 2026" / "9 December 2026": parsed by hand because Date.parse differs between browsers
  m = v.match(/^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\.?,?\s+(\d{4})$/);
  if (m) {
    const mon = MONTHS.findIndex((x) => x.toLowerCase() === m![2].toLowerCase());
    if (mon >= 0) return new Date(Date.UTC(+m[3], mon, +m[1]));
  }
  const t = Date.parse(v);
  if (Number.isNaN(t)) return null;
  const d = new Date(t);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};

export const formatStayDate = (d: Date) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;

const find = (header: string[], words: string[]) =>
  header.findIndex((h) => words.some((w) => h.toLowerCase().includes(w)));

/** Rows (with a header row) to stays. Needs at least a guest name and e-mail. */
export const rowsToStays = (rows: string[][]): { items: ImportedStay[]; skipped: number } => {
  if (rows.length < 2) return { items: [], skipped: 0 };
  const h = rows[0];
  const iName = find(h, ['guest', 'name']);
  const iEmail = find(h, ['email', 'mail']);
  const iPhone = find(h, ['phone', 'mobile', 'contact']);
  const iVenue = find(h, ['venue', 'hotel', 'guest house', 'guesthouse', 'hostel', 'stay', 'accommodation']);
  const iRoom = find(h, ['room']);
  const iIn = find(h, ['check-in', 'check in', 'checkin', 'arrival', 'from']);
  const iOut = find(h, ['check-out', 'check out', 'checkout', 'departure', 'to']);
  const iNights = find(h, ['night']);
  const items: ImportedStay[] = [];
  let skipped = 0;
  for (const r of rows.slice(1)) {
    const email = (r[iEmail] ?? '').trim().toLowerCase();
    const name = (iName >= 0 ? r[iName] : '')?.trim();
    if (iEmail < 0 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) {
      skipped += 1;
      continue;
    }
    const inD = iIn >= 0 ? parseStayDate(r[iIn] ?? '') : null;
    let outD = iOut >= 0 ? parseStayDate(r[iOut] ?? '') : null;
    const givenNights = iNights >= 0 ? Number((r[iNights] ?? '').replace(/[^\d]/g, '')) : 0;
    if (inD && !outD && givenNights > 0) outD = new Date(inD.getTime() + givenNights * 86400000);
    const nights = inD && outD ? Math.max(1, Math.round((outD.getTime() - inD.getTime()) / 86400000)) : givenNights || 1;
    items.push({
      attendeeName: name,
      attendeeEmail: email,
      contactPhone: iPhone >= 0 ? (r[iPhone] ?? '').trim() || undefined : undefined,
      venue: iVenue >= 0 ? (r[iVenue] ?? '').trim() || 'To be allotted' : 'To be allotted',
      room: iRoom >= 0 ? (r[iRoom] ?? '').trim() || 'Unassigned' : 'Unassigned',
      checkIn: inD ? formatStayDate(inD) : '',
      checkOut: outD ? formatStayDate(outD) : '',
      nights,
    });
  }
  return { items, skipped };
};

/** Same e-mail updates the booking (keeping its check-in progress); a new e-mail adds one. */
export const mergeStays = (prev: StayAssignment[], items: ImportedStay[]) => {
  let added = 0;
  let updated = 0;
  const next = [...prev];
  items.forEach((it, n) => {
    const idx = next.findIndex((s) => s.attendeeEmail.toLowerCase() === it.attendeeEmail);
    if (idx >= 0) {
      next[idx] = {
        ...next[idx],
        attendeeName: it.attendeeName,
        venue: it.venue,
        room: it.room,
        checkIn: it.checkIn || next[idx].checkIn,
        checkOut: it.checkOut || next[idx].checkOut,
        nights: it.nights,
        contactPhone: it.contactPhone ?? next[idx].contactPhone,
      };
      updated += 1;
    } else {
      next.push({
        id: `stay-${Date.now()}-${n}`,
        attendeeName: it.attendeeName,
        attendeeEmail: it.attendeeEmail,
        venue: it.venue,
        room: it.room,
        checkIn: it.checkIn,
        checkOut: it.checkOut,
        nights: it.nights,
        status: it.room === 'Unassigned' ? 'Unmapped' : 'Assigned',
        contactPhone: it.contactPhone,
      });
      added += 1;
    }
  });
  return { next, added, updated };
};
