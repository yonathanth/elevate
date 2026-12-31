'use client';

import { useMemo, useState } from 'react';
import type { Level, StaffOverviewRow } from '@/lib/api';
import DataTable, { type Column } from '@/components/admin/DataTable';
import StatsCard from '@/components/admin/StatsCard';
import Icon from '@/components/ui/Icon';
import { ResultCount, SearchField } from '@/components/ui/Modal';
import DailyLog from './DailyLog';
import { LevelPill } from './levels';
import { field, matches, roleOf, StaffName, type StaffTabProps } from './shared';

const minutesClock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** How often each person came over the period, and the check-ins of any one day. */
export default function AttendanceTab({ data, onOpen }: StaffTabProps) {
  const [level, setLevel] = useState<Level | null>(null);
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'name' | 'lowest'>('lowest');

  const working = useMemo(() => (data?.staff ?? []).filter((s) => s.active), [data]);
  const roles = useMemo(() => [...new Set(working.map(roleOf))].sort(), [working]);
  const shown = working.filter((s) => (!level || s.attendance.level === level) && (!role || roleOf(s) === role) && matches(s, search));
  // The API sends them by name.
  if (sort === 'lowest') shown.sort((a, b) => (a.attendance.rate ?? 101) - (b.attendance.rate ?? 101));
  const count = (l: Level) => (data ? working.filter((s) => s.attendance.level === l).length : '—');
  const pick = (l: Level) => setLevel(level === l ? null : l);

  const columns: Column<StaffOverviewRow>[] = [
    { key: 'staff', header: 'Staff', render: (s) => <StaffName person={s} /> },
    {
      key: 'came',
      header: 'Days came',
      render: ({ attendance: a }) =>
        a.rate == null ? (
          <span className="text-white/35">No work days</span>
        ) : (
          <LevelPill level={a.level}>
            {a.expected - a.missed} of {a.expected} days · {a.rate}%
          </LevelPill>
        ),
    },
    {
      key: 'missed',
      header: 'Days missed',
      render: ({ attendance: a }) => <span className="tabular-nums">{a.rate == null ? '—' : a.missed}</span>,
    },
    {
      key: 'usual',
      header: 'Usually comes in at',
      className: 'hidden md:table-cell',
      render: (s) => <span className="tabular-nums">{s.usualIn == null ? '—' : minutesClock(s.usualIn)}</span>,
    },
    { key: 'open', header: '', className: 'w-10', render: () => <Icon name="chevron_right" className="text-white/40" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatsCard
          title="Good attendance"
          value={count('good')}
          subtitle="Came 90% of work days or more"
          icon="check_circle"
          color="green"
          active={level === 'good'}
          onClick={() => pick('good')}
        />
        <StatsCard
          title="Missed some days"
          value={count('fair')}
          subtitle="Came 70 to 89% of work days"
          icon="schedule"
          color="orange"
          active={level === 'fair'}
          onClick={() => pick('fair')}
        />
        <StatsCard
          title="Missed many days"
          value={count('poor')}
          subtitle="Came under 70% of work days"
          icon="event_busy"
          color="red"
          active={level === 'poor'}
          onClick={() => pick('poor')}
        />
      </div>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <SearchField value={search} onChange={setSearch} placeholder="Search name" />
          <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className={field}>
            <option value="">Every role</option>
            {roles.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as 'name' | 'lowest')} className={field}>
            <option value="lowest">Lowest attendance first</option>
            <option value="name">By name</option>
          </select>
          <ResultCount total={data ? shown.length : undefined} noun={['person', 'people']} />
        </div>
        <DataTable<StaffOverviewRow>
          columns={columns}
          data={shown}
          keyExtractor={(s) => s.id}
          isLoading={!data}
          emptyMessage="Nobody matches"
          onRowClick={onOpen}
        />
        <p className="text-white/45 text-xs">
          Click a person to see each day&apos;s check-ins. Work days are Monday to Saturday unless Payroll says otherwise. Today counts once
          they check in.
        </p>
      </div>
      <DailyLog />
    </div>
  );
}
