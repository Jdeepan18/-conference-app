/** Match a scanned value (pass ID, e-mail or internal id) against a list of attendees. */
export function matchAttendee<T extends { id: string; passId: string; email: string }>(raw: string, list: T[]): T | undefined {
  const v = raw.trim().toLowerCase();
  if (!v) return undefined;
  return list.find(
    (a) =>
      a.passId.toLowerCase() === v ||
      a.id.toLowerCase() === v ||
      a.email.toLowerCase() === v ||
      v.includes(a.passId.toLowerCase()) ||
      (a.email && v.includes(a.email.toLowerCase()))
  );
}
