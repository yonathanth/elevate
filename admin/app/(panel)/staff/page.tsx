'use client';

import { useCallback, useEffect, useState } from 'react';
import { staffApi, type StaffOverview, type StaffOverviewRow } from '@/lib/api';
import AttendanceTab from '@/components/staff/AttendanceTab';
import SalesTab from '@/components/staff/SalesTab';
import { PeriodBar } from '@/components/staff/shared';
import StaffDetailModal from '@/components/staff/StaffDetailModal';
import StaffListTab from '@/components/staff/StaffListTab';
import { period, periodInvalid, type Period } from '@/lib/periods';

type Tab = 'staff' | 'attendance' | 'sales';

const TABS: { id: Tab; label: string; about: string; period?: string }[] = [
  { id: 'staff', label: 'Staff', about: 'Everyone who works here, and who is in today' },
  { id: 'attendance', label: 'Attendance', about: 'How often each person came to work', period: 'Show attendance for' },
  { id: 'sales', label: 'Sales', about: 'The members and prospects each person brought in', period: 'Show people brought in during' },
];

export default function StaffPage() {
  const [tab, setTab] = useState<Tab>('staff');
  const [span, setSpan] = useState<Period>(() => period('30d'));
  const [data, setData] = useState<StaffOverview | null>(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState<StaffOverviewRow | null>(null);
  const closeDetail = useCallback(() => setOpen(null), []);
  const reload = () => setVersion((v) => v + 1);

  const { from, to } = span;
  const ready = !!from && !!to && !periodInvalid(span);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    staffApi
      .overview(from, to)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(false);
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [from, to, ready, version]);

  const current = TABS.find((t) => t.id === tab)!;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-white text-2xl font-bold">Staff</h1>
        <p className="text-white/60 mt-1">{current.about}</p>
      </div>

      <div role="tablist" aria-label="Staff sections" className="flex border-b border-surface-dark-lighter">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px border-b-2 px-4 sm:px-6 py-3 text-sm font-medium transition-colors ${
              tab === t.id ? 'border-primary text-primary' : 'border-transparent text-white/60 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {current.period && <PeriodBar label={current.period} value={span} onChange={setSpan} />}

      {error && (
        <p className="text-red-400 text-sm">
          Could not load staff{current.period && ' for these days (at most a year at a time)'}.{' '}
          <button type="button" className="underline" onClick={reload}>
            Try again
          </button>
        </p>
      )}

      {(data || !error) && (
        <>
          {tab === 'staff' && <StaffListTab data={data} onOpen={setOpen} />}
          {tab === 'attendance' && <AttendanceTab data={data} onOpen={setOpen} />}
          {tab === 'sales' && <SalesTab data={data} onOpen={setOpen} onTargetSaved={reload} />}
        </>
      )}

      {open && data && (
        <StaffDetailModal
          person={open}
          startOn={tab === 'sales' ? 'brought' : 'attendance'}
          from={data.from}
          to={data.to}
          salesTarget={data.salesTarget}
          onClose={closeDetail}
        />
      )}
    </div>
  );
}
