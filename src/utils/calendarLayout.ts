import type { ConferenceSession } from '../data/conferenceData';

export const CALENDAR_HOURS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];
export const CALENDAR_HOUR_HEIGHT = 96;
export const CALENDAR_DAY_START_MINS = 8 * 60;

export const CALENDAR_DAY_TITLES = [
  'Wed 9 Dec (Day 0)',
  'Thu 10 Dec (Day 1)',
  'Fri 11 Dec (Day 2)',
  'Sat 12 Dec (Day 3)',
  'Sun 13 Dec (Day 4)',
] as const;

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (Number.isNaN(h) ? 9 : h) * 60 + (Number.isNaN(m) ? 0 : m);
};

export const addMinutes = (hhmm: string, mins: number) => {
  const [h, m] = hhmm.split(':').map(Number);
  const total = h * 60 + m + mins;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

export interface PositionedSession {
  session: ConferenceSession;
  top: number;
  height: number;
  col: number;
  totalCols: number;
}

export const layoutDayTimeline = (daySessions: ConferenceSession[]): PositionedSession[] => {
  const sorted = [...daySessions].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  const colEnds: number[] = [];
  const items: { session: ConferenceSession; startM: number; endM: number; col: number }[] = [];

  for (const s of sorted) {
    const startM = Math.max(CALENDAR_DAY_START_MINS, toMinutes(s.start));
    const endM = Math.max(startM + 30, toMinutes(s.end));
    let col = colEnds.findIndex((end) => end <= startM);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(endM);
    } else {
      colEnds[col] = endM;
    }
    items.push({ session: s, startM, endM, col });
  }

  return items.map((it) => {
    const overlapping = items.filter((other) => other.startM < it.endM && other.endM > it.startM);
    const maxCol = Math.max(...overlapping.map((o) => o.col), 0) + 1;
    const top = ((it.startM - CALENDAR_DAY_START_MINS) / 60) * CALENDAR_HOUR_HEIGHT + 2;
    const height = Math.max(40, ((it.endM - it.startM) / 60) * CALENDAR_HOUR_HEIGHT - 4);
    return {
      session: it.session,
      top,
      height,
      col: it.col,
      totalCols: maxCol,
    };
  });
};
