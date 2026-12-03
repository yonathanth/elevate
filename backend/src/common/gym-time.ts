/**
 * Calendar days as the gym lives them. Timestamps are stored in UTC, but "today",
 * "this month" and a date filter mean the gym's days (APP_TIMEZONE, Africa/Addis_Ababa
 * by default): a check-in at 01:30 on the 3rd in Addis is on the 3rd, although it is
 * still the 2nd in UTC. Every date boundary in the API goes through here so pages agree
 * with each other and with the desktop.
 */
export function gymTimeZone(): string {
  return process.env.APP_TIMEZONE || 'Africa/Addis_Ababa';
}

/** How far the zone is ahead of UTC at `at`, in ms. */
function offsetMs(at: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return (
    Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour'),
      get('minute'),
      get('second'),
    ) - at.getTime()
  );
}

/** The gym's calendar day of a moment, YYYY-MM-DD. */
export function gymDay(at: Date = new Date(), tz = gymTimeZone()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

/** YYYY-MM-DD plus n days. Accepts a longer ISO string and uses its date part. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** The instant a gym day starts (its local midnight), as a UTC Date. */
export function gymDayStart(day: string, tz = gymTimeZone()): Date {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d);
  // Two passes settle the offset even on a day the zone changes its offset.
  const first = utcMidnight - offsetMs(new Date(utcMidnight), tz);
  return new Date(utcMidnight - offsetMs(new Date(first), tz));
}

/** [start, end) instants covering gym days from..to inclusive; either may be open. */
export function gymDayRange(
  from?: string,
  to?: string,
): { start?: Date; end?: Date } {
  return {
    start: from ? gymDayStart(from) : undefined,
    end: to ? gymDayStart(addDays(to, 1)) : undefined,
  };
}

/** Start of the gym's current month, or `monthsBack` months before it. */
export function gymMonthStart(monthsBack = 0, now: Date = new Date()): Date {
  const [y, m] = gymDay(now).split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 - monthsBack, 1))
    .toISOString()
    .slice(0, 10);
  return gymDayStart(first);
}
