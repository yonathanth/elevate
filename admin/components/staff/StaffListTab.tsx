'use client';

import { useMemo, useState } from 'react';
import type { StaffOverviewRow } from '@/lib/api';
import DataTable, { type Column } from '@/components/admin/DataTable';
import StatsCard from '@/components/admin/StatsCard';
import Icon from '@/components/ui/Icon';
import { Chip, ResultCount, SearchField } from '@/components/ui/Modal';
import { useAuth } from '@/contexts/AuthContext';
import { clock } from './ScanRows';
import { matches, roleOf, StaffName, type StaffTabProps } from './shared';

type Card = 'all' | 'in' | 'out';
const CARDS: Record<Card, (s: StaffOverviewRow) => boolean> = {
  all: () => true,
  in: (s) => s.active && !!s.today,
  out: (s) => s.active && !s.today,
};

/** Who works here, and who is in right now. */
export default function StaffListTab({ data, onOpen }: StaffTabProps) {
  // Staff phone numbers need staff.contact.view; the API strips them too.
  const showPhones = useAuth().can('staff.contact.view');
  const [card, setCard] = useState<Card>('all');
  const [role, setRole] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showLeft, setShowLeft] = useState(false);

  const everyone = useMemo(() => data?.staff ?? [], [data]);
  const working = useMemo(() => everyone.filter((s) => s.active), [everyone]);
  const pool = showLeft ? everyone : working;
  const roles = useMemo(() => {
    const n = new Map<string, number>();
    for (const s of pool) n.set(roleOf(s), (n.get(roleOf(s)) ?? 0) + 1);
    return [...n].sort(([a], [b]) => a.localeCompare(b));
  }, [pool]);
  const shown = pool.filter((s) => CARDS[card](s) && (role == null || roleOf(s) === role) && matches(s, search));
  const left = everyone.length - working.length;
  const count = (c: Card) => (data ? working.filter(CARDS[c]).length : '—');

  const columns: Column<StaffOverviewRow>[] = [
    { key: 'staff', header: 'Staff', render: (s) => <StaffName person={s} /> },
    {
      key: 'today',
      header: 'Today',
      render: (s) =>
        s.today ? (
          <span className="tabular-nums whitespace-nowrap">Came in at {clock(s.today.first)}</span>
        ) : (
          <span className="text-white/35">{s.active ? 'Not in yet' : '—'}</span>
        ),
    },
    ...(showPhones ? [{ key: 'phone', header: 'Phone', render: (s: StaffOverviewRow) => s.phoneNumber ?? '—' }] : []),
    { key: 'open', header: '', className: 'w-10', render: () => <Icon name="chevron_right" className="text-white/40" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatsCard title="All staff" value={count('all')} icon="group" color="primary" active={card === 'all'} onClick={() => setCard('all')} />
        <StatsCard title="In today" value={count('in')} icon="login" color="green" active={card === 'in'} onClick={() => setCard('in')} />
        <StatsCard title="Not in yet today" value={count('out')} icon="schedule" color="blue" active={card === 'out'} onClick={() => setCard('out')} />
      </div>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <SearchField value={search} onChange={setSearch} placeholder="Search name, phone or role" />
          <ResultCount total={data ? shown.length : undefined} noun={['person', 'people']} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip on={role == null} onClick={() => setRole(null)}>
            Every role
          </Chip>
          {roles.map(([r, n]) => (
            <Chip key={r} on={role === r} onClick={() => setRole(role === r ? null : r)}>
              {r} <span className="opacity-60 tabular-nums">{n}</span>
            </Chip>
          ))}
          {left > 0 && (
            <label className="ml-2 inline-flex items-center gap-2 text-white/60 text-sm">
              <input type="checkbox" checked={showLeft} onChange={(e) => setShowLeft(e.target.checked)} className="accent-primary" />
              Show inactive staff ({left})
            </label>
          )}
        </div>
        <DataTable<StaffOverviewRow>
          columns={columns}
          data={shown}
          keyExtractor={(s) => s.id}
          isLoading={!data}
          emptyMessage="Nobody matches"
          onRowClick={onOpen}
        />
      </div>
    </div>
  );
}
