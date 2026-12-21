import { describe, expect, it } from 'vitest';
import { volunteerAccess, type RoleInvite } from './conferenceData';

const invite = (permissions?: RoleInvite['permissions']): RoleInvite => ({
  id: 'i', email: 'v@x.in', role: 'volunteer', boothOrChannel: 'Group', status: 'Accepted', inviteLink: '', permissions,
});

describe('volunteerAccess', () => {
  it('gives only what the organiser ticked', () => {
    const a = volunteerAccess(invite({ programme: true, idCards: false, stays: false }), 'selected');
    expect(a).toEqual({ programme: true, idCards: false, stays: false, transport: false, nearby: false });
  });

  it('opens the ID card desk to everyone when the organiser chooses so', () => {
    const a = volunteerAccess(invite({ programme: false, idCards: false, stays: false }), 'everyone');
    expect(a.idCards).toBe(true);
    expect(a.stays).toBe(false);
  });

  it('keeps desk access for invites saved before permissions existed', () => {
    const a = volunteerAccess(invite(undefined), 'selected');
    expect(a).toEqual({ programme: false, idCards: true, stays: true, transport: false, nearby: false });
  });
});
