'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { membersApi, servicesApi, Member, MemberStats, PaginatedResponse, Service } from '@/lib/api';
import DataTable, { Pagination, type Column } from '@/components/admin/DataTable';
import StatsCard from '@/components/admin/StatsCard';
import { useAuth } from '@/contexts/AuthContext';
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

type MemberStatus = 'active' | 'inactive' | 'frozen' | 'pending' | 'expired';
const STATUS_OPTIONS: Array<{ value: MemberStatus; label: string; dot: string }> = [
  { value: 'active', label: 'Active', dot: 'bg-emerald-400' },
  { value: 'inactive', label: 'Inactive', dot: 'bg-red-400' },
  { value: 'frozen', label: 'Frozen', dot: 'bg-sky-400' },
  { value: 'pending', label: 'Pending', dot: 'bg-amber-400' },
  { value: 'expired', label: 'Expired', dot: 'bg-white/40' },
];

interface MemberFilter {
  status: MemberStatus | null;
  serviceId: number | null;
}

export default function MembersPage() {
  const router = useRouter();
  // Member totals and contact details need their own permissions; the API strips or
  // refuses them as well.
  const { can } = useAuth();
  const showStats = can('members.stats.view');
  const showContact = can('members.contact.view');
  const [members, setMembers] = useState<PaginatedResponse<Member> | null>(null);
  const [stats, setStats] = useState<MemberStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const query = useDebounced(search.trim());
  const [filter, setFilter] = useState<MemberFilter>({ status: null, serviceId: null });
  const [showFilters, setShowFilters] = useState(false);
  const [services, setServices] = useState<Service[]>([]);
  const [page, setPage] = useState(1);
  const limit = 10;

  const fetchMembers = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await membersApi.getAll({
        page,
        limit,
        search: query || undefined,
        status: filter.status ?? undefined,
        serviceId: filter.serviceId ?? undefined,
      });
      setMembers(data);
    } catch (err) {
      console.error('Failed to fetch members:', err);
    } finally {
      setIsLoading(false);
    }
  }, [page, query, filter]);

  const fetchStats = useCallback(async () => {
    if (!showStats) return;
    try {
      const data = await membersApi.getStats();
      setStats(data);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  }, [showStats]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    servicesApi
      .getAll({ limit: 100 })
      .then((r) => setServices(r.data))
      .catch(() => {});
  }, []);

  const applyFilter = (f: MemberFilter) => {
    setFilter(f);
    setPage(1);
  };
  const serviceName = (id: number) => services.find((s) => s.id === id)?.name ?? 'Package';

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      inactive: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
      frozen: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
      pending: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      expired: 'bg-red-500/10 text-red-400 border-red-500/20',
    };
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${
          styles[status] || styles.inactive
        }`}
      >
        {status}
      </span>
    );
  };

  const allColumns: Column<Member>[] = [
    {
      key: 'fullName',
      header: 'Member',
      render: (member: Member) => (
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <Icon name="person" className="text-lg" />
          </div>
          <div>
            <p className="text-white font-medium">{member.fullName}</p>
            <p className="text-white/40 text-xs">{member.memberId}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (member: Member) => member.phone || '-',
    },
    {
      key: 'serviceType',
      header: 'Service',
      render: (member: Member) => (
        <span className="text-white/80">{member.serviceType || '-'}</span>
      ),
    },

    {
      key: 'status',
      header: 'Status',
      render: (member: Member) => getStatusBadge(member.status),
    },
    {
      key: 'startDate',
      header: 'Starts',
      render: (member: Member) =>
        member.startDate
          ? new Date(member.startDate).toLocaleDateString('en-GB', { timeZone: GYM_TZ })
          : '-',
    },
    {
      key: 'endDate',
      header: 'Expires',
      render: (member: Member) =>
        member.endDate
          ? new Date(member.endDate).toLocaleDateString('en-GB', { timeZone: GYM_TZ })
          : '-',
    },
    {
      key: 'actions',
      header: '',
      className: 'w-12',
      render: () => (
        <Icon name="chevron_right" className="text-white/40" />
      ),
    },
  ];
  const columns = showContact ? allColumns : allColumns.filter((c) => c.key !== 'phone');

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-white text-2xl font-bold">Members</h1>
          <p className="text-white/60 mt-1">
            Members and their subscriptions
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      {showStats && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatsCard
          title="Total Members"
          value={stats?.totalMembers || 0}
          icon="group"
          color="primary"
          active={filter.status === null}
          onClick={() => applyFilter({ ...filter, status: null })}
        />
        <StatsCard
          title="Active"
          value={stats?.activeMembers || 0}
          icon="verified"
          color="green"
          active={filter.status === 'active'}
          onClick={() => applyFilter({ ...filter, status: 'active' })}
        />
        <StatsCard
          title="Inactive"
          value={stats?.inactiveMembers || 0}
          icon="event_busy"
          color="red"
          active={filter.status === 'inactive'}
          onClick={() => applyFilter({ ...filter, status: 'inactive' })}
        />
        <StatsCard
          title="Frozen"
          value={stats?.frozenMembers || 0}
          icon="ac_unit"
          color="orange"
          active={filter.status === 'frozen'}
          onClick={() => applyFilter({ ...filter, status: 'frozen' })}
        />
        <StatsCard
          title="Pending"
          value={stats?.pendingMembers || 0}
          icon="schedule"
          color="blue"
          active={filter.status === 'pending'}
          onClick={() => applyFilter({ ...filter, status: 'pending' })}
        />
      </div>
      )}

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
        <FiltersButton count={(filter.status ? 1 : 0) + (filter.serviceId ? 1 : 0)} onClick={() => setShowFilters(true)} />
        {filter.status && (
          <ActiveChip
            label={STATUS_OPTIONS.find((o) => o.value === filter.status)?.label ?? filter.status}
            onRemove={() => applyFilter({ ...filter, status: null })}
          />
        )}
        {filter.serviceId && (
          <ActiveChip label={serviceName(filter.serviceId)} onRemove={() => applyFilter({ ...filter, serviceId: null })} />
        )}
        <ResultCount total={members?.meta.total} noun={['member', 'members']} />
      </div>

      {showFilters && (
        <MemberFilterModal
          initial={filter}
          search={query}
          services={services}
          onClose={() => setShowFilters(false)}
          onApply={(f) => {
            applyFilter(f);
            setShowFilters(false);
          }}
        />
      )}

      {/* Members Table */}
      <div>
        <DataTable<Member>
          columns={columns}
          data={members?.data || []}
          keyExtractor={(member) => member.id}
          isLoading={isLoading}
          emptyMessage="No members found"
          onRowClick={(member) => router.push(`/members/${member.id}`)}
        />
        {members && (
          <Pagination
            currentPage={members.meta.page}
            totalPages={members.meta.totalPages}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
}







/** Status and package in one dialog; the footer counts the matches before applying. */
function MemberFilterModal({
  initial,
  search,
  services,
  onApply,
  onClose,
}: {
  initial: MemberFilter;
  /** The page's search, so the count matches what applying shows. */
  search: string;
  services: Service[];
  onApply: (f: MemberFilter) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<MemberFilter>(initial);
  const count = useLiveCount(JSON.stringify([draft, search]), () =>
    membersApi
      .getAll({
        page: 1,
        limit: 1,
        search: search || undefined,
        status: draft.status ?? undefined,
        serviceId: draft.serviceId ?? undefined,
      })
      .then((r) => r.meta.total),
  );
  return (
    <Modal
      title="Filter members"
      onClose={onClose}
      headerAction={(draft.status || draft.serviceId) && <ClearAll onClick={() => setDraft({ status: null, serviceId: null })} />}
      footer={<FilterFooter count={count} noun={['member', 'members']} onCancel={onClose} onApply={() => onApply(draft)} />}
    >
      <div className="space-y-5">
        <SingleChoice
          title="Status"
          value={draft.status}
          onChange={(status) => setDraft((d) => ({ ...d, status }))}
          options={STATUS_OPTIONS}
        />
        {services.length > 0 && (
          <SingleChoice
            title="Package"
            value={draft.serviceId}
            onChange={(serviceId) => setDraft((d) => ({ ...d, serviceId }))}
            options={services.map((s) => ({ value: s.id, label: s.name }))}
          />
        )}
      </div>
    </Modal>
  );
}
