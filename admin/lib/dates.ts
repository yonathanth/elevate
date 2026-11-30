/**
 * The gym's timezone. Every timestamp is shown as the gym sees it, whatever timezone
 * the viewer's device is set to: a PC left on a US zone would otherwise show a
 * subscription starting at midnight UTC as the day before.
 */
export const GYM_TZ = 'Africa/Addis_Ababa';

/** A moment as its calendar day in the gym, YYYY-MM-DD. */
export function gymDateKey(date: Date | string | number = new Date()): string {
  const d = date instanceof Date ? date : new Date(date);
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: GYM_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/** Today in the gym, YYYY-MM-DD. */
export function gymToday(): string {
  return gymDateKey(new Date());
}

/**
 * Today in the gym as a local-midnight Date, for code that does calendar arithmetic
 * with local getters (week and month starts) and then formats with them again.
 */
export function gymTodayLocal(): Date {
  const [y, m, d] = gymToday().split('-').map(Number);
  return new Date(y, m - 1, d);
}
