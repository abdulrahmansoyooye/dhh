const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// True only for a real calendar date written as YYYY-MM-DD. "2026-02-31" is rejected.
export function isRealDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

// A lecture is recorded now, not years ago and not in the future. The small allowance for the
// future covers phones whose local date is ahead of the server's date.
export function isPlausibleRecordingDate(value: string, now: Date = new Date()): boolean {
  if (!isRealDate(value)) return false;
  const day = new Date(`${value}T00:00:00Z`).getTime();
  const earliest = new Date('2000-01-01T00:00:00Z').getTime();
  const latest = now.getTime() + 2 * 24 * 60 * 60 * 1000;
  return day >= earliest && day <= latest;
}
