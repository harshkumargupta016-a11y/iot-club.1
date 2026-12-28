const IST_OFFSET_MS = 330 * 60 * 1000;

/** Formats an ISO timestamp for `<input type="datetime-local">`. */
export function toLocalDateTimeInput(iso: string | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Converts a `<input type="datetime-local">` value to an ISO-8601 UTC string. */
export function fromLocalDateTimeInput(val: string): string {
  return new Date(val).toISOString();
}

/**
 * Formats a UTC ISO timestamp as `YYYY-MM-DDTHH:mm` in IST (`Asia/Kolkata`, +05:30)
 * for `<input type="datetime-local">`.
 */
export function toIstDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}T${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}`;
}

/**
 * Converts an IST (`Asia/Kolkata`, +05:30) `<input type="datetime-local">` value
 * (`YYYY-MM-DDTHH:mm`) to a UTC ISO-8601 string.
 */
export function fromIstDateTimeInput(val: string): string | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const normalized = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
  const parsed = new Date(`${normalized}+05:30`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}
