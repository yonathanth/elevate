import { addDays } from '../common/gym-time';

/** How someone is doing, for colouring: good (green), fair (yellow), poor (red). */
export type Level = 'good' | 'fair' | 'poor';

/** Mon–Sat, unless their pay setup says which days they work. ISO weekdays, 1 = Monday. */
export const DEFAULT_WORK_DAYS = [1, 2, 3, 4, 5, 6];
/** New members a sales person should bring in 30 days until an admin sets it. */
export const DEFAULT_SALES_TARGET = 10;

export interface Attendance {
  /** Distinct days they checked in */
  present: number;
  /** Work days that have passed (today counts once they check in) */
  expected: number;
  missed: number;
  /** Share of expected work days they came, 0-100; null when none were expected */
  rate: number | null;
  level: Level | null;
}

function isoWeekday(day: string): number {
  return ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
}

/** `from`..`to` inclusive; `since` is the first day they could have come. */
export function attendance(
  daysIn: ReadonlySet<string>,
  workDays: readonly number[],
  { from, to, since, today }: { from: string; to: string; since: string; today: string },
): Attendance {
  let expected = 0;
  let missed = 0;
  const end = to < today ? to : today;
  for (let day = from > since ? from : since; day <= end; day = addDays(day, 1)) {
    if (!workDays.includes(isoWeekday(day))) continue;
    const came = daysIn.has(day);
    if (day === today && !came) continue;
    expected++;
    if (!came) missed++;
  }
  const rate = expected ? Math.round(((expected - missed) / expected) * 100) : null;
  return {
    present: daysIn.size,
    expected,
    missed,
    rate,
    level: rate == null ? null : rate >= 90 ? 'good' : rate >= 70 ? 'fair' : 'poor',
  };
}

/** Members brought in against the 30-day target scaled to the days looked at. */
export function salesLevel(joined: number, target30: number, days: number): Level {
  const wanted = (target30 * days) / 30;
  return joined >= wanted ? 'good' : joined >= wanted / 2 ? 'fair' : 'poor';
}

export function isSalesRole(role: string | null): boolean {
  return /\bsales/i.test(role ?? '');
}
