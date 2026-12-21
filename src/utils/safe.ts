export const MAX_SHEET_BYTES = 5 * 1024 * 1024;
export const MAX_PDF_BYTES = 15 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

/** Reject oversized uploads before they are read into memory. */
export const assertUploadSize = (file: File, maxBytes: number) => {
  if (file.size > maxBytes) throw new Error(`That file is larger than ${Math.round(maxBytes / 1048576)} MB.`);
};

/** Only plain web links may be opened from organiser-entered text. Blocks javascript: and similar. */
export const safeUrl = (url?: string): string | undefined => {
  const v = (url ?? '').trim();
  return /^https?:\/\//i.test(v) ? v : undefined;
};

/** One CSV cell. Quotes are escaped, and a leading = + - @ is neutralised so Excel never runs it as a formula. */
export const csvCell = (value: unknown): string => {
  let v = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return `"${v.replace(/"/g, '""')}"`;
};
