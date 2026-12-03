import { gymTodayLocal } from '@/lib/dates';

/**
 * Date-range presets shared by every filter dialog, so "This month" means the same
 * thing on every page. Days are the gym's (Africa/Addis_Ababa), as YYYY-MM-DD.
 */
export type PeriodKey = 'today' | 'week' | 'month' | 'year' | '7d' | '30d' | '90d' | 'all' | 'custom';

export const PERIOD_LABELS: Record<Exclude<PeriodKey, 'custom'>, string> = {
  today: 'Today',
  week: 'This week',
  month: 'This month',
  year: 'This year',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  all: 'All time',
};

export interface Period {
  key: PeriodKey;
  /** YYYY-MM-DD or '' for open-ended. */
  from: string;
  to: string;
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The dates a preset covers today; 'all' and 'custom' are open-ended here. */
export function periodRange(key: PeriodKey): { from: string; to: string } {
  const today = gymTodayLocal();
  const back = (n: number) => ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n));
  switch (key) {
    case 'today':
      return { from: ymd(today), to: ymd(today) };
    case 'week': {
      const monday = (today.getDay() + 6) % 7;
      return { from: back(monday), to: ymd(today) };
    }
    case 'month':
      return { from: ymd(new Date(today.getFullYear(), today.getMonth(), 1)), to: ymd(today) };
    case 'year':
      return { from: ymd(new Date(today.getFullYear(), 0, 1)), to: ymd(today) };
    case '7d':
      return { from: back(6), to: ymd(today) };
    case '30d':
      return { from: back(29), to: ymd(today) };
    case '90d':
      return { from: back(89), to: ymd(today) };
    default:
      return { from: '', to: '' };
  }
}

export function period(key: PeriodKey): Period {
  return { key, ...periodRange(key) };
}

/** "3 Nov 2026" from YYYY-MM-DD, without timezone surprises. */
export function formatDay(d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-GB', opts);
}

/** What a period reads as on a chip: the preset's name, or its dates. */
export function periodLabel(p: Period): string {
  if (p.key !== 'custom') return PERIOD_LABELS[p.key];
  if (p.from && p.to) return p.from === p.to ? formatDay(p.from) : `${formatDay(p.from)} – ${formatDay(p.to)}`;
  if (p.from) return `From ${formatDay(p.from)}`;
  if (p.to) return `Until ${formatDay(p.to)}`;
  return PERIOD_LABELS.all;
}

export function isOpenPeriod(p: Period): boolean {
  return !p.from && !p.to;
}

export function periodInvalid(p: Period): boolean {
  return !!p.from && !!p.to && p.from > p.to;
}
