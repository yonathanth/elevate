'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { dashboardApi, type AnalyticsDashboard, type AnalyticsPeoplePage, type AnalyticsPerson, type AnalyticsPoint } from '@/lib/api';
import { GYM_TZ } from '@/lib/dates';
import { formatDay, period, periodInvalid, periodLabel, type Period } from '@/lib/periods';
import FinanceFromTag from '@/components/admin/FinanceFromTag';
import Icon from '@/components/ui/Icon';
import Modal, { ActiveChip, FilterFooter, FiltersButton, PeriodPicker } from '@/components/ui/Modal';

/*
 * How the gym is doing over a period, as the desktop's Analytics page shows it, from the
 * synced data (GET /api/dashboard/analytics). Every period figure comes with the change
 * from the same-length period just before it.
 */

type TabKey = 'overview' | 'revenue' | 'attendance' | 'members' | 'follow_up';
const TABS: Array<{ id: TabKey; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'revenue', label: 'Revenue' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'members', label: 'Members' },
  { id: 'follow_up', label: 'Follow up' },
];
const PRESETS = ['7d', '30d', '90d', 'month', 'year'] as const;
const DEFAULT_PERIOD = () => period('30d');

/** One hue for every magnitude mark; the heatmap steps its opacity. */
const MARK = '#22d93b';

/** 1,284 / 12.9K / 4.2M */
function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  if (abs >= 10_000) return `${(n / 1000).toFixed(abs >= 100_000 ? 0 : 1)}K`;
  return Math.round(n).toLocaleString();
}
const etb = (n: number) => `${Math.round(n).toLocaleString()} ETB`;
const shortDay = (d: string) => formatDay(d, { day: 'numeric', month: 'short' });
const gymDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { timeZone: GYM_TZ, day: 'numeric', month: 'short', year: 'numeric' });

export default function AnalyticsPage() {
  const [tab, setTab] = useState<TabKey>('overview');
  const [range, setRange] = useState<Period>(DEFAULT_PERIOD);
  const [showFilters, setShowFilters] = useState(false);
  const [data, setData] = useState<AnalyticsDashboard | null>(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Custom with a missing end means "up to today", as the desktop does.
  const from = range.from || period('30d').from;
  const to = range.to || period('today').to;
  const key = `${from}|${to}`;
  const loading = loadedKey !== key;

  useEffect(() => {
    let alive = true;
    dashboardApi
      .analytics(from, to)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
        setLoadedKey(`${from}|${to}`);
      })
      .catch((e) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : 'Could not load analytics');
        setLoadedKey(`${from}|${to}`);
      });
    return () => {
      alive = false;
    };
  }, [from, to]);

  const followUps = data ? data.expiring.length + data.lapsed.length : 0;
  const isDefault = range.key === '30d';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-white text-2xl font-bold">Analytics</h1>
        <p className="text-white/60 mt-1">
          {data ? (
            <>
              {formatDay(data.range.from)} – {formatDay(data.range.to)}
              <span className="text-white/40"> · compared with the {data.range.days} days before</span>
            </>
          ) : (
            'Loading…'
          )}
        </p>
        <FinanceFromTag className="mt-2" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Analytics sections" className="flex max-w-full overflow-x-auto rounded-lg bg-surface-dark-lighter p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`h-8 shrink-0 px-3 rounded-md text-sm transition-colors inline-flex items-center gap-1.5 ${
                tab === t.id ? 'bg-primary text-black font-medium' : 'text-white/60 hover:text-white'
              }`}
            >
              {t.label}
              {t.id === 'follow_up' && followUps > 0 && (
                <span className={`text-[11px] tabular-nums ${tab === t.id ? 'text-black/70' : 'text-white/40'}`}>{followUps}</span>
              )}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <FiltersButton count={isDefault ? 0 : 1} onClick={() => setShowFilters(true)} />
        <ActiveChip label={periodLabel(range)} onRemove={isDefault ? undefined : () => setRange(DEFAULT_PERIOD())} />
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
      )}

      {!data ? (
        !error && <div className="h-40 rounded-xl bg-white/5 animate-pulse" />
      ) : (
        <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {tab === 'overview' && <OverviewTab data={data} onOpen={setTab} />}
          {tab === 'revenue' && <RevenueTab data={data} />}
          {tab === 'attendance' && <AttendanceTab data={data} />}
          {tab === 'members' && <MembersTab data={data} />}
          {tab === 'follow_up' && (
            <div className="grid gap-4 lg:grid-cols-2 items-start">
              <PeopleList title="Expiring this week" sub="Active, ending in the next 7 days" people={data.expiring} empty="Nobody expires in the next 7 days." verb="ends" tone="text-amber-300" />
              <PeopleList title="Lapsed in this period" sub="Ended in the period and not renewed" people={data.lapsed} empty="Nobody lapsed in this period." verb="ended" tone="text-red-300" />
            </div>
          )}
        </div>
      )}

      {showFilters && (
        <RangeModal
          initial={range}
          onClose={() => setShowFilters(false)}
          onApply={(p) => {
            setRange(p);
            setShowFilters(false);
          }}
        />
      )}
    </div>
  );
}

