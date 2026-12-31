'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { staffApi, type BroughtIn, type StaffAttendance, type StaffOverviewRow } from '@/lib/api';
import Modal, { Chip } from '@/components/ui/Modal';
import { GYM_TZ } from '@/lib/dates';
import { formatDay } from '@/lib/periods';
import { LEVEL_TEXT } from './levels';
import { groupScans, ScanTable } from './ScanRows';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { timeZone: GYM_TZ, day: 'numeric', month: 'short', year: 'numeric' });

/** One person over the page's period: their days, and the people they brought in. */
export default function StaffDetailModal({
  person,
  startOn,
  from,
  to,
  salesTarget,
  onClose,
}: {
  person: StaffOverviewRow;
  startOn: 'attendance' | 'brought';
  from: string;
  to: string;
  salesTarget: number;
  onClose: () => void;
}) {
  const hasBrought = person.isSales || person.brought.membersEver > 0 || person.brought.prospects > 0;
  const [tab, setTab] = useState<'attendance' | 'brought'>(startOn);
  const a = person.attendance;
  return (
    <Modal
      size="lg"
      title={person.fullName}
      subtitle={`${person.role ?? 'No role'} · ${formatDay(from)} to ${formatDay(to)}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        {hasBrought && (
          <div className="flex gap-1.5">
            <Chip on={tab === 'brought'} onClick={() => setTab('brought')}>
              People brought in
            </Chip>
            <Chip on={tab === 'attendance'} onClick={() => setTab('attendance')}>
              Attendance
            </Chip>
          </div>
        )}
        {tab === 'attendance' ? (
          <>
            <p className="text-white/60 text-sm">
              Came <strong className={a.level ? LEVEL_TEXT[a.level] : 'text-white'}>{a.present} days</strong>
              {a.expected > 0 && ` and missed ${a.missed} of ${a.expected} work days`}.
            </p>
            <Days id={person.id} from={from} to={to} />
          </>
        ) : (
          <>
            <p className="text-white/60 text-sm">
              <strong className={person.brought.level ? LEVEL_TEXT[person.brought.level] : 'text-white'}>
                {person.brought.members} new member{person.brought.members === 1 ? '' : 's'}
              </strong>{' '}
              and {person.brought.prospects} prospect{person.brought.prospects === 1 ? '' : 's'} in these days, {person.brought.membersEver}{' '}
              members in all.
              {person.isSales && ` The target is ${salesTarget} new members in 30 days.`}
            </p>
            <People id={person.id} from={from} to={to} />
          </>
        )}
      </div>
    </Modal>
  );
}

function Days({ id, from, to }: { id: number; from: string; to: string }) {
  const [records, setRecords] = useState<StaffAttendance[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    staffApi
      .getAttendanceByStaff(id, from, to)
      .then((r) => alive && setRecords(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id, from, to]);
  const days = useMemo(() => groupScans(records ?? []).reverse(), [records]);
  if (failed) return <p className="text-red-400 text-sm">Could not load the attendance. Close this and try again.</p>;
  if (!records) return <p className="text-white/50 text-sm">Loading…</p>;
  if (days.length === 0) return <p className="text-white/50 text-sm">No check-ins in these days.</p>;
  return (
    <ScanTable
      groups={days}
      leadHeader="Day"
      lead={(g) => formatDay(g.day, { weekday: 'short', day: 'numeric', month: 'short' })}
    />
  );
}

function People({ id, from, to }: { id: number; from: string; to: string }) {
  const [found, setFound] = useState<BroughtIn | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    staffApi
      .brought(id, from, to)
      .then((r) => alive && setFound(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id, from, to]);
  if (failed) return <p className="text-red-400 text-sm">Could not load who they brought in. Close this and try again.</p>;
  if (!found) return <p className="text-white/50 text-sm">Loading…</p>;
  const row = 'flex items-center justify-between gap-3 px-3 py-2.5 text-sm';
  return (
    <div className="space-y-4">
      {found.members && (
        <section className="space-y-2">
          <h3 className="text-white text-sm font-semibold">Members who joined ({found.members.length})</h3>
          {found.members.length === 0 ? (
            <p className="text-white/50 text-sm">None in these days.</p>
          ) : (
            <ul className="divide-y divide-white/5 rounded-lg border border-white/5">
              {found.members.map((m) => (
                <li key={m.id}>
                  <Link href={`/members/${m.id}`} className={`${row} hover:bg-primary/5`}>
                    <span className="min-w-0">
                      <span className="block truncate text-white">{m.fullName}</span>
                      <span className="block text-white/40 text-xs">
                        {m.serviceName ?? 'No package'} · {m.status}
                      </span>
                    </span>
                    <span className="shrink-0 text-white/50 text-xs">{day(m.joinedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {found.prospects && (
        <section className="space-y-2">
          <h3 className="text-white text-sm font-semibold">Prospects ({found.prospects.length})</h3>
          {found.prospects.length === 0 ? (
            <p className="text-white/50 text-sm">None in these days.</p>
          ) : (
            <ul className="divide-y divide-white/5 rounded-lg border border-white/5">
              {found.prospects.map((p) => (
                <li key={p.id} className={row}>
                  <span className="min-w-0">
                    <span className="block truncate text-white">{p.fullName}</span>
                    <span className="block text-white/40 text-xs">{p.status}</span>
                  </span>
                  <span className="shrink-0 text-white/50 text-xs">{day(p.registeredAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
