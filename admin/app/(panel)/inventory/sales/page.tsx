'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  inventoryApi,
  type InventoryReport,
  type InventorySale,
  type PaginatedResponse,
  type ReportGranularity,
} from '@/lib/api';
import DataTable, { Pagination, type Column } from '@/components/admin/DataTable';
import StatsCard from '@/components/admin/StatsCard';
import { describeQty, formatEtb, formatWhen } from '@/lib/inventory';
import FinanceFromTag from '@/components/admin/FinanceFromTag';
import Icon from '@/components/ui/Icon';
import { period, periodInvalid, periodLabel as periodLabelOf, type Period } from '@/lib/periods';
import Modal, { ActiveChip, Chip, ChipGroup, FilterFooter, FiltersButton, PeriodPicker, useLiveCount } from '@/components/ui/Modal';

interface SalesFilter {
  range: Period;
  granularity: ReportGranularity;
}

const GRANULARITY_LABELS: Record<ReportGranularity, string> = { day: 'By day', month: 'By month', year: 'By year' };

/** Long ranges read better grouped by month. */
function defaultGranularity(p: Period): ReportGranularity {
  return p.key === 'year' || p.key === 'all' ? 'month' : 'day';
}

/** Period and grouping in one dialog; the footer counts the sales first. */
function SalesFilterModal({
  initial,
  onApply,
  onClose,
}: {
  initial: SalesFilter;
  onApply: (f: SalesFilter) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<SalesFilter>(initial);
  const invalid = periodInvalid(draft.range);
  const count = useLiveCount(
    `${draft.range.from}|${draft.range.to}`,
    () =>
      inventoryApi
        .sales({ page: 1, limit: 1, startDate: draft.range.from || undefined, endDate: draft.range.to || undefined })
        .then((r) => r.meta.total),
    !invalid,
  );
  return (
    <Modal
      title="Filter inventory sales"
      onClose={onClose}
      footer={<FilterFooter count={count} noun={['sale', 'sales']} onCancel={onClose} onApply={() => onApply(draft)} disabled={invalid} />}
    >
      <div className="space-y-5">
        <PeriodPicker
          value={draft.range}
          onChange={(range) => setDraft({ range, granularity: range.key === 'custom' ? draft.granularity : defaultGranularity(range) })}
          presets={['today', 'week', 'month', 'year', 'all']}
        />
        <ChipGroup title="Group by">
          {(Object.keys(GRANULARITY_LABELS) as ReportGranularity[]).map((g) => (
            <Chip key={g} on={draft.granularity === g} onClick={() => setDraft((d) => ({ ...d, granularity: g }))}>
              {GRANULARITY_LABELS[g]}
            </Chip>
          ))}
        </ChipGroup>
      </div>
    </Modal>
  );
}

function periodLabel(period: string, granularity: ReportGranularity): string {
  if (granularity === 'year') return period;
  const [y, m, d] = period.split('-').map(Number);
  const date = new Date(y, (m ?? 1) - 1, d ?? 1);
  return granularity === 'month'
    ? date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export default function InventorySalesPage() {
  const [filter, setFilter] = useState<SalesFilter>(() => ({ range: period('month'), granularity: 'day' }));
  const [showFilters, setShowFilters] = useState(false);
  const { granularity } = filter;
  const startDate = filter.range.from;
  const endDate = filter.range.to;
  const isDefault = filter.range.key === 'month' && granularity === 'day';
  const [report, setReport] = useState<InventoryReport | null>(null);
  const [sales, setSales] = useState<PaginatedResponse<InventorySale> | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [salesLoading, setSalesLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReport(await inventoryApi.report({ granularity, startDate: startDate || undefined, endDate: endDate || undefined }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [granularity, startDate, endDate]);

  const loadSales = useCallback(async () => {
    setSalesLoading(true);
    try {
      setSales(await inventoryApi.sales({ page, limit: 20, startDate: startDate || undefined, endDate: endDate || undefined }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setSalesLoading(false);
    }
  }, [page, startDate, endDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  const totals = report?.totals;
  const periodColumns: Column<InventoryReport['periods'][number]>[] = useMemo(
    () => [
      { key: 'period', header: 'Period', render: (p) => <span className="text-white">{periodLabel(p.period, granularity)}</span> },
      { key: 'qty', header: 'Units sold', render: (p) => <span className="text-white/80">{p.soldQty}</span> },
      { key: 'revenue', header: 'Revenue', render: (p) => <span className="text-white">{formatEtb(p.revenue)}</span> },
      {
        key: 'refunded',
        header: 'Voided',
        render: (p) => <span className={p.refunded > 0 ? 'text-red-300' : 'text-white/30'}>{p.refunded > 0 ? formatEtb(p.refunded) : '-'}</span>,
      },
      { key: 'net', header: 'Net', render: (p) => <span className="text-emerald-400 font-medium">{formatEtb(p.net)}</span> },
    ],
    [granularity],
  );

  const itemColumns: Column<InventoryReport['byItem'][number]>[] = [
    { key: 'item', header: 'Product', render: (r) => <span className="text-white font-medium">{r.itemName}</span> },
    { key: 'qty', header: 'Sold', render: (r) => <span className="text-white/80">{describeQty(r.soldQty, r)}</span> },
    { key: 'amount', header: 'Amount', render: (r) => <span className="text-white">{formatEtb(r.amount)}</span> },
    { key: 'reports', header: 'Reports', render: (r) => <span className="text-white/60">{r.reports}</span> },
  ];

  const holderColumns: Column<InventoryReport['byHolder'][number]>[] = [
    { key: 'holder', header: 'Sold by', render: (r) => <span className="text-white font-medium">{r.holderName ?? `Account #${r.holderUserLocalId}`}</span> },
    { key: 'qty', header: 'Units sold', render: (r) => <span className="text-white/80">{r.soldQty}</span> },
    { key: 'amount', header: 'Amount', render: (r) => <span className="text-white">{formatEtb(r.amount)}</span> },
    { key: 'reports', header: 'Reports', render: (r) => <span className="text-white/60">{r.reports}</span> },
  ];

  const saleColumns: Column<InventorySale>[] = [
    { key: 'when', header: 'Reported', render: (s) => <span className="text-white/70 whitespace-nowrap">{formatWhen(s.reportedAt)}</span> },
    { key: 'item', header: 'Product', render: (s) => <span className="text-white font-medium">{s.itemName}</span> },
    { key: 'holder', header: 'By', render: (s) => <span className="text-white/80">{s.holderName ?? '-'}</span> },
    { key: 'had', header: 'Had', render: (s) => <span className="text-white/60">{describeQty(s.expectedQtyBase, s)}</span> },
    { key: 'left', header: 'Left', render: (s) => <span className="text-white/60">{describeQty(s.remainingQtyBase, s)}</span> },
    { key: 'sold', header: 'Sold', render: (s) => <span className="text-white">{describeQty(s.soldQtyBase, s)}</span> },
    {
      key: 'amount',
      header: 'Amount',
      render: (s) => (
        <span className={s.voidedAt ? 'text-white/40 line-through' : 'text-white'}>{formatEtb(s.amount)}</span>
      ),
    },
    { key: 'method', header: 'Payment', render: (s) => <span className="text-white/60">{s.paymentMethod ?? '-'}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (s) =>
        s.voidedAt ? (
          <span className="text-red-300 text-sm" title={s.voidReason ?? undefined}>
            Voided{s.voidReason ? `: ${s.voidReason}` : ''}
          </span>
        ) : (
          <span className="text-emerald-400 text-sm">Booked</span>
        ),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <Link href="/inventory" className="text-white/50 hover:text-white text-sm inline-flex items-center gap-1">
            <Icon name="arrow_back" className="text-base" />
            Inventory
          </Link>
          <h1 className="text-white text-2xl font-bold mt-1">Inventory sales</h1>
          <p className="text-white/60 mt-1">
            Sales from staff stock reports
          </p>
          <FinanceFromTag className="mt-2" />
        </div>
      </div>

      {/* One Filters button, then what is applied */}
      <div className="flex flex-wrap items-center gap-2">
        <FiltersButton count={isDefault ? 0 : 1} onClick={() => setShowFilters(true)} />
        <ActiveChip
          label={`${periodLabelOf(filter.range)} · ${GRANULARITY_LABELS[granularity].toLowerCase()}`}
          onRemove={
            isDefault
              ? undefined
              : () => {
                  setFilter({ range: period('month'), granularity: 'day' });
                  setPage(1);
                }
          }
        />
      </div>

      {showFilters && (
        <SalesFilterModal
          initial={filter}
          onClose={() => setShowFilters(false)}
          onApply={(f) => {
            setFilter(f);
            setPage(1);
            setShowFilters(false);
          }}
        />
      )}

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200 text-sm">Could not load: {error}</div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Inventory revenue" value={totals ? formatEtb(totals.net) : '-'} icon="point_of_sale" color="green" subtitle={totals && totals.refunded > 0 ? `${formatEtb(totals.refunded)} voided` : undefined} />
        <StatsCard title="Units sold" value={totals ? totals.soldQty : '-'} icon="local_drink" color="primary" subtitle="All products, in single units" />
        <StatsCard title="Stock reports" value={totals ? totals.reports : '-'} icon="fact_check" color="blue" />
        <StatsCard
          title="Share of all revenue"
          value={totals ? `${totals.share}%` : '-'}
          icon="pie_chart"
          color="orange"
          subtitle={totals ? `of ${formatEtb(totals.allRevenue)} total` : undefined}
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-white font-semibold">By {granularity}</h2>
        <DataTable
          columns={periodColumns}
          data={report?.periods ?? []}
          keyExtractor={(p) => p.period}
          isLoading={loading}
          emptyMessage="No inventory sales in this range."
        />
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="space-y-3">
          <h2 className="text-white font-semibold">By product</h2>
          <DataTable columns={itemColumns} data={report?.byItem ?? []} keyExtractor={(r) => r.itemLocalId} isLoading={loading} emptyMessage="Nothing sold." />
        </section>
        <section className="space-y-3">
          <h2 className="text-white font-semibold">By staff member</h2>
          <DataTable
            columns={holderColumns}
            data={report?.byHolder ?? []}
            keyExtractor={(r) => r.holderUserLocalId}
            isLoading={loading}
            emptyMessage="Nothing sold."
          />
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-white font-semibold">Stock reports</h2>
        <DataTable
          columns={saleColumns}
          data={sales?.data ?? []}
          keyExtractor={(s) => s.localId}
          isLoading={salesLoading}
          emptyMessage="No stock reports in this range."
        />
        <Pagination currentPage={page} totalPages={sales?.meta.totalPages ?? 1} onPageChange={setPage} />
      </section>
    </div>
  );
}