function RangeModal({ initial, onApply, onClose }: { initial: Period; onApply: (p: Period) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<Period>(initial);
  const invalid = periodInvalid(draft) || (draft.key === 'custom' && !draft.from);
  return (
    <Modal
      title="Analytics period"
      subtitle="Figures are compared with the same number of days just before"
      onClose={onClose}
      footer={<FilterFooter onCancel={onClose} onApply={() => onApply(draft)} disabled={invalid} />}
    >
      <PeriodPicker value={draft} onChange={setDraft} presets={[...PRESETS]} />
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-surface-dark rounded-xl border border-surface-dark-lighter p-4 min-w-0 ${className}`}>{children}</div>;
}

function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-3">
      <h2 className="text-white text-sm font-semibold">{title}</h2>
      {sub && <p className="text-white/45 text-xs mt-0.5">{sub}</p>}
    </div>
  );
}

/** Change from the period before, with an arrow and words so it never relies on colour. */
function Delta({ now, before, upIsGood = true }: { now: number; before: number; upIsGood?: boolean }) {
  if (before === 0 && now === 0) return <span className="text-xs text-white/35">No change</span>;
  if (before === 0) return <span className="text-xs text-white/35">None in the period before</span>;
  const pct = ((now - before) / before) * 100;
  const flat = Math.abs(pct) < 0.5;
  const up = pct > 0;
  const good = flat ? null : up === upIsGood;
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${good == null ? 'text-white/40' : good ? 'text-emerald-400' : 'text-red-400'}`}>
      {flat ? '→' : up ? '▲' : '▼'} {Math.abs(pct).toFixed(Math.abs(pct) < 10 ? 1 : 0)}%{' '}
      <span className="font-normal text-white/40">{flat ? 'no change' : up ? 'up' : 'down'}</span>
    </span>
  );
}

