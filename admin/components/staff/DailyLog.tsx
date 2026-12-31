'use client';

import { useEffect, useMemo, useState } from 'react';
import { staffApi, type StaffAttendance } from '@/lib/api';
import { gymToday } from '@/lib/dates';
import { formatDay } from '@/lib/periods';
import { field } from './shared';
import { groupScans, ScanTable } from './ScanRows';

/** Everyone who checked in on one day. */
export default function DailyLog() {
  const today = gymToday();
  const [day, setDay] = useState(today);
  const [loaded, setLoaded] = useState<{ day: string; records: StaffAttendance[] | null } | null>(null);
  useEffect(() => {
    if (!day) return;
    let alive = true;
    staffApi
      .getAttendanceByDate(day)
      .then((records) => alive && setLoaded({ day, records }))
      .catch(() => alive && setLoaded({ day, records: null }));
    return () => {
      alive = false;
    };
  }, [day]);
  const groups = useMemo(() => groupScans(loaded?.records ?? []), [loaded]);
  return (
    <section className="bg-surface-dark rounded-xl border border-surface-dark-lighter p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-white font-semibold mr-auto">
          {day === today ? 'Checked in today' : `Checked in on ${day ? formatDay(day) : '…'}`}
          {loaded?.day === day && groups.length > 0 && (
            <span className="ml-2 text-white/40 text-sm font-normal">
              {groups.length} {groups.length === 1 ? 'person' : 'people'}
            </span>
          )}
        </h2>
        {day !== today && (
          <button type="button" onClick={() => setDay(today)} className="text-primary text-sm hover:underline">
            Today
          </button>
        )}
        <input type="date" aria-label="Day" value={day} max={today} onChange={(e) => setDay(e.target.value)} className={field} />
      </div>
      {loaded?.day !== day ? (
        <p className="text-white/50 text-sm">Loading…</p>
      ) : !loaded.records ? (
        <p className="text-red-400 text-sm">Could not load this day.</p>
      ) : groups.length === 0 ? (
        <p className="text-white/40 text-sm">Nobody checked in.</p>
      ) : (
        <ScanTable groups={groups} leadHeader="Staff" lead={(g) => g.name} />
      )}
    </section>
  );
}
