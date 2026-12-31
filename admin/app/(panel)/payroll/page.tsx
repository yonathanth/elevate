'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { payrollApi, type Payout, type StaffPay } from '@/lib/api';
import RequireRole from '@/components/auth/RequireRole';
import StatsCard from '@/components/admin/StatsCard';
import PayForm from '@/components/payroll/PayForm';
import PayoutCard, { money } from '@/components/payroll/PayoutCard';
import PaySetupPanel from '@/components/payroll/PaySetupPanel';
import { SearchField } from '@/components/ui/Modal';
import { period } from '@/lib/periods';

type View = 'due' | 'building' | 'paid' | 'setup';

const HEADING: Record<View, { title: string; text: string }> = {
  due: { title: 'To pay', text: 'Finished pay periods. Open one, check how it was worked out, pay the person, then mark it as paid.' },
  building: { title: 'This period so far', text: 'What each person has earned up to today. It changes as attendance and payments sync, until the period ends.' },
  paid: { title: 'Paid', text: 'What was paid and when. Record the expense in the gym app too, so it counts in your finances.' },
  setup: { title: 'Pay setup', text: 'How each person is paid: a monthly amount or a day rate, plus any share of the payments they bring.' },
};

const sum = (list: Payout[]) => list.reduce((n, p) => n + (p.payment?.paidAmount ?? p.calculatedAmount), 0);

function Payroll() {
  const [data, setData] = useState<{ payouts: Payout[]; paymentMethods: string[]; staff: StaffPay[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [view, setView] = useState<View | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    // One after the other: each brings unpaid periods up to date first.
    payrollApi
      .payouts()
      .then(async (p) => ({ ...p, staff: (await payrollApi.staff()).staff }))
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Could not load payroll'));
    return () => {
      alive = false;
    };
  }, [version]);

  const groups = useMemo(() => {
    const list = data?.payouts ?? [];
    return {
      due: list.filter((p) => p.status === 'due').reverse(), // longest waiting first
      building: list.filter((p) => p.status === 'building'),
      paid: list.filter((p) => p.status === 'paid').sort((a, b) => b.payment!.paidDate.localeCompare(a.payment!.paidDate)),
    };
  }, [data]);

  const heading = (
    <div>
      <h1 className="text-white text-2xl font-bold">Payroll</h1>
      <p className="text-white/60 mt-1">What each person has earned, what is due, and what was paid</p>
    </div>
  );
  if (!data)
    return (
      <div className="space-y-6">
        {heading}
        {error ? (
          <p className="text-red-400 text-sm">
            {error}{' '}
            <button type="button" className="underline" onClick={reload}>
              Try again
            </button>
          </p>
        ) : (
          <p className="text-white/50">Loading…</p>
        )}
      </div>
    );

  const working = data.staff.filter((s) => !s.status || s.status === 'active');
  const unset = working.filter((s) => !s.setup).length;
  const onPayroll = data.staff.filter((s) => s.setup?.active).length;
  const { from } = period('30d');
  const recent = groups.paid.filter((p) => p.payment!.paidDate >= from);
  // Open on what needs doing: pay people, or set pay up when nobody is.
  const now: View = view ?? (groups.due.length ? 'due' : onPayroll ? 'building' : 'setup');
  const go = (v: View) => {
    setView(v);
    setMessage(null);
    setSearch('');
  };
  const q = search.trim().toLowerCase();
  const rows = now === 'setup' ? [] : groups[now].filter((p) => !q || p.staffName.toLowerCase().includes(q));
  const people = (n: number) => `${n} pay period${n === 1 ? '' : 's'}`;

  return (
    <div className="space-y-6">
      {heading}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="To pay"
          value={money(sum(groups.due))}
          subtitle={people(groups.due.length)}
          icon="payments"
          color="orange"
          active={now === 'due'}
          onClick={() => go('due')}
        />
        <StatsCard
          title="This period so far"
          value={money(sum(groups.building))}
          subtitle={`${groups.building.length} ${groups.building.length === 1 ? 'person' : 'people'}`}
          icon="hourglass_bottom"
          color="blue"
          active={now === 'building'}
          onClick={() => go('building')}
        />
        <StatsCard
          title="Paid in the last 30 days"
          value={money(sum(recent))}
          subtitle={people(recent.length)}
          icon="check_circle"
          color="green"
          active={now === 'paid'}
          onClick={() => go('paid')}
        />
        <StatsCard
          title="Pay setup"
          value={`${onPayroll} on payroll`}
          subtitle={unset ? `${unset} not set up yet` : 'Everyone is set up'}
          icon="settings"
          color="primary"
          active={now === 'setup'}
          onClick={() => go('setup')}
        />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-white text-lg font-semibold">{HEADING[now].title}</h2>
          <p className="text-white/50 text-sm max-w-2xl">{HEADING[now].text}</p>
        </div>
        {now !== 'setup' && groups[now].length > 5 && <SearchField value={search} onChange={setSearch} placeholder="Search name" />}
      </div>

      {error && <p className="text-red-400 text-sm">{error}</p>}
      {message && (
        <p role="status" className="text-emerald-300 text-sm">
          {message}
        </p>
      )}

      {now === 'setup' ? (
        <PaySetupPanel onSaved={reload} />
      ) : rows.length === 0 ? (
        <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter p-8 text-center text-white/50">
          {q ? (
            'Nobody matches.'
          ) : now === 'due' ? (
            'Nobody is waiting to be paid.'
          ) : now === 'paid' ? (
            'Nothing has been marked as paid yet.'
          ) : (
            <>
              Nobody is on payroll yet.{' '}
              <button type="button" onClick={() => go('setup')} className="text-primary hover:underline">
                Set up pay
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((p) => (
            <PayoutCard key={`${p.id}-${p.status}-${p.payment?.paidAt ?? ''}`} payout={p} showName>
              {p.status !== 'building' && (
                <PayForm
                  payout={p}
                  methods={data.paymentMethods}
                  onDone={(m) => {
                    setMessage(m);
                    reload();
                  }}
                />
              )}
            </PayoutCard>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PayrollPage() {
  return (
    <RequireRole roles={['admin']} permission="payroll.manage">
      <Payroll />
    </RequireRole>
  );
}
