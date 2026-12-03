'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  staffApi,
  Staff,
  StaffAttendance,
  PaginatedResponse,
} from '@/lib/api';
import DataTable, { Pagination, type Column } from '@/components/admin/DataTable';
import StatsCard from '@/components/admin/StatsCard';
import { useAuth } from '@/contexts/AuthContext';
import Icon from '@/components/ui/Icon';
import { GYM_TZ, gymToday, gymTodayLocal } from '@/lib/dates';
import { formatDay } from '@/lib/periods';
import Modal, {
  ActiveChip,
  Chip,
  ChipGroup,
  DateRangeInputs,
  FilterFooter,
  FiltersButton,
  ResultCount,
  SearchField,
  useDebounced,
} from '@/components/ui/Modal';

function yesterday(): string {
  const d = gymTodayLocal();
  d.setDate(d.getDate() - 1);
  return toDateOnly(d);
}

function dayLabel(day: string): string {
  if (day === gymToday()) return 'Today';
  if (day === yesterday()) return 'Yesterday';
  return formatDay(day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

/** Which day's staff check-ins to show. */
function DayModal({ initial, onApply, onClose }: { initial: string; onApply: (day: string) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(initial);
  const today = gymToday();
  const yday = yesterday();
  return (
    <Modal
      title="Daily log date"
      onClose={onClose}
      footer={<FilterFooter onCancel={onClose} onApply={() => onApply(draft)} disabled={!draft || draft > today} />}
    >
      <div className="space-y-4">
        <ChipGroup title="Day">
          <Chip on={draft === today} onClick={() => setDraft(today)}>
            Today
          </Chip>
          <Chip on={draft === yday} onClick={() => setDraft(yday)}>
            Yesterday
          </Chip>
        </ChipGroup>
        <label className="block space-y-1">
          <span className="block text-white/50 text-xs">Or pick a day</span>
          <input
            type="date"
            value={draft}
            max={today}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full h-10 px-3 bg-surface-dark-lighter border border-surface-dark-lighter rounded-lg text-white focus:outline-none focus:border-primary/50"
          />
        </label>
      </div>
    </Modal>
  );
}

function toDateOnly(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMonthRange(): { from: string; to: string } {
  const d = gymTodayLocal();
  const from = new Date(d.getFullYear(), d.getMonth(), 1);
  const to = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { from: toDateOnly(from), to: toDateOnly(to) };
}

function getWeekRange(): { from: string; to: string } {
  const d = gymTodayLocal();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const from = new Date(d.getFullYear(), d.getMonth(), diff);
  const to = new Date(from);
  to.setDate(to.getDate() + 6);
  return { from: toDateOnly(from), to: toDateOnly(to) };
}

export default function StaffPage() {
  // Staff phone numbers need staff.contact.view; the API strips them too.
  const { can } = useAuth();
  const showPhones = can('staff.contact.view');
  const [staff, setStaff] = useState<PaginatedResponse<Staff> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const query = useDebounced(search.trim());
  const [showDay, setShowDay] = useState(false);
  const [page, setPage] = useState(1);
  const limit = 10;

  const [dateInput, setDateInput] = useState(() => gymToday());
  const [dailyRecords, setDailyRecords] = useState<StaffAttendance[]>([]);
  const [dailyLoading, setDailyLoading] = useState(false);

  const [historyStaff, setHistoryStaff] = useState<Staff | null>(null);
  const [historyRangePreset, setHistoryRangePreset] = useState<'week' | 'month' | 'custom'>('month');
  const [historyFrom, setHistoryFrom] = useState(() => getMonthRange().from);
  const [historyTo, setHistoryTo] = useState(() => getMonthRange().to);
  const [historyRecords, setHistoryRecords] = useState<StaffAttendance[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchStaff = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await staffApi.getAll({
        page,
        limit,
        search: query || undefined,
      });
      setStaff(data);
    } catch (err) {
      console.error('Failed to fetch staff:', err);
    } finally {
      setIsLoading(false);
    }
  }, [page, query]);

  const fetchDailyLog = useCallback(async () => {
    if (!dateInput) return;
    setDailyLoading(true);
    try {
      const list = await staffApi.getAttendanceByDate(dateInput);
      setDailyRecords(list);
    } catch (err) {
      console.error('Failed to fetch staff attendance by date:', err);
      setDailyRecords([]);
    } finally {
      setDailyLoading(false);
    }
  }, [dateInput]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  useEffect(() => {
    fetchDailyLog();
  }, [fetchDailyLog]);

  const fetchHistory = useCallback(async () => {
    if (!historyStaff) return;
    setHistoryLoading(true);
    try {
      const list = await staffApi.getAttendanceByStaff(historyStaff.id, historyFrom, historyTo);
      setHistoryRecords(list);
    } catch (err) {
      console.error('Failed to fetch staff attendance history:', err);
      setHistoryRecords([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [historyStaff, historyFrom, historyTo]);

  useEffect(() => {
    if (historyStaff) {
      fetchHistory();
    }
  }, [historyStaff, historyFrom, historyTo, fetchHistory]);

  useEffect(() => {
    if (historyRangePreset === 'week') {
      const { from, to } = getWeekRange();
      setHistoryFrom(from);
      setHistoryTo(to);
    } else if (historyRangePreset === 'month') {
      const { from, to } = getMonthRange();
      setHistoryFrom(from);
      setHistoryTo(to);
    }
  }, [historyRangePreset]);

  const historyByDay = useMemo(() => {
    const map = new Map<string, StaffAttendance[]>();
    for (const r of historyRecords) {
      const day = r.scannedAt ? r.scannedAt.slice(0, 10) : '';
      if (!map.has(day)) map.set(day, []);
      map.get(day)!.push(r);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [historyRecords]);

  const historyDaysWithAttendance = useMemo(() => historyByDay.length, [historyByDay]);
  const historyTotalDays = useMemo(() => {
    if (!historyFrom || !historyTo) return 0;
    const from = new Date(historyFrom);
    const to = new Date(historyTo);
    return Math.max(0, Math.ceil((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000)) + 1);
  }, [historyFrom, historyTo]);

  const formatTime = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('en-GB', { timeZone: GYM_TZ, hour: '2-digit', minute: '2-digit' });
  };

  const todayStr = gymToday();
  const isToday = dateInput === todayStr;
  const todayCount = isToday ? dailyRecords.length : undefined;

  const allColumns: Column<Staff>[] = [
    {
      key: 'staff',
      header: 'Staff',
      render: (s: Staff) => (
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <Icon name="badge" className="text-lg" />
          </div>
          <div>
            <p className="text-white font-medium">{s.fullName}</p>
            <p className="text-white/40 text-xs">ID {s.localId}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (s: Staff) => (s.role ? s.role : '—'),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (s: Staff) => (s.phoneNumber ? s.phoneNumber : '—'),
    },
    {
      key: 'actions',
      header: '',
      className: 'w-32 text-right',
      render: (s: Staff) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setHistoryStaff(s);
            setHistoryRangePreset('month');
            const { from, to } = getMonthRange();
            setHistoryFrom(from);
            setHistoryTo(to);
          }}
          className="text-primary hover:text-primary/80 text-sm font-medium"
        >
          Attendance history
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-white text-2xl font-bold">Staff</h1>
          <p className="text-white/60 mt-1">
            Staff and their attendance
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatsCard
          title="Total staff"
          value={staff?.meta?.total ?? 0}
          icon="group"
          color="blue"
        />
        <StatsCard
          title="Check-ins today"
          value={todayCount ?? '—'}
          icon="login"
          color="green"
        />
      </div>

      {/* Staff list */}
      <div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchField
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search name, phone or role"
          />
          <ResultCount total={staff?.meta.total} noun={['person', 'people']} />
        </div>
        <DataTable<Staff>
          columns={showPhones ? allColumns : allColumns.filter((c) => c.key !== 'phone')}
          data={staff?.data ?? []}
          keyExtractor={(s) => s.id}
          isLoading={isLoading}
          emptyMessage="No staff found"
        />
        {staff && (
          <Pagination
            currentPage={staff.meta.page}
            totalPages={staff.meta.totalPages}
            onPageChange={setPage}
          />
        )}
      </div>

      {/* Daily log */}
      <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 className="text-white font-semibold mr-auto">Daily log (staff check-ins)</h2>
          <FiltersButton count={dateInput === gymToday() ? 0 : 1} onClick={() => setShowDay(true)} />
          <ActiveChip
            label={dayLabel(dateInput)}
            onRemove={dateInput === gymToday() ? undefined : () => setDateInput(gymToday())}
          />
        </div>
        {showDay && (
          <DayModal
            initial={dateInput}
            onClose={() => setShowDay(false)}
            onApply={(d) => {
              setDateInput(d);
              setShowDay(false);
            }}
          />
        )}
        {dailyLoading ? (
          <div className="text-white/60 py-4">Loading...</div>
        ) : dailyRecords.length === 0 ? (
          <p className="text-white/40 text-sm">No staff attendance for this date</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {dailyRecords.map((record) => (
              <div
                key={record.id}
                className="flex items-center gap-2 px-3 py-2 bg-surface-dark-lighter rounded-lg"
              >
                <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <Icon name="badge" className="text-sm" />
                </div>
                <div>
                  <p className="text-white text-sm font-medium">
                    {record.staff?.fullName ?? 'Unknown'}
                  </p>
                  <p className="text-white/40 text-xs">{formatTime(record.scannedAt)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Attendance history modal */}
      {historyStaff && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
          onClick={() => setHistoryStaff(null)}
        >
          <div
            className="bg-surface-dark rounded-xl border border-surface-dark-lighter max-w-lg w-full max-h-[85vh] overflow-auto shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-surface-dark-lighter flex items-center justify-between">
              <h3 className="text-white font-semibold text-lg">
                Attendance history – {historyStaff.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryStaff(null)}
                className="text-white/60 hover:text-white p-1"
              >
                <Icon name="close" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <ChipGroup title="Period">
                <Chip on={historyRangePreset === 'week'} onClick={() => setHistoryRangePreset('week')}>
                  This week
                </Chip>
                <Chip on={historyRangePreset === 'month'} onClick={() => setHistoryRangePreset('month')}>
                  This month
                </Chip>
                <Chip on={historyRangePreset === 'custom'} onClick={() => setHistoryRangePreset('custom')}>
                  Custom
                </Chip>
              </ChipGroup>
              {historyRangePreset === 'custom' && (
                <DateRangeInputs
                  from={historyFrom}
                  to={historyTo}
                  onChange={(f, t) => {
                    setHistoryFrom(f);
                    setHistoryTo(t);
                  }}
                />
              )}
              <div className="text-white/60 text-sm">
                <strong className="text-white">{historyDaysWithAttendance}</strong>
                {' / '}
                {historyTotalDays} days with attendance in range
              </div>
              {historyLoading ? (
                <div className="text-white/60 py-4">Loading...</div>
              ) : historyByDay.length === 0 ? (
                <p className="text-white/40 text-sm">No attendance in this range</p>
              ) : (
                <div className="space-y-3">
                  {historyByDay.map(([day, records]) => (
                    <div
                      key={day}
                      className="p-3 bg-surface-dark-lighter rounded-lg border border-surface-dark-lighter"
                    >
                      <div className="font-medium text-white text-sm mb-2">
                        {new Date(day).toLocaleDateString('en-GB', { timeZone: GYM_TZ,
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                      <div className="flex flex-col gap-1">
                        {records.map((r, idx) => (
                          <div
                            key={r.id}
                            className="text-white/70 text-xs"
                          >
                            {records.length > 1 && idx % 2 === 0
                              ? 'Check-in'
                              : records.length > 1 && idx % 2 === 1
                                ? 'Check-out'
                                : 'Check-in'}{' '}
                            {formatTime(r.scannedAt)}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
