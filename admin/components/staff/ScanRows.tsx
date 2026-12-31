'use client';

import { useState, type ReactNode } from 'react';
import type { StaffAttendance } from '@/lib/api';
import Icon from '@/components/ui/Icon';
import { GYM_TZ, gymDateKey } from '@/lib/dates';

/** One person's scans on one gym day, oldest first. */
export interface ScanDay {
  key: string;
  staffId: number;
  day: string;
  name: string;
  scans: StaffAttendance[];
}

/** One group per person per day, in the order each is first met. */
export function groupScans(records: StaffAttendance[]): ScanDay[] {
  const groups = new Map<string, ScanDay>();
  for (const r of records) {
    const day = gymDateKey(r.scannedAt);
    const key = `${r.staffId}-${day}`;
    const g = groups.get(key);
    if (g) g.scans.push(r);
    else groups.set(key, { key, staffId: r.staffId, day, name: r.staff?.fullName ?? 'Unknown', scans: [r] });
  }
  for (const g of groups.values()) g.scans.sort((a, b) => a.scannedAt.localeCompare(b.scannedAt));
  return [...groups.values()];
}

export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-GB', { timeZone: GYM_TZ, hour: '2-digit', minute: '2-digit' });
}

/** Days as rows: first scan in, last scan out, and every scan behind a button. */
export function ScanTable({ groups, leadHeader, lead }: { groups: ScanDay[]; leadHeader: string; lead: (g: ScanDay) => ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-white/5">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-white/2 text-left text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-white/45">
            <th className="px-3 py-2.5">{leadHeader}</th>
            <th className="px-3 py-2.5">First in</th>
            <th className="px-3 py-2.5">Last out</th>
            <th className="px-3 py-2.5" />
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {groups.map((g) => (
            <ScanRow key={g.key} group={g} lead={lead(g)} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ScanRow({ group, lead }: { group: ScanDay; lead: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { scans } = group;
  return (
    <>
      <tr>
        <td className="px-3 py-2.5 text-white">{lead}</td>
        <td className="px-3 py-2.5 tabular-nums text-white/80">{clock(scans[0].scannedAt)}</td>
        {/* One scan is an arrival; there is no leaving time to show yet. */}
        <td className="px-3 py-2.5 tabular-nums text-white/80">
          {scans.length > 1 ? clock(scans[scans.length - 1].scannedAt) : <span className="text-white/30">—</span>}
        </td>
        <td className="px-3 py-2.5 text-right">
          {scans.length > 1 && (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-white/60 hover:text-white"
            >
              {scans.length} check-ins
              <Icon name={open ? 'expand_less' : 'expand_more'} className="text-base" />
            </button>
          )}
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={4} className="px-3 pb-3 pt-0">
            <div className="flex flex-wrap gap-1.5">
              {scans.map((s) => (
                <span key={s.id} className="rounded-md bg-surface-dark-lighter px-2 py-1 text-xs tabular-nums text-white/80">
                  {clock(s.scannedAt)}
                </span>
              ))}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
