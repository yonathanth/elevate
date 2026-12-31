'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  potentialCustomersApi,
  type Prospect,
  type ProspectPage,
  type ProspectSource,
  type ProspectStatus,
} from '@/lib/api';
import GroupsTab from '@/components/prospects/GroupsTab';
import { STATUS_LABEL, STATUS_STYLE } from '@/components/prospects/status';
import DataTable, { Pagination, type Column } from '@/components/admin/DataTable';
import StatsCard from '@/components/admin/StatsCard';
import Icon from '@/components/ui/Icon';
import { GYM_TZ } from '@/lib/dates';
import Modal, {
  ActiveChip,
  ClearAll,
  FilterFooter,
  FiltersButton,
  ResultCount,
  SearchField,
  SingleChoice,
  useDebounced,
  useLiveCount,
} from '@/components/ui/Modal';

const PAGE_SIZE = 10;

const SOURCE_LABEL: Record<ProspectSource, string> = { website: 'Website sign-up', gym: 'Added at the gym' };

/** What the dialog sets; status is set by the cards. */
interface MoreFilters {
  source: ProspectSource | null;
  broughtBy: number | null;
}
const NONE: MoreFilters = { source: null, broughtBy: null };

const TABS = [
  ['people', 'People'],
  ['groups', 'Groups'],
] as const;

