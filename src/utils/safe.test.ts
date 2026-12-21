import { describe, expect, it } from 'vitest';
import { csvCell, safeUrl } from './safe';

describe('safeUrl', () => {
  it('allows web links only', () => {
    expect(safeUrl('https://maps.google.com/?q=iith')).toBe('https://maps.google.com/?q=iith');
    expect(safeUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeUrl('')).toBeUndefined();
    expect(safeUrl(undefined)).toBeUndefined();
  });
});

describe('csvCell', () => {
  it('quotes values and escapes quotes', () => {
    expect(csvCell('He said "hi"')).toBe('"He said ""hi"""');
  });
  it('neutralises spreadsheet formulas', () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(csvCell('+91 90000 00001')).toBe('"\'+91 90000 00001"');
  });
  it('handles empty values', () => {
    expect(csvCell(undefined)).toBe('""');
  });
});
