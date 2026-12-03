'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { auditLogApi, AuditEntry, AuditSource, AuditSummary } from '@/lib/api';
import { period, periodInvalid, periodLabel, type Period } from '@/lib/periods';
import StatsCard from '@/components/admin/StatsCard';
import { areaIcon, formatDateTime, humanize } from '@/lib/audit';
import { timeAgo } from '@/lib/notifications';
import Icon from '@/components/ui/Icon';
import Modal, {
  ActiveChip,
  ClearAll,
  FilterFooter,
  FiltersButton,
  PeriodPicker,
  ResultCount,
  SearchField,
  SingleChoice,
  useLiveCount,
} from '@/components/ui/Modal';

/** The desktop keeps its audit log for about a month, so that is where the page starts. */
const DEFAULT_RANGE = (): Period => period('30d');

const PAGE_SIZE = 50;

export default function AuditLogPage() {
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<{ areas: string[]; actions: string[]; actors: string[] }>({
    areas: [],
    actions: [],
    actors: [],
  });
  const [source, setSource] = useState<AuditSource | ''>('');
  const [area, setArea] = useState('');
  const [action, setAction] = useState('');
  const [actor, setActor] = useState('');
  const [range, setRange] = useState<Period>(DEFAULT_RANGE);
  const [summary, setSummary] = useState<{ key: string; data: AuditSummary } | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    auditLogApi.filters().then(setFilters).catch(() => undefined);
  }, []);

  // Typing settles before it searches.
  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(id);
  }, [searchInput]);

  const load = useCallback(
    async (nextPage: number) => {
      setLoading(true);
      setError(null);
      try {
        const res = await auditLogApi.list({
          page: nextPage,
          limit: PAGE_SIZE,
          source: source || undefined,
          area: area || undefined,
          action: action || undefined,
          actor: actor || undefined,
          search: search || undefined,
          from: range.from || undefined,
          to: range.to || undefined,
        });
        setItems((prev) => (nextPage === 1 ? res.data : [...prev, ...res.data]));
        setTotal(res.total);
        setPage(nextPage);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load the audit log');
      } finally {
        setLoading(false);
      }
    },
    [source, area, action, actor, search, range]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  // The cards follow the period only: they count events, not the entries listed.
  const rangeKey = `${range.from}|${range.to}`;
  useEffect(() => {
    let alive = true;
    auditLogApi
      .summary(range.from || undefined, range.to || undefined)
      .then((data) => alive && setSummary({ key: rangeKey, data }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [range.from, range.to, rangeKey]);
  const cards = summary?.key === rangeKey ? summary.data : null;
  const isDefaultRange = range.key === '30d';

  const applied: AuditFilter = { source: source || null, actor: actor || null, area: area || null, action: action || null, range };
  const apply = (f: AuditFilter) => {
    setSource(f.source ?? '');
    setActor(f.actor ?? '');
    setArea(f.area ?? '');
    setAction(f.action ?? '');
    setRange(f.range);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-white text-2xl font-bold">Audit Log</h1>
        <p className="text-white/60 mt-1">Who did what, and when</p>
      </div>

      {/* Headline counts for the period */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Doors opened from the app" value={cards ? cards.doorOpens : '–'} icon="door_front" color="blue" subtitle={periodLabel(range)} />
        <StatsCard title="Start dates changed by hand" value={cards ? cards.startDateChanges : '–'} icon="event_repeat" color="orange" subtitle="Not renewals, upgrades or freezes" />
        <StatsCard title="Packages changed by hand" value={cards ? cards.packageChanges : '–'} icon="swap_horiz" color="red" subtitle="Not the upgrade/downgrade flow" />
        <StatsCard title="People active" value={cards ? cards.activeAccounts : '–'} icon="manage_accounts" color="green" subtitle="Accounts with any entry" />
      </div>

      {/* Search, one Filters button, then what is applied */}
      <div className="flex flex-wrap items-center gap-2">
        <SearchField value={searchInput} onChange={setSearchInput} placeholder="Search what happened or who did it" />
        <FiltersButton
          count={[source, actor, area, action].filter(Boolean).length + (isDefaultRange ? 0 : 1)}
          onClick={() => setShowFilters(true)}
        />
        <ActiveChip label={periodLabel(range)} onRemove={isDefaultRange ? undefined : () => setRange(DEFAULT_RANGE())} />
        {source && <ActiveChip label={SOURCE_LABELS[source]} onRemove={() => setSource('')} />}
        {actor && <ActiveChip label={actor} onRemove={() => setActor('')} />}
        {area && <ActiveChip label={humanize(area)} onRemove={() => setArea('')} />}
        {action && <ActiveChip label={humanize(action)} onRemove={() => setAction('')} />}
        <ResultCount total={loading ? undefined : total} noun={['entry', 'entries']} />
      </div>

      {showFilters && (
        <AuditFilterModal
          initial={applied}
          search={search}
          options={filters}
          onClose={() => setShowFilters(false)}
          onApply={(f) => {
            apply(f);
            setShowFilters(false);
          }}
        />
      )}

      <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter overflow-hidden">
        {error ? (
          <div className="p-12 text-center text-white/60">{error}</div>
        ) : items.length === 0 && !loading ? (
          <div className="p-12 text-center text-white/40">
            <Icon name="history" className="text-4xl mb-2 block opacity-50" />
            {source || area || action || actor || search ? 'Nothing matches these filters' : 'No audit entries yet'}
          </div>
        ) : (
          <div className="divide-y divide-surface-dark-lighter">
            {items.map((e) => (
              <Link
                key={`${e.source}-${e.id}`}
                href={`/audit-log/${e.id}${e.source === 'web' ? '?source=web' : ''}`}
                className="p-4 flex gap-4 hover:bg-surface-dark-lighter/40 transition-colors"
              >
                <span className="size-10 shrink-0 rounded-full flex items-center justify-center bg-primary/10 text-primary">
                  <Icon name={areaIcon(e.area)} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-white">{e.summary}</span>
                  <span className="block text-white/50 text-sm mt-0.5">
                    <span
                      className={`mr-2 inline-block rounded px-1.5 py-px text-[11px] font-medium ${
                        e.source === 'web' ? 'bg-sky-500/15 text-sky-300' : 'bg-white/10 text-white/60'
                      }`}
                    >
                      {e.source === 'web' ? 'Website' : 'App'}
                    </span>
                    {e.actorUsername ?? 'The app'}
                    {e.actorRole ? ` · ${e.actorRole}` : ''} · {humanize(e.area)} · {humanize(e.action)}
                  </span>
                </span>
                <span className="text-white/40 text-xs whitespace-nowrap" title={formatDateTime(e.createdAt)}>
                  {e.createdAt ? timeAgo(e.createdAt) : ''}
                </span>
              </Link>
            ))}
          </div>
        )}
        {items.length < total && (
          <button
            onClick={() => load(page + 1)}
            disabled={loading}
            className="w-full py-3 text-sm text-primary border-t border-surface-dark-lighter hover:bg-surface-dark-lighter/40 disabled:opacity-50"
          >
            {loading ? 'Loading…' : `Show more (${total - items.length} left)`}
          </button>
        )}
      </div>
    </div>
  );
}

const SOURCE_LABELS: Record<AuditSource, string> = { app: 'Gym app', web: 'Website' };

interface AuditFilter {
  source: AuditSource | null;
  actor: string | null;
  area: string | null;
  action: string | null;
  range: Period;
}

/** Where, who, area and action in one dialog; the footer counts the entries first. */
function AuditFilterModal({
  initial,
  search,
  options,
  onApply,
  onClose,
}: {
  initial: AuditFilter;
  search: string;
  options: { areas: string[]; actions: string[]; actors: string[] };
  onApply: (f: AuditFilter) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<AuditFilter>(initial);
  const count = useLiveCount(JSON.stringify([draft, search]), () =>
    auditLogApi
      .list({
        page: 1,
        limit: 1,
        source: draft.source ?? undefined,
        actor: draft.actor ?? undefined,
        area: draft.area ?? undefined,
        action: draft.action ?? undefined,
        search: search || undefined,
        from: draft.range.from || undefined,
        to: draft.range.to || undefined,
      })
      .then((r) => r.total),
    !periodInvalid(draft.range),
  );
  const set = (patch: Partial<AuditFilter>) => setDraft((d) => ({ ...d, ...patch }));
  const any = draft.source || draft.actor || draft.area || draft.action || draft.range.key !== '30d';
  const invalid = periodInvalid(draft.range);
  return (
    <Modal
      title="Filter the audit log"
      size="lg"
      onClose={onClose}
      headerAction={any && <ClearAll onClick={() => setDraft({ source: null, actor: null, area: null, action: null, range: DEFAULT_RANGE() })} />}
      footer={
        <FilterFooter count={count} noun={['entry', 'entries']} onCancel={onClose} onApply={() => onApply(draft)} disabled={invalid} />
      }
    >
      <div className="space-y-5">
        <PeriodPicker
          value={draft.range}
          onChange={(range) => setDraft((d) => ({ ...d, range }))}
          presets={['today', '7d', '30d', 'month', 'all']}
        />
        <SingleChoice
          title="Where"
          value={draft.source}
          onChange={(source) => set({ source })}
          anyLabel="App and website"
          options={(['app', 'web'] as const).map((s) => ({ value: s, label: SOURCE_LABELS[s] }))}
        />
        {options.actors.length > 0 && (
          <SingleChoice
            title="Who"
            value={draft.actor}
            onChange={(actor) => set({ actor })}
            anyLabel="Everyone"
            options={options.actors.map((a) => ({ value: a, label: a }))}
          />
        )}
        {options.areas.length > 0 && (
          <SingleChoice
            title="Area"
            value={draft.area}
            onChange={(area) => set({ area })}
            options={options.areas.map((a) => ({ value: a, label: humanize(a) }))}
          />
        )}
        {options.actions.length > 0 && (
          <SingleChoice
            title="Action"
            value={draft.action}
            onChange={(action) => set({ action })}
            options={options.actions.map((a) => ({ value: a, label: humanize(a) }))}
          />
        )}
      </div>
    </Modal>
  );
}
