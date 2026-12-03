'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { transactionsApi, type Transaction, type TransactionSource } from '@/lib/api';
import { GYM_TZ, gymDateKey, gymToday } from '@/lib/dates';
import Icon from '@/components/ui/Icon';

const SHOWN = 6;

const SOURCE_LABELS: Record<TransactionSource, string> = {
  membership: 'Membership',
  addon: 'Add-on',
  drop_in: 'Drop-in',
  inventory: 'Inventory sale',
  other: 'Other',
};

/** Paid income, as revenue counts it: not cancelled, refunded or still pending. */
function isPaid(tx: Transaction): boolean {
  return !['cancelled', 'refunded', 'pending'].includes(tx.paymentStatus ?? 'paid');
}

/** "Add-on · Sauna", as the desktop names what a payment was for. */
function whatFor(tx: Transaction): string {
  if (!tx.source || tx.source === 'other') return tx.description || tx.category || 'Payment';
  return tx.sourceName ? `${SOURCE_LABELS[tx.source]} · ${tx.sourceName}` : SOURCE_LABELS[tx.source];
}

/** "10:42" today, "Yesterday", or "3 Dec" further back, in gym time. */
function when(iso: string): string {
  const day = gymDateKey(iso);
  const today = gymToday();
  if (day === today) {
    return new Date(iso).toLocaleTimeString('en-GB', { timeZone: GYM_TZ, hour: '2-digit', minute: '2-digit' });
  }
  const y = new Date(`${today}T00:00:00Z`);
  y.setUTCDate(y.getUTCDate() - 1);
  if (day === y.toISOString().slice(0, 10)) return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-GB', { timeZone: GYM_TZ, day: 'numeric', month: 'short' });
}

const etb = (n: number) => `${Math.round(n).toLocaleString()} ETB`;

/** The latest paid income, newest first, each opening its transaction. */
export default function RecentPayments() {
  const [items, setItems] = useState<Transaction[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    transactionsApi
      // A few extra, since cancelled or pending ones are left out.
      .getAll({ page: 1, limit: SHOWN * 2, transactionType: 'income' })
      .then((r) => alive && setItems(r.data.filter(isPaid).slice(0, SHOWN)))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter p-6">
      <div className="mb-4 flex items-center gap-2">
        <h3 className="text-white font-semibold flex items-center gap-2 mr-auto">
          <Icon name="receipt_long" className="text-orange-400" />
          Latest payments
        </h3>
        <Link href="/transactions" className="text-sm text-white/50 hover:text-white inline-flex items-center gap-0.5">
          All
          <Icon name="chevron_right" className="text-base" />
        </Link>
      </div>
      {error ? (
        <p className="text-white/40 text-sm">Could not load payments.</p>
      ) : !items ? (
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-10 bg-surface-dark-lighter rounded animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="text-white/40 text-sm">No payments yet.</p>
      ) : (
        <ul className="divide-y divide-surface-dark-lighter -mx-2">
          {items.map((tx) => (
            <li key={tx.id}>
              <Link href={`/transactions/${tx.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-white/[0.04]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">{tx.member?.fullName ?? 'Walk-in'}</span>
                  <span className="block truncate text-xs text-white/45">{whatFor(tx)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-semibold text-emerald-400 tabular-nums">{etb(tx.amount)}</span>
                  <span className="block text-xs text-white/40">{when(tx.transactionDate)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
