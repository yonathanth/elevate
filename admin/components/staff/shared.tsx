import type { StaffOverview, StaffOverviewRow } from '@/lib/api';
import { Chip, DateRangeInputs } from '@/components/ui/Modal';
import { formatDay, period, periodLabel, type Period } from '@/lib/periods';

export const field =
  'h-10 px-3 bg-surface-dark-lighter border border-surface-dark-lighter rounded-lg text-white text-sm focus:outline-none focus:border-primary/50';

/** What every tab of the Staff page is given. */
export interface StaffTabProps {
  data: StaffOverview | null;
  onOpen: (person: StaffOverviewRow) => void;
}

export const roleOf = (s: StaffOverviewRow) => s.role ?? 'No role';

export function matches(s: StaffOverviewRow, search: string): boolean {
  const q = search.trim().toLowerCase();
  return !q || [s.fullName, s.role, s.phoneNumber].some((v) => v?.toLowerCase().includes(q));
}

export function StaffName({ person }: { person: StaffOverviewRow }) {
  return (
    <div>
      <p className="text-white font-medium">{person.fullName}</p>
      <p className="text-white/40 text-xs">
        {roleOf(person)}
        {!person.active && ` · ${person.status}`}
      </p>
    </div>
  );
}

/** The dates a tab counts over, saying what is being counted. */
export function PeriodBar({ label, value, onChange }: { label: string; value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-white text-sm font-medium">{label}</p>
        <div className="flex flex-wrap gap-1.5">
          {(['7d', '30d'] as const).map((k) => (
            <Chip key={k} on={value.key === k} onClick={() => onChange(period(k))}>
              {periodLabel(period(k))}
            </Chip>
          ))}
          <Chip on={value.key === 'custom'} onClick={() => onChange({ ...value, key: 'custom' })}>
            Choose dates
          </Chip>
        </div>
        {value.key !== 'custom' && (
          <p className="text-white/45 text-sm">
            {formatDay(value.from)} to {formatDay(value.to)}
          </p>
        )}
      </div>
      {value.key === 'custom' && (
        <DateRangeInputs from={value.from} to={value.to} onChange={(from, to) => onChange({ key: 'custom', from, to })} />
      )}
    </div>
  );
}
