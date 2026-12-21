import { describe, expect, it } from 'vitest';
import { mergeExhibitors, parseCsvRows, rowsToExhibitors } from './exhibitorImport';
import type { RoleInvite } from '../data/conferenceData';

describe('exhibitor import', () => {
  it('reads a sheet with headers in any column order', () => {
    const rows = parseCsvRows('Booth,Email,Company\nE-1,a@x.com,Alpha\nE-2,not-an-email,Beta\n');
    const { items, skipped } = rowsToExhibitors(rows);
    expect(items).toEqual([{ name: 'Alpha', email: 'a@x.com', booth: 'E-1', phone: undefined }]);
    expect(skipped).toBe(1);
  });

  it('reads a sheet with no header as company, email, booth', () => {
    const { items } = rowsToExhibitors([['Gamma', 'g@x.com', 'E-9']]);
    expect(items[0]).toMatchObject({ name: 'Gamma', email: 'g@x.com', booth: 'E-9' });
  });

  it('updates an existing exhibitor by email and adds new ones', () => {
    const existing: RoleInvite[] = [{ id: 'i1', email: 'a@x.com', role: 'exhibitor', boothOrChannel: 'Booth to be allotted', status: 'Accepted', inviteLink: '' }];
    const r = mergeExhibitors(existing, [
      { name: 'Alpha', email: 'a@x.com', booth: 'E-1' },
      { name: 'Delta', email: 'd@x.com', booth: 'E-4' },
    ]);
    expect(r.added).toBe(1);
    expect(r.updated).toBe(1);
    expect(r.next[0].boothNumber).toBe('E-1');
    expect(r.next[1].role).toBe('exhibitor');
  });
});