export default function PotentialCustomersPage() {
  const [tab, setTab] = useState<'people' | 'groups'>('people');
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-white text-2xl font-bold">Potential Customers</h1>
        <p className="text-white/60 mt-1">Website sign-ups and people reception noted, with who brought them</p>
      </div>
      <nav className="flex gap-6 border-b border-surface-dark-lighter">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-current={tab === key ? 'page' : undefined}
            className={`-mb-px border-b-2 pb-3 text-sm font-medium transition-colors ${
              tab === key ? 'border-primary text-primary' : 'border-transparent text-white/60 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === 'people' ? <PeopleTab /> : <GroupsTab />}
    </div>
  );
}

function PeopleTab() {
  const [result, setResult] = useState<ProspectPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [search, setSearch] = useState('');
  const query = useDebounced(search.trim());
  const [status, setStatus] = useState<ProspectStatus | null>(null);
  const [more, setMore] = useState<MoreFilters>(NONE);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const closeFilters = useCallback(() => setShowFilters(false), []);

  useEffect(() => {
    let alive = true;
    potentialCustomersApi
      .list({
        status: status ?? undefined,
        source: more.source ?? undefined,
        broughtBy: more.broughtBy ?? undefined,
        search: query || undefined,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      })
      .then((r) => {
        if (!alive) return;
        setResult(r);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [page, status, more, query, version]);

  const pickStatus = (s: ProspectStatus | null) => {
    setStatus(s);
    setPage(1);
  };
  const applyMore = (f: MoreFilters) => {
    setMore(f);
    setPage(1);
  };
  const counts = result?.counts;
  const joinedShare = counts?.all ? Math.round((counts.converted / counts.all) * 100) : null;
  const broughtName = result?.staff.find((s) => s.localId === more.broughtBy)?.fullName ?? 'Staff';

  const columns: Column<Prospect>[] = [
    {
      key: 'fullName',
      header: 'Name',
      render: (p) => (
        <div>
          <p className="text-white font-medium">{p.fullName}</p>
          <p className="text-white/40 text-xs">{p.phoneNumber}</p>
          {p.email && <p className="text-white/40 text-xs">{p.email}</p>}
          {p.group && (
            <p className="mt-0.5 flex items-center gap-1 text-white/60 text-xs">
              <Icon name="groups" className="text-sm" />
              {p.group.name}
            </p>
          )}
          {p.notes && (
            <p className="mt-0.5 max-w-64 truncate text-white/50 text-xs" title={p.notes}>
              {p.notes}
            </p>
          )}
        </div>
      ),
    },
    { key: 'service', header: 'Interested in', render: (p) => p.serviceName ?? '—' },
    {
      key: 'broughtBy',
      header: 'Brought by',
      render: (p) => p.broughtBy?.fullName ?? <span className="text-white/35">Not noted</span>,
    },
    {
      key: 'registeredAt',
      header: 'Registered',
      render: (p) => (
        <div>
          <p className="whitespace-nowrap">
            {new Date(p.registeredAt).toLocaleDateString('en-GB', { timeZone: GYM_TZ, day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
          <p className="text-white/40 text-xs">{SOURCE_LABEL[p.source]}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <div className="space-y-1">
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${STATUS_STYLE[p.status] ?? STATUS_STYLE.pending}`}>
            {STATUS_LABEL[p.status] ?? p.status}
          </span>
          {p.member && (
            <Link href={`/members/${p.member.id}`} className="block text-primary text-xs hover:underline">
              View member
            </Link>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="All" value={counts?.all ?? '—'} icon="group" color="primary" active={!status} onClick={() => pickStatus(null)} />
        <StatsCard
          title="Pending"
          value={counts?.pending ?? '—'}
          icon="schedule"
          color="orange"
          active={status === 'pending'}
          onClick={() => pickStatus('pending')}
        />
        <StatsCard
          title="Joined"
          value={counts?.converted ?? '—'}
          subtitle={joinedShare == null ? undefined : `${joinedShare}% of all`}
          icon="verified"
          color="green"
          active={status === 'converted'}
          onClick={() => pickStatus('converted')}
        />
        <StatsCard
          title="Ignored"
          value={counts?.ignored ?? '—'}
          icon="person_off"
          color="red"
          active={status === 'ignored'}
          onClick={() => pickStatus('ignored')}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search name, phone or email"
        />
        <FiltersButton count={(more.source ? 1 : 0) + (more.broughtBy != null ? 1 : 0)} onClick={() => setShowFilters(true)} />
        {more.source && <ActiveChip label={SOURCE_LABEL[more.source]} onRemove={() => applyMore({ ...more, source: null })} />}
        {more.broughtBy != null && (
          <ActiveChip label={`Brought by ${broughtName}`} onRemove={() => applyMore({ ...more, broughtBy: null })} />
        )}
        <ResultCount total={result?.total} noun={['customer', 'customers']} />
      </div>

      {showFilters && (
        <ProspectFilterModal
          initial={more}
          status={status}
          search={query}
          staff={result?.staff ?? []}
          onClose={closeFilters}
          onApply={(f) => {
            applyMore(f);
            setShowFilters(false);
          }}
        />
      )}

      {failed && (
        <p className="text-red-400 text-sm">
          Could not load potential customers.{' '}
          <button type="button" className="underline" onClick={() => setVersion((v) => v + 1)}>
            Try again
          </button>
        </p>
      )}
      <div>
        <DataTable data={result?.data ?? []} columns={columns} keyExtractor={(p) => p.key} isLoading={!result && !failed} emptyMessage="Nobody matches" />
        {result && <Pagination currentPage={page} totalPages={Math.ceil(result.total / PAGE_SIZE)} onPageChange={setPage} />}
      </div>
    </div>
  );
}

function ProspectFilterModal({
  initial,
  status,
  search,
  staff,
  onApply,
  onClose,
}: {
  initial: MoreFilters;
  status: ProspectStatus | null;
  search: string;
  staff: ProspectPage['staff'];
  onApply: (f: MoreFilters) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const count = useLiveCount(JSON.stringify([draft, status, search]), () =>
    potentialCustomersApi
      .list({
        status: status ?? undefined,
        source: draft.source ?? undefined,
        broughtBy: draft.broughtBy ?? undefined,
        search: search || undefined,
        limit: 1,
      })
      .then((r) => r.total),
  );
  return (
    <Modal
      title="Filter potential customers"
      onClose={onClose}
      headerAction={(draft.source || draft.broughtBy != null) && <ClearAll onClick={() => setDraft(NONE)} />}
      footer={<FilterFooter count={count} noun={['customer', 'customers']} onCancel={onClose} onApply={() => onApply(draft)} />}
    >
      <div className="space-y-5">
        <SingleChoice
          title="Where from"
          value={draft.source}
          onChange={(source) => setDraft((d) => ({ ...d, source }))}
          options={(['website', 'gym'] as const).map((value) => ({ value, label: SOURCE_LABEL[value] }))}
        />
        {staff.length > 0 ? (
          <SingleChoice
            title="Brought by"
            value={draft.broughtBy}
            onChange={(broughtBy) => setDraft((d) => ({ ...d, broughtBy }))}
            options={staff.map((s) => ({ value: s.localId, label: `${s.fullName} (${s.count})` }))}
          />
        ) : (
          <p className="text-white/40 text-sm">No prospect has a &ldquo;brought by&rdquo; noted yet.</p>
        )}
      </div>
    </Modal>
  );
}
