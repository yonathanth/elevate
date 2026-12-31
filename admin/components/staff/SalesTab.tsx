'use client';

import { useCallback, useState } from 'react';
import { staffApi, type StaffOverviewRow } from '@/lib/api';
import DataTable, { type Column } from '@/components/admin/DataTable';
import StatsCard from '@/components/admin/StatsCard';
import Icon from '@/components/ui/Icon';
import Modal from '@/components/ui/Modal';
import { useAuth } from '@/contexts/AuthContext';
import { LEVEL_DOT, LevelPill } from './levels';
import { field, StaffName, type StaffTabProps } from './shared';

/** Who brought people in over the period: everyone in sales, and anyone else who did. */
export default function SalesTab({ data, onOpen, onTargetSaved }: StaffTabProps & { onTargetSaved: () => void }) {
  const isAdmin = useAuth().user?.role === 'admin';
  const [editing, setEditing] = useState(false);
  const close = useCallback(() => setEditing(false), []);

  const all = data?.staff ?? [];
  const rows = all
    .filter((s) => (s.active && s.isSales) || s.brought.members > 0 || s.brought.prospects > 0)
    .sort((a, b) => b.brought.members - a.brought.members || b.brought.prospects - a.brought.prospects);
  const sales = all.filter((s) => s.active && s.isSales);
  const total = (k: 'members' | 'prospects') => (data ? all.reduce((n, s) => n + s.brought[k], 0) : '—');

  const columns: Column<StaffOverviewRow>[] = [
    { key: 'staff', header: 'Staff', render: (s) => <StaffName person={s} /> },
    {
      key: 'members',
      header: 'New members',
      render: (s) => <LevelPill level={s.brought.level}>{s.brought.members}</LevelPill>,
    },
    { key: 'prospects', header: 'Prospects', render: (s) => <span className="tabular-nums">{s.brought.prospects}</span> },
    {
      key: 'ever',
      header: 'Members in all',
      className: 'hidden sm:table-cell',
      render: (s) => <span className="tabular-nums">{s.brought.membersEver}</span>,
    },
    { key: 'open', header: '', className: 'w-10', render: () => <Icon name="chevron_right" className="text-white/40" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatsCard title="New members brought in" value={total('members')} icon="person_add" color="green" />
        <StatsCard title="Prospects brought in" value={total('prospects')} subtitle="Interested, noted at the gym" icon="group" color="blue" />
        <StatsCard
          title="Sales staff on target"
          value={data ? `${sales.filter((s) => s.brought.level === 'good').length} of ${sales.length}` : '—'}
          icon="target"
          color="orange"
        />
      </div>
      {data && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-white/60 text-sm">
          <p>
            Target: <strong className="text-white">{data.salesTarget} new members</strong> each in 30 days
            {isAdmin && (
              <button type="button" onClick={() => setEditing(true)} className="ml-2 text-primary hover:underline">
                Change
              </button>
            )}
          </p>
          {(
            [
              ['good', 'On target'],
              ['fair', 'At least half'],
              ['poor', 'Under half'],
            ] as const
          ).map(([level, text]) => (
            <span key={level} className="inline-flex items-center gap-1.5 text-xs">
              <span className={`size-2 rounded-full ${LEVEL_DOT[level]}`} />
              {text}
            </span>
          ))}
        </div>
      )}
      <DataTable<StaffOverviewRow>
        columns={columns}
        data={rows}
        keyExtractor={(s) => s.id}
        isLoading={!data}
        emptyMessage="Nobody in sales, and nobody brought anyone in"
        onRowClick={onOpen}
      />
      <p className="text-white/45 text-xs">Click a person to see who they brought in. Only sales staff are coloured against the target.</p>
      {editing && data && (
        <TargetModal
          current={data.salesTarget}
          onClose={close}
          onSaved={() => {
            setEditing(false);
            onTargetSaved();
          }}
        />
      )}
    </div>
  );
}

function TargetModal({ current, onClose, onSaved }: { current: number; onClose: () => void; onSaved: () => void }) {
  const [value, setValue] = useState(String(current));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const target = Number(value);
  const valid = Number.isInteger(target) && target >= 1 && target <= 1000;
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await staffApi.setSalesTarget(target);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save');
      setBusy(false);
    }
  };
  return (
    <Modal
      title="Sales target"
      onClose={onClose}
      footer={
        <button
          type="button"
          disabled={!valid || busy}
          onClick={() => void save()}
          className="ml-auto h-10 px-5 rounded-lg bg-primary text-black font-medium hover:bg-primary/90 disabled:opacity-50"
        >
          {busy ? 'Saving…' : 'Save target'}
        </button>
      }
    >
      <label className="block space-y-1.5 text-sm text-white/60">
        <span>New members each sales person should bring in 30 days</span>
        <input type="number" min={1} max={1000} value={value} onChange={(e) => setValue(e.target.value)} className={`${field} w-full`} />
      </label>
      <p className="mt-2 text-white/40 text-xs">Shorter or longer periods use the matching share of it.</p>
      {error && <p className="mt-2 text-red-400 text-sm">{error}</p>}
    </Modal>
  );
}