function Kpi({
  label,
  value,
  now,
  before,
  upIsGood,
  note,
  onClick,
}: {
  label: string;
  value: string;
  now: number;
  before: number;
  upIsGood?: boolean;
  /** A small line under the value, e.g. how a net figure was reached. */
  note?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2 text-xs text-white/55">
        <span className="truncate">{label}</span>
        {onClick && <Icon name="chevron_right" className="text-base text-white/30" />}
      </span>
      <span className="block text-white text-xl sm:text-2xl font-semibold tracking-tight tabular-nums truncate my-1">{value}</span>
      {note && <span className="block -mt-0.5 mb-1 truncate text-xs text-white/45 tabular-nums">{note}</span>}
      <Delta now={now} before={before} upIsGood={upIsGood} />
    </>
  );
  const cls = 'portal-stat bg-surface-dark rounded-xl p-4 text-left min-w-0';
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} hover:bg-white/[0.06] transition-colors`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** A tooltip that follows the pointer and stays on screen. */
function useTooltip() {
  const [tip, setTip] = useState<{ x: number; y: number; lines: string[] } | null>(null);
  const node = tip ? (
    <div
      className="pointer-events-none fixed z-50 rounded-lg border border-white/10 bg-[#0b0e0b] px-3 py-2 shadow-xl whitespace-nowrap"
      style={
        tip.x > (typeof window !== 'undefined' ? window.innerWidth : 1000) - 200
          ? { right: window.innerWidth - tip.x + 14, top: tip.y - 10 }
          : { left: tip.x + 14, top: tip.y - 10 }
      }
    >
      {tip.lines.map((l, i) => (
        <div key={i} className={i === 0 ? 'text-[11px] text-white/55' : 'text-sm font-semibold text-white tabular-nums'}>
          {l}
        </div>
      ))}
    </div>
  ) : null;
  return {
    node,
    show: (e: React.MouseEvent, lines: string[]) => setTip({ x: e.clientX, y: e.clientY, lines }),
    hide: () => setTip(null),
  };
}

type Bucket = { key: string; start: Date; value: number };

/** Every day (week for ranges over 92 days, month over 400) with zeros where nothing
 *  happened, so gaps show as gaps. Same rule as the desktop. */
function bucketed(points: AnalyticsPoint[], from: string, to: string): Bucket[] {
  const parse = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const start = parse(from);
  const days = Math.round((parse(to).getTime() - start.getTime()) / 86_400_000) + 1;
  const unit = days > 400 ? 'month' : days > 92 ? 'week' : 'day';
  const keyOf = (d: Date) => {
    if (unit === 'month') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (unit === 'week') return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));
    return ymd(d);
  };
  const out = new Map<string, Bucket>();
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const k = keyOf(d);
    if (!out.has(k)) out.set(k, { key: k, start: d, value: 0 });
  }
  for (const p of points) {
    const b = out.get(keyOf(parse(p.date)));
    if (b) b.value += p.value;
  }
  return [...out.values()];
}

/** Columns over time: one series, rounded tops, 2px gaps, hover tooltip, table view. */
function ColumnChart({
  points,
  from,
  to,
  format,
  label,
  height = 180,
}: {
  points: AnalyticsPoint[];
  from: string;
  to: string;
  format: (n: number) => string;
  label: string;
  height?: number;
}) {
  const buckets = useMemo(() => bucketed(points, from, to), [points, from, to]);
  const [asTable, setAsTable] = useState(false);
  const { node, show, hide } = useTooltip();
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = height;
  const padL = 40;
  const padT = 10;
  const padB = 22;
  const plotW = Math.max(100, width - padL - 4);
  const max = Math.max(1, ...buckets.map((b) => b.value));
  const mag = Math.pow(10, Math.floor(Math.log10(max)));
  const niceMax = [1, 2, 5, 10].map((m) => m * mag).find((v) => v >= max) ?? max;
  const slot = plotW / Math.max(1, buckets.length);
  const barW = Math.max(2, Math.min(24, slot - 2));
  const stepMs = buckets.length > 1 ? buckets[1].start.getTime() - buckets[0].start.getTime() : 0;
  const unit = stepMs > 86_400_000 * 20 ? 'month' : stepMs > 86_400_000 * 2 ? 'week' : 'day';
  const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const labelOf = (b: Bucket) =>
    unit === 'week'
      ? `Week of ${formatDay(ymd(b.start))}`
      : unit === 'month'
        ? b.start.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
        : formatDay(ymd(b.start), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const tickIdx = buckets.length <= 1 ? [0] : [0, Math.floor((buckets.length - 1) / 2), buckets.length - 1];
  const total = buckets.reduce((s, b) => s + b.value, 0);

  return (
    <div ref={wrap} className="min-w-0">
      <div className="flex flex-wrap items-baseline gap-2 mb-2">
        <span className="text-white text-sm font-semibold">{label}</span>
        <span className="flex-1 min-w-0 text-xs text-white/50">
          per {unit} · total <strong className="text-white/80 font-semibold">{format(total)}</strong>
        </span>
        <button type="button" onClick={() => setAsTable((v) => !v)} className="text-xs text-white/50 underline underline-offset-2 hover:text-white">
          {asTable ? 'Show chart' : 'Show table'}
        </button>
      </div>
      {asTable ? (
        <div className="overflow-y-auto text-sm" style={{ maxHeight: H + padT + padB }}>
          <table className="w-full">
            <tbody className="divide-y divide-surface-dark-lighter">
              {buckets.map((b) => (
                <tr key={b.key}>
                  <td className="py-1.5 text-white/70">{labelOf(b)}</td>
                  <td className="py-1.5 text-right text-white tabular-nums">{format(b.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg width={width} height={H + padT + padB} className="block max-w-full" onMouseLeave={hide} role="img" aria-label={`${label} per ${unit}, total ${format(total)}`}>
          <g transform={`translate(0, ${padT})`}>
            {[0, 0.5, 1].map((f) => {
              const y = H - f * H;
              return (
                <g key={f}>
                  <line x1={padL} x2={padL + plotW} y1={y} y2={y} stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize={10.5} fill="rgba(255,255,255,0.4)">
                    {compact(niceMax * f)}
                  </text>
                </g>
              );
            })}
            {buckets.map((b, i) => {
              const h = (b.value / niceMax) * (H - 2);
              const x = padL + i * slot + (slot - barW) / 2;
              const r = Math.min(4, barW / 2, h);
              return (
                <g key={b.key}>
                  <rect
                    x={padL + i * slot}
                    y={0}
                    width={slot}
                    height={H}
                    fill="transparent"
                    onMouseMove={(e) => show(e, [labelOf(b), format(b.value)])}
                  />
                  {h > 0 && (
                    <path
                      d={`M${x},${H} L${x},${H - h + r} Q${x},${H - h} ${x + r},${H - h} L${x + barW - r},${H - h} Q${x + barW},${H - h} ${x + barW},${H - h + r} L${x + barW},${H} Z`}
                      fill={MARK}
                      pointerEvents="none"
                    />
                  )}
                </g>
              );
            })}
            {tickIdx.map((i) =>
              buckets[i] ? (
                <text
                  key={i}
                  x={padL + i * slot + slot / 2}
                  y={H + 16}
                  textAnchor={i === 0 ? 'start' : i === buckets.length - 1 ? 'end' : 'middle'}
                  fontSize={10.5}
                  fill="rgba(255,255,255,0.4)"
                >
                  {unit === 'month' ? buckets[i].start.toLocaleDateString('en-GB', { month: 'short' }) : shortDay(ymd(buckets[i].start))}
                </text>
              ) : null,
            )}
          </g>
        </svg>
      )}
      {node}
    </div>
  );
}

/** Horizontal bars for comparing categories; with onSelect each row opens what it counts. */
function BarList({
  items,
  format,
  empty,
  onSelect,
  selected,
}: {
  items: Array<{ label: string; value: number; note?: string }>;
  format: (n: number) => string;
  empty: string;
  onSelect?: (i: number) => void;
  selected?: number | null;
}) {
  if (items.length === 0) return <p className="text-sm text-white/40">{empty}</p>;
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-1">
      {items.map((it, i) => {
        const inner = (
          <>
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate text-white/85">{it.label}</span>
              <span className="shrink-0 tabular-nums text-white font-medium">
                {format(it.value)}
                {it.note && <span className="ml-1.5 text-xs font-normal text-white/40">{it.note}</span>}
              </span>
            </span>
            <span className="mt-1.5 block h-1.5 rounded-full bg-white/[0.06]">
              <span className="block h-full rounded-full" style={{ width: `${Math.max(0, (it.value / max) * 100)}%`, background: MARK }} />
            </span>
          </>
        );
        return (
          <li key={`${it.label}-${i}`}>
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(i)}
                aria-pressed={selected === i}
                className={`w-full rounded-lg px-2 py-1.5 text-left transition-colors ${selected === i ? 'bg-primary/10 ring-1 ring-primary/40' : 'hover:bg-white/[0.04]'}`}
              >
                {inner}
              </button>
            ) : (
              <div className="px-2 py-1.5">{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Check-ins by weekday and hour (gym time): one hue, opacity by count. */
function Heatmap({ cells }: { cells: AnalyticsDashboard['heatmap'] }) {
  const { node, show, hide } = useTooltip();
  const grid = useMemo(() => {
    const g = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
    // API weekday: 0 = Sunday. Rows here start on Monday.
    for (const c of cells) g[(c.weekday + 6) % 7][c.hour] += c.count;
    return g;
  }, [cells]);
  const max = Math.max(0, ...grid.flat());
  const hours = grid.reduce((acc, row) => row.map((v, h) => acc[h] + v), Array(24).fill(0) as number[]);
  const first = hours.findIndex((v) => v > 0);
  const last = 23 - [...hours].reverse().findIndex((v) => v > 0);
  // Show the opening hours that had check-ins (at least 6am–10pm for a stable frame).
  const lo = first < 0 ? 6 : Math.min(first, 6);
  const hi = first < 0 ? 22 : Math.max(last, 22);
  const range = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const busiest = max > 0 ? (() => {
    for (let d = 0; d < 7; d++) for (const h of range) if (grid[d][h] === max) return `${WEEKDAYS[d]} ${String(h).padStart(2, '0')}:00`;
    return null;
  })() : null;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline gap-2 mb-3">
        <span className="text-white text-sm font-semibold">When people come</span>
        <span className="text-xs text-white/50">check-ins by weekday and hour{busiest ? ` · busiest ${busiest}` : ''}</span>
      </div>
      {max === 0 ? (
        <p className="text-sm text-white/40">No check-ins in this period.</p>
      ) : (
        <div className="overflow-x-auto" onMouseLeave={hide}>
          <div className="inline-grid gap-[2px]" style={{ gridTemplateColumns: `32px repeat(${range.length}, minmax(14px, 1fr))` }}>
            <span />
            {range.map((h) => (
              <span key={h} className="text-center text-[10px] text-white/35 tabular-nums">
                {h % 3 === 0 ? h : ''}
              </span>
            ))}
            {grid.map((row, d) => (
              <div key={d} className="contents">
                <span className="pr-1 text-[11px] leading-[18px] text-white/45">{WEEKDAYS[d]}</span>
                {range.map((h) => {
                  const v = row[h];
                  return (
                    <span
                      key={h}
                      className="h-[18px] rounded-[3px]"
                      style={{ background: v === 0 ? 'rgba(255,255,255,0.04)' : `rgba(34,217,59,${0.15 + 0.85 * (v / max)})` }}
                      onMouseMove={(e) => show(e, [`${WEEKDAYS[d]} ${String(h).padStart(2, '0')}:00–${String(h + 1).padStart(2, '0')}:00`, `${v} check-in${v === 1 ? '' : 's'}`])}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
      {node}
    </div>
  );
}

function PeopleList({
  title,
  sub,
  people,
  empty,
  verb,
  tone,
}: {
  title: string;
  sub: string;
  people: AnalyticsPerson[];
  empty: string;
  verb: string;
  tone: string;
}) {
  return (
    <Card className="p-0 overflow-hidden">
      <div className="px-4 pt-4">
        <SectionTitle title={`${title} · ${people.length}${people.length === 25 ? '+' : ''}`} sub={sub} />
      </div>
      {people.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-white/40">{empty}</p>
      ) : (
        <ul className="divide-y divide-surface-dark-lighter border-t border-surface-dark-lighter">
          {people.map((p) => (
            <li key={p.id}>
              <Link href={`/members/${p.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.04]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">{p.full_name}</span>
                  <span className="block truncate text-xs text-white/45">
                    {p.plan ?? 'No plan'}
                    {p.phone_number ? ` · ${p.phone_number}` : ''}
                  </span>
                </span>
                <span className={`shrink-0 text-xs ${tone}`}>
                  {verb} {gymDay(p.end_date)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

function OverviewTab({ data, onOpen }: { data: AnalyticsDashboard; onOpen: (t: TabKey) => void }) {
  const cur = data.current;
  const prev = data.previous;
  const now = [
    { label: 'Active members', value: data.now.active_members, dot: 'bg-emerald-400' },
    { label: 'Frozen', value: data.now.frozen_members, dot: 'bg-sky-400' },
    { label: 'Pending', value: data.now.pending_members, dot: 'bg-amber-400' },
    { label: 'Expiring in 7 days', value: data.now.expiring_7d, dot: 'bg-amber-400', tab: 'follow_up' as TabKey },
    { label: 'Active add-ons', value: data.now.active_addons, dot: 'bg-violet-400' },
  ];
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <Kpi label="Revenue" value={etb(cur.revenue)} now={cur.revenue} before={prev.revenue} note={revenueNote(cur)} onClick={() => onOpen('revenue')} />
        <Kpi label="New members" value={compact(cur.new_members)} now={cur.new_members} before={prev.new_members} onClick={() => onOpen('members')} />
        <Kpi label="Renewals" value={compact(cur.renewals)} now={cur.renewals} before={prev.renewals} onClick={() => onOpen('members')} />
        <Kpi label="Check-ins" value={compact(cur.checkins)} now={cur.checkins} before={prev.checkins} onClick={() => onOpen('attendance')} />
        <Kpi label="Lapsed (not back)" value={compact(cur.lapsed)} now={cur.lapsed} before={prev.lapsed} upIsGood={false} onClick={() => onOpen('follow_up')} />
        <Kpi label="Drop-ins" value={compact(cur.dropins)} now={cur.dropins} before={prev.dropins} onClick={() => onOpen('attendance')} />
      </div>

      <div>
        <SectionTitle title="Right now" sub="Current state, not tied to the period" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {now.map((s) => {
            const body = (
              <>
                <span className={`size-2 shrink-0 rounded-full ${s.dot}`} />
                <span className="min-w-0">
                  <span className="block text-lg font-semibold text-white tabular-nums">{compact(s.value)}</span>
                  <span className="block truncate text-xs text-white/50">{s.label}</span>
                </span>
              </>
            );
            const cls = 'bg-surface-dark rounded-xl border border-surface-dark-lighter px-4 py-3 flex items-center gap-3 text-left';
            return s.tab ? (
              <button key={s.label} type="button" onClick={() => onOpen(s.tab!)} className={`${cls} hover:bg-white/[0.06]`}>
                {body}
              </button>
            ) : (
              <div key={s.label} className={cls}>
                {body}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <ColumnChart points={data.revenue_by_day} from={data.range.from} to={data.range.to} format={etb} label="Revenue" height={150} />
        </Card>
        <Card>
          <ColumnChart points={data.checkins_by_day} from={data.range.from} to={data.range.to} format={compact} label="Check-ins" height={150} />
        </Card>
      </div>
    </>
  );
}

/** "Gross 1,712,100 · Reversed −13,500", only when something was reversed. */
function revenueNote(t: AnalyticsDashboard['current']): string | undefined {
  if (!t.revenue_reversed) return undefined;
  const n = (v: number) => Math.round(v).toLocaleString();
  return `Gross ${n(t.revenue_gross)} · Reversed −${n(t.revenue_reversed)}`;
}

function RevenueTab({ data }: { data: AnalyticsDashboard }) {
  const cur = data.current;
  const prev = data.previous;
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Revenue" value={etb(cur.revenue)} now={cur.revenue} before={prev.revenue} note={revenueNote(cur)} />
        <Kpi label="Renewals" value={compact(cur.renewals)} now={cur.renewals} before={prev.renewals} />
        <Kpi label="Add-on sales" value={compact(cur.addon_sales)} now={cur.addon_sales} before={prev.addon_sales} />
        <Kpi label="Drop-ins" value={compact(cur.dropins)} now={cur.dropins} before={prev.dropins} />
      </div>
      <Card>
        <ColumnChart points={data.revenue_by_day} from={data.range.from} to={data.range.to} format={etb} label="Revenue" height={220} />
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle title="By source" sub="Net of refunds" />
          <BarList items={data.revenue_by_source} format={etb} empty="No income in this period." />
        </Card>
        <Card>
          <SectionTitle title="By payment method" sub="Net of refunds" />
          <BarList items={data.revenue_by_method} format={etb} empty="No income in this period." />
        </Card>
      </div>
    </>
  );
}

function AttendanceTab({ data }: { data: AnalyticsDashboard }) {
  const router = useRouter();
  const max = Math.max(1, ...data.top_attendees.map((p) => p.count));
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Kpi label="Check-ins" value={compact(data.current.checkins)} now={data.current.checkins} before={data.previous.checkins} />
        <Kpi label="Drop-ins" value={compact(data.current.dropins)} now={data.current.dropins} before={data.previous.dropins} />
      </div>
      <Card>
        <ColumnChart points={data.checkins_by_day} from={data.range.from} to={data.range.to} format={compact} label="Check-ins" height={200} />
      </Card>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)] items-start">
        <Card>
          <Heatmap cells={data.heatmap} />
        </Card>
        <Card>
          <SectionTitle title="Most frequent" sub="Check-ins this period" />
          {data.top_attendees.length === 0 ? (
            <p className="text-sm text-white/40">No check-ins in this period.</p>
          ) : (
            <ol className="divide-y divide-surface-dark-lighter">
              {data.top_attendees.map((p, i) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => router.push(`/members/${p.id}`)}
                    className="grid w-full grid-cols-[18px_minmax(0,1fr)_56px_28px] items-center gap-2 py-2 text-left hover:bg-white/[0.03]"
                  >
                    <span className="text-xs text-white/35">{i + 1}</span>
                    <span className="truncate text-sm font-medium text-white">{p.full_name}</span>
                    <span className="h-1.5 rounded-full bg-white/[0.06]">
                      <span className="block h-full rounded-full" style={{ width: `${(p.count / max) * 100}%`, background: MARK }} />
                    </span>
                    <span className="text-right text-sm text-white/80 tabular-nums">{p.count}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </>
  );
}

function MembersTab({ data }: { data: AnalyticsDashboard }) {
  return (
    <>
      <MemberMovement data={data} />
      <Card>
        <ColumnChart points={data.new_members_by_day} from={data.range.from} to={data.range.to} format={compact} label="New members" />
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle title="Active members by package" sub="Right now" />
          <BarList
            items={data.plans.slice(0, 8).map((p) => ({ label: p.label, value: p.active, note: `of ${p.total}` }))}
            format={compact}
            empty="No packages in use."
          />
        </Card>
        <Card>
          <SectionTitle title="Active add-ons" sub="Right now" />
          <BarList
            items={data.addons.slice(0, 8).map((a) => ({ label: a.label, value: a.active, note: a.expired > 0 ? `${a.expired} expired` : undefined }))}
            format={compact}
            empty="No add-on subscriptions yet."
          />
        </Card>
      </div>
    </>
  );
}

const STATUS_TONE: Record<string, string> = {
  active: 'bg-emerald-500/10 text-emerald-300',
  frozen: 'bg-sky-500/10 text-sky-300',
  pending: 'bg-amber-500/10 text-amber-300',
  inactive: 'bg-red-500/10 text-red-300',
  expired: 'bg-red-500/10 text-red-300',
};

/** Who joined and who renewed, by package; a package's row opens exactly the people it counts. */
function MemberMovement({ data }: { data: AnalyticsDashboard }) {
  const router = useRouter();
  const { from, to } = data.range;
  const [kind, setKind] = useState<'new' | 'renewed'>('new');
  const [opened, setOpened] = useState(false);
  const [plan, setPlan] = useState<{ id: number; label: string; range: string } | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [res, setRes] = useState<{ key: string; page: AnalyticsPeoplePage } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const PAGE = 15;

  useEffect(() => {
    const t = window.setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [search]);

  // A package filter belongs to the range it was picked in.
  const activePlan = plan && plan.range === `${from}|${to}` ? plan : null;
  const reqKey = JSON.stringify([kind, from, to, q, activePlan?.id ?? null, page]);

  useEffect(() => {
    if (!opened) return;
    let alive = true;
    dashboardApi
      .analyticsPeople({ kind, from, to, q: q || undefined, plan: activePlan?.id ?? null, page, pageSize: PAGE })
      .then((r) => {
        if (!alive) return;
        setRes({ key: reqKey, page: r });
        setError(null);
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Could not load the list'));
    return () => {
      alive = false;
    };
  }, [opened, kind, from, to, q, activePlan?.id, page, reqKey]);

  const cur = data.current;
  const prev = data.previous;
  const choose = (k: 'new' | 'renewed', p: { plan_id: number; label: string } | null) => {
    setKind(k);
    setPlan(p ? { id: p.plan_id, label: p.label, range: `${from}|${to}` } : null);
    setPage(1);
    setOpened(true);
  };
  const result = res?.page;
  const stale = res?.key !== reqKey;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Kpi label="New members" value={compact(cur.new_members)} now={cur.new_members} before={prev.new_members} onClick={() => choose('new', null)} />
        <Kpi label="Membership renewals" value={compact(cur.renewals)} now={cur.renewals} before={prev.renewals} onClick={() => choose('renewed', null)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle title="New members by package" sub="Pick a package to see who" />
          <BarList
            items={data.new_by_plan.map((p) => ({ label: p.label, value: p.count, note: `${p.previous} before` }))}
            format={compact}
            empty="Nobody joined in this period."
            onSelect={(i) => choose('new', data.new_by_plan[i])}
            selected={kind === 'new' && activePlan ? data.new_by_plan.findIndex((p) => p.plan_id === activePlan.id) : null}
          />
        </Card>
        <Card>
          <SectionTitle title="Renewals by package" sub="The package each renewal paid for" />
          <BarList
            items={data.renewals_by_plan.map((p) => ({ label: p.label, value: p.count, note: `${etb(p.amount)} · ${p.previous} before` }))}
            format={compact}
            empty="Nobody renewed in this period."
            onSelect={(i) => choose('renewed', data.renewals_by_plan[i])}
            selected={kind === 'renewed' && activePlan ? data.renewals_by_plan.findIndex((p) => p.plan_id === activePlan.id) : null}
          />
        </Card>
      </div>

      <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter overflow-hidden">
        <div className={`flex flex-wrap items-center gap-2 px-4 py-3 ${opened ? 'border-b border-surface-dark-lighter' : ''}`}>
          <div className="flex rounded-lg bg-surface-dark-lighter p-1">
            {(['new', 'renewed'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => choose(k, null)}
                className={`h-8 px-3 rounded-md text-sm transition-colors ${kind === k ? 'bg-primary text-black font-medium' : 'text-white/60 hover:text-white'}`}
              >
                {k === 'new' ? `New · ${cur.new_members}` : `Renewed · ${cur.renewals}`}
              </button>
            ))}
          </div>
          {opened ? (
            <>
              <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
                <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40 text-lg" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or phone"
                  className="w-full h-10 pl-9 pr-3 bg-surface-dark-lighter border border-surface-dark-lighter rounded-lg text-white placeholder:text-white/35 focus:outline-none focus:border-primary/50"
                />
              </div>
              {activePlan && <ActiveChip label={`Package: ${activePlan.label}`} onRemove={() => choose(kind, null)} />}
              {result && kind === 'renewed' && result.events !== result.total && (
                <span className="ml-auto text-xs text-white/45">
                  {result.total} members · {result.events} renewals
                </span>
              )}
            </>
          ) : (
            <button type="button" onClick={() => setOpened(true)} className="ml-auto h-9 px-4 rounded-lg bg-primary text-black text-sm font-medium">
              Show {kind === 'new' ? 'new members' : 'who renewed'}
            </button>
          )}
        </div>

        {!opened ? null : error ? (
          <p className="px-4 py-4 text-sm text-red-300">{error}</p>
        ) : !result ? (
          <p className="px-4 py-5 text-sm text-white/45">Loading…</p>
        ) : result.items.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-white/45">
            {q
              ? 'Nobody matches that search.'
              : activePlan
                ? `Nobody on ${activePlan.label} in this list.`
                : kind === 'new'
                  ? 'Nobody joined in this period.'
                  : 'Nobody renewed in this period.'}
          </p>
        ) : (
          <div className={stale ? 'opacity-55 transition-opacity' : ''}>
            <div className="overflow-x-auto">
              <table className="portal-table w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase">
                    <th className="px-4 py-2.5">Member</th>
                    <th className="px-4 py-2.5">Package</th>
                    <th className="px-4 py-2.5">{kind === 'new' ? 'Joined' : 'Last renewed'}</th>
                    {kind === 'new' ? <th className="px-4 py-2.5">Status</th> : (
                      <>
                        <th className="px-4 py-2.5 text-right">Renewals</th>
                        <th className="px-4 py-2.5 text-right">Paid</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-dark-lighter">
                  {result.items.map((p) => (
                    <tr key={p.id} onClick={() => router.push(`/members/${p.id}`)} className="cursor-pointer hover:bg-white/[0.03]">
                      <td className="px-4 py-2.5">
                        <span className="block font-medium text-white">{p.full_name}</span>
                        {p.phone_number && <span className="block text-xs text-white/40">{p.phone_number}</span>}
                      </td>
                      <td className="px-4 py-2.5 text-white/75">{p.plan ?? '—'}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-white/75">{gymDay(p.date)}</td>
                      {kind === 'new' ? (
                        <td className="px-4 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_TONE[p.status] ?? 'bg-white/5 text-white/60'}`}>{p.status}</span>
                        </td>
                      ) : (
                        <>
                          <td className="px-4 py-2.5 text-right tabular-nums text-white/80">{p.count}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-white whitespace-nowrap">{etb(p.amount ?? 0)}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result.total > PAGE && (
              <div className="flex items-center justify-between border-t border-surface-dark-lighter px-4 py-2.5 text-sm text-white/55">
                <span className="tabular-nums">
                  {(page - 1) * PAGE + 1}–{Math.min(page * PAGE, result.total)} of {result.total}
                </span>
                <span className="flex gap-1">
                  <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg p-1.5 hover:bg-white/5 disabled:opacity-30" aria-label="Previous page">
                    <Icon name="chevron_left" />
                  </button>
                  <button type="button" disabled={page * PAGE >= result.total} onClick={() => setPage((p) => p + 1)} className="rounded-lg p-1.5 hover:bg-white/5 disabled:opacity-30" aria-label="Next page">
                    <Icon name="chevron_right" />
                  </button>
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
