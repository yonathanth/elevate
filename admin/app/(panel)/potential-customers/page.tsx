'use client';

import { useState, useEffect, useCallback } from 'react';
import { potentialCustomersApi, type PotentialCustomer } from '@/lib/api';
import DataTable, { type Column } from '@/components/admin/DataTable';
import Icon from '@/components/ui/Icon';
import { GYM_TZ } from '@/lib/dates';
import Modal, {
  ActiveChip,
  FilterFooter,
  FiltersButton,
  ResultCount,
  SearchField,
  SingleChoice,
  useDebounced,
  useLiveCount,
} from '@/components/ui/Modal';

type ProspectStatus = 'pending' | 'converted' | 'ignored';
const PROSPECT_STATUSES: Array<{ value: ProspectStatus; label: string; dot: string }> = [
  { value: 'pending', label: 'Pending', dot: 'bg-amber-400' },
  { value: 'converted', label: 'Converted', dot: 'bg-emerald-400' },
  { value: 'ignored', label: 'Ignored', dot: 'bg-white/40' },
];

function ProspectFilterModal({
  initial,
  search,
  onApply,
  onClose,
}: {
  initial: ProspectStatus | null;
  search: string;
  onApply: (s: ProspectStatus | null) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ProspectStatus | null>(initial);
  const count = useLiveCount(JSON.stringify([draft, search]), () =>
    potentialCustomersApi.getPotentialCustomers(draft ?? undefined, 1, 0, search || undefined).then((r) => r.total),
  );
  return (
    <Modal
      title="Filter potential customers"
      onClose={onClose}
      footer={<FilterFooter count={count} noun={['customer', 'customers']} onCancel={onClose} onApply={() => onApply(draft)} />}
    >
      <SingleChoice title="Status" value={draft} onChange={setDraft} options={PROSPECT_STATUSES} />
    </Modal>
  );
}

export default function PotentialCustomersPage() {
  const [customers, setCustomers] = useState<PotentialCustomer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const query = useDebounced(search.trim());
  const [statusFilter, setStatusFilter] = useState<ProspectStatus | ''>('');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 10;

  const fetchCustomers = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await potentialCustomersApi.getPotentialCustomers(
        statusFilter || undefined,
        limit,
        (page - 1) * limit,
        query || undefined
      );
      setCustomers(response.data);
      setTotal(response.total);
    } catch (err) {
      console.error('Failed to fetch potential customers:', err);
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, query]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const getStatusBadge = (status: string) => {
    const styles = {
      pending: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
      converted: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      ignored: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
    };
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
          styles[status as keyof typeof styles] || styles.pending
        }`}
      >
        {status}
      </span>
    );
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB', { timeZone: GYM_TZ,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const columns: Column<PotentialCustomer>[] = [
    {
      key: 'fullName',
      header: 'Name',
      render: (customer: PotentialCustomer) => (
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <Icon name="person" className="text-lg" />
          </div>
          <div>
            <p className="text-white font-medium">{customer.fullName}</p>
            <p className="text-white/40 text-xs">{customer.phoneNumber}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      render: (customer: PotentialCustomer) => (
        <span className="text-white/80">{customer.email || '-'}</span>
      ),
    },
    {
      key: 'serviceId',
      header: 'Service',
      render: (customer: PotentialCustomer) => (
        <span className="text-white/80">{customer.serviceName ?? (customer.serviceId ? `Service #${customer.serviceId}` : '-')}</span>
      ),
    },
    {
      key: 'registeredAt',
      header: 'Registered',
      render: (customer: PotentialCustomer) => (
        <span className="text-white/80">{formatDate(customer.registeredAt)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (customer: PotentialCustomer) => getStatusBadge(customer.status),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-white text-2xl font-bold">Potential Customers</h1>
          <p className="text-white/60 mt-1">Sign-ups from the website</p>
        </div>

        {/* Search, one Filters button, then what is applied */}
        <div className="flex flex-wrap items-center gap-2">
          <SearchField
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search name, phone or email"
          />
          <FiltersButton count={statusFilter ? 1 : 0} onClick={() => setShowFilters(true)} />
          {statusFilter && (
            <ActiveChip
              label={PROSPECT_STATUSES.find((s) => s.value === statusFilter)?.label ?? statusFilter}
              onRemove={() => {
                setStatusFilter('');
                setPage(1);
              }}
            />
          )}
          <ResultCount total={isLoading ? undefined : total} noun={['customer', 'customers']} />
        </div>

        {showFilters && (
          <ProspectFilterModal
            initial={statusFilter || null}
            search={query}
            onClose={() => setShowFilters(false)}
            onApply={(s) => {
              setStatusFilter(s ?? '');
              setPage(1);
              setShowFilters(false);
            }}
          />
        )}

        {/* Table */}
        <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-white/60">Loading...</div>
          ) : customers.length === 0 ? (
            <div className="p-8 text-center text-white/60">No potential customers found</div>
          ) : (
            <>
              <DataTable 
                data={customers} 
                columns={columns} 
                keyExtractor={(customer) => customer.id}
              />
              <div className="p-4 border-t border-surface-dark-lighter flex items-center justify-between">
                <p className="text-white/60 text-sm">
                  Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total} customers
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-4 py-2 rounded-lg bg-surface-dark-lighter border border-surface-dark-lighter text-white hover:bg-surface-dark-lighter/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setPage((p) => p + 1)}
                    disabled={page * limit >= total}
                    className="px-4 py-2 rounded-lg bg-surface-dark-lighter border border-surface-dark-lighter text-white hover:bg-surface-dark-lighter/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

