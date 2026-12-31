'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { potentialCustomersApi, type ProspectGroup } from '@/lib/api';
import Icon from '@/components/ui/Icon';
import { GYM_TZ } from '@/lib/dates';
import { STATUS_LABEL, STATUS_STYLE } from './status';

/** Families and companies asking to join together, and how far each has got. */
export default function GroupsTab() {
  const [groups, setGroups] = useState<ProspectGroup[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    potentialCustomersApi
      .groups()
      .then((g) => {
        if (!alive) return;
        setGroups(g);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [version]);

  if (failed) {
    return (
      <p className="text-red-400 text-sm">
        Could not load the groups.{' '}
        <button type="button" className="underline" onClick={() => setVersion((v) => v + 1)}>
          Try again
        </button>
      </p>
    );
  }
  if (!groups) return <div className="h-48 rounded-xl border border-surface-dark-lighter bg-surface-dark animate-pulse" />;
  if (groups.length === 0) {
    return (
      <div className="rounded-xl border border-surface-dark-lighter bg-surface-dark p-10 text-center text-white/50 text-sm">
        No groups yet. They appear here when reception adds one in the gym app.
      </div>
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {groups.map((g) => (
        <GroupCard key={g.localId} group={g} />
      ))}
    </div>
  );
}

function GroupCard({ group }: { group: ProspectGroup }) {
  const joined = group.people.filter((p) => p.status === 'converted').length;
  const size = Math.max(group.peopleCount ?? 0, group.people.length);
  const unnamed = size - group.people.length;
  return (
    <section className="flex flex-col rounded-xl border border-surface-dark-lighter bg-surface-dark p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="truncate text-white text-lg font-semibold">{group.name}</h2>
          <p className="mt-0.5 text-white/50 text-sm">
            {group.serviceName ?? 'No package chosen'} · noted{' '}
            {new Date(group.createdAt).toLocaleDateString('en-GB', { timeZone: GYM_TZ, day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        </div>
        <p className="shrink-0 text-right text-sm text-white/60">
          <span className={`block text-xl font-semibold tabular-nums ${joined ? 'text-emerald-400' : 'text-white'}`}>
            {joined} of {size}
          </span>
          joined
        </p>
      </div>
      {group.notes && <p className="mt-3 text-white/70 text-sm">{group.notes}</p>}
      <ul className="mt-4 divide-y divide-white/5 border-t border-white/5">
        {group.people.map((p) => (
          <li key={p.key} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              {p.member ? (
                <Link href={`/members/${p.member.id}`} className="block truncate text-white text-sm hover:text-primary">
                  {p.fullName}
                </Link>
              ) : (
                <p className="truncate text-white text-sm">{p.fullName}</p>
              )}
              <p className="truncate text-white/40 text-xs">
                {p.phoneNumber}
                {p.broughtBy && ` · brought by ${p.broughtBy.fullName}`}
              </p>
            </div>
            <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[p.status] ?? STATUS_STYLE.pending}`}>
              {STATUS_LABEL[p.status] ?? p.status}
            </span>
          </li>
        ))}
        {unnamed > 0 && (
          <li className="flex items-center gap-2 py-2.5 text-white/40 text-sm">
            <Icon name="person_add" className="text-base" />
            {unnamed} more, {unnamed === 1 ? 'name' : 'names'} not noted yet
          </li>
        )}
      </ul>
    </section>
  );
}
