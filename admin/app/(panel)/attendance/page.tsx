'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  attendanceApi,
  Attendance,
  AttendanceStats,
  TodayAttendance,
  PaginatedResponse,
} from '@/lib/api';
import DataTable, { Pagination, type Column } from '@/components/admin/DataTable';
import StatsCard from '@/components/admin/StatsCard';
import Icon from '@/components/ui/Icon';
import { GYM_TZ } from '@/lib/dates';
import { isOpenPeriod, period, periodInvalid, periodLabel, type Period } from '@/lib/periods';
import Modal, { ActiveChip, FilterFooter, FiltersButton, PeriodPicker, ResultCount, useLiveCount } from '@/components/ui/Modal';

const ALL_TIME = (): Period => period('all');

export default function AttendancePage() {
  const [attendance, setAttendance] = useState<PaginatedResponse<Attendance> | null>(null);
  const [stats, setStats] = useState<AttendanceStats | null>(null);
  const [today, setToday] = useState<TodayAttendance | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [range, setRange] = useState<Period>(ALL_TIME);
  const [showFilters, setShowFilters] = useState(false);
  const limit = 10;

  const fetchAttendance = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await attendanceApi.getAll({
        page,
        limit,
        startDate: range.from || undefined,
        endDate: range.to || undefined,
      });
      setAttendance(data);
    } catch (err) {
      console.error('Failed to fetch attendance:', err);
    } finally {
      setIsLoading(false);
    }
  }, [page, range]);

  const fetchStats = useCallback(async () => {
    try {
      const [statsData, todayData] = await Promise.all([
        attendanceApi.getStats(),
        attendanceApi.getToday(),
      ]);
      setStats(statsData);
      setToday(todayData);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  }, []);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const formatTime = (date: string | null | undefined) => {
    if (!date) return 'Invalid Date';
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) return 'Invalid Date';
    return dateObj.toLocaleTimeString('en-GB', { timeZone: GYM_TZ,
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDate = (date: string | null | undefined) => {
    if (!date) return 'Invalid Date';
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) return 'Invalid Date';
    return dateObj.toLocaleDateString('en-GB', { timeZone: GYM_TZ,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const columns: Column<Attendance>[] = [
    {
      key: 'member',
      header: 'Member',
      render: (record: Attendance) => (
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400">
            <Icon name="person" className="text-lg" />
          </div>
          <div>
            <p className="text-white font-medium">
              {record.member?.fullName || 'Unknown'}
            </p>
            <p className="text-white/40 text-xs">
              {record.member?.memberId || record.member?.localId || '-'}
            </p>
            <p className="text-white/50 text-xs">
              Service: {record.member?.service?.name || record.member?.serviceType || '-'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (record: Attendance) => (
        <span className="text-white/80">{formatDate(record.date)}</span>
      ),
    },
    {
      key: 'checkIn',
      header: 'Check-in',
      render: (record: Attendance) => (
        <div className="flex items-center gap-2">
          <Icon name="login" className="text-emerald-400 text-lg" />
          <span className="text-white">{formatTime(record.date)}</span>
        </div>
      ),
    },
    {
      key: 'checkOut',
      header: 'Check-out',
      render: () => (
        <span className="text-white/40">-</span>
      ),
    },
    {
      key: 'duration',
      header: 'Duration',
      render: () => <span className="text-emerald-400">In gym</span>,
    },
    {
      key: 'actions',
      header: '',
      className: 'w-12 text-right',
      render: () => (
        <Icon name="chevron_right" className="text-white/40" />
      ),
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-white text-2xl font-bold">Attendance</h1>
          <p className="text-white/60 mt-1">Member check-ins</p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Today's Check-ins"
          value={stats?.today || 0}
          icon="today"
          color="blue"
        />
        <StatsCard
          title="This Week"
          value={stats?.thisWeek || 0}
          icon="date_range"
          color="green"
        />
        <StatsCard
          title="This Month"
          value={stats?.thisMonth || 0}
          icon="calendar_month"
          color="orange"
        />
        <StatsCard
          title="Daily Average"
          value={stats?.averageDaily?.toFixed(1) || '0'}
          icon="analytics"
          color="primary"
        />
      </div>

      {/* Today's Activity */}
      <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-white font-semibold">Today&apos;s Activity</h2>
            <p className="text-white/40 text-sm">{today?.count || 0} members checked in today</p>
          </div>
          <div className="flex items-center gap-2 text-emerald-400">
            <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-sm">Live</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {today?.checkIns && today.checkIns.length > 0 ? (
            <>
              {today.checkIns.slice(0, 10).map((checkIn) => (
                <div
                  key={checkIn.id}
                  className="flex items-center gap-2 px-3 py-2 bg-surface-dark-lighter rounded-lg"
                >
                  <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                    <Icon name="person" className="text-sm" />
                  </div>
                  <div>
                    <p className="text-white text-sm font-medium">
                      {checkIn.memberName || 'Unknown'}
                    </p>
                    <p className="text-white/40 text-xs">{formatTime(checkIn.checkInTime)}</p>
                  </div>
                </div>
              ))}
              {(today.count || 0) > 10 && (
                <div className="flex items-center px-3 py-2 bg-surface-dark-lighter rounded-lg text-white/60">
                  +{(today.count || 0) - 10} more
                </div>
              )}
            </>
          ) : (
            <p className="text-white/40 text-sm">No check-ins yet today</p>
          )}
        </div>
      </div>

      {/* One Filters button, then what is applied */}
      <div className="flex flex-wrap items-center gap-2">
        <FiltersButton count={isOpenPeriod(range) ? 0 : 1} onClick={() => setShowFilters(true)} />
        <ActiveChip
          label={periodLabel(range)}
          onRemove={
            isOpenPeriod(range)
              ? undefined
              : () => {
                  setRange(ALL_TIME());
                  setPage(1);
                }
          }
        />
        <ResultCount total={attendance?.meta.total} noun={['check-in', 'check-ins']} />
      </div>

      {showFilters && (
        <AttendanceFilterModal
          initial={range}
          onClose={() => setShowFilters(false)}
          onApply={(p) => {
            setRange(p);
            setPage(1);
            setShowFilters(false);
          }}
        />
      )}

      {/* Attendance Table */}
      <div>
        <DataTable<Attendance>
          columns={columns}
          data={attendance?.data || []}
          keyExtractor={(record) => record.id}
          isLoading={isLoading}
          emptyMessage="No attendance records found"
        />
        {attendance && (
          <Pagination
            currentPage={attendance.meta.page}
            totalPages={attendance.meta.totalPages}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
}

/** The period of check-ins to list; the footer counts them before applying. */
function AttendanceFilterModal({
  initial,
  onApply,
  onClose,
}: {
  initial: Period;
  onApply: (p: Period) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Period>(initial);
  const invalid = periodInvalid(draft);
  const count = useLiveCount(
    `${draft.from}|${draft.to}`,
    () =>
      attendanceApi
        .getAll({ page: 1, limit: 1, startDate: draft.from || undefined, endDate: draft.to || undefined })
        .then((r) => r.meta.total),
    !invalid,
  );
  return (
    <Modal
      title="Filter check-ins"
      onClose={onClose}
      footer={
        <FilterFooter count={count} noun={['check-in', 'check-ins']} onCancel={onClose} onApply={() => onApply(draft)} disabled={invalid} />
      }
    >
      <PeriodPicker value={draft} onChange={setDraft} presets={['today', 'week', 'month', '7d', '30d', 'all']} />
    </Modal>
  );
}
