import { describe, expect, it } from 'vitest';
import { mergeStays, parseStayDate, rowsToStays } from './stayImport';
import { stayPhase, type StayAssignment } from '../data/conferenceData';

describe('stay import', () => {
  it('reads guests, dates and works out nights', () => {
    const { items, skipped } = rowsToStays([
      ['Guest', 'Email', 'Guest house', 'Room', 'Check-in', 'Check-out'],
      ['Asha', 'a@x.in', 'Guest House A', '204', '09/12/2026', '13/12/2026'],
      ['No email', '', 'GH', '1', '', ''],
    ]);
    expect(skipped).toBe(1);
    expect(items[0]).toMatchObject({ attendeeName: 'Asha', venue: 'Guest House A', room: '204', checkIn: '9 Dec 2026', checkOut: '13 Dec 2026', nights: 4 });
  });

  it('parses day-first and ISO dates', () => {
    expect(parseStayDate('2026-12-09')?.getUTCDate()).toBe(9);
    expect(parseStayDate('10/12/2026')?.getUTCMonth()).toBe(11);
  });

  it('keeps check-in progress when a sheet is uploaded again', () => {
    const prev: StayAssignment[] = [{ id: 's1', attendeeName: 'Asha', attendeeEmail: 'a@x.in', venue: 'Old', room: '1', checkIn: '9 Dec 2026', checkOut: '10 Dec 2026', nights: 1, status: 'Checked in' }];
    const r = mergeStays(prev, [{ attendeeName: 'Asha', attendeeEmail: 'a@x.in', venue: 'New', room: '2', checkIn: '9 Dec 2026', checkOut: '12 Dec 2026', nights: 3 }]);
    expect(r.updated).toBe(1);
    expect(r.next[0]).toMatchObject({ venue: 'New', nights: 3, status: 'Checked in' });
  });

  it('describes where a guest is in their stay', () => {
    const base: StayAssignment = { id: 's', attendeeName: 'A', attendeeEmail: 'a@x.in', venue: '', room: '', checkIn: '', checkOut: '', nights: 1, status: 'Assigned' };
    expect(stayPhase(base)).toBe('Not arrived');
    expect(stayPhase({ ...base, status: 'Checked in' })).toBe('Checked in');
    expect(stayPhase({ ...base, status: 'Checked in', checkedOut: true })).toBe('Checked out');
  });
});
