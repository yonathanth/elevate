'use client';

import { useState } from 'react';
import { payrollApi, type Payout } from '@/lib/api';
import { gymToday } from '@/lib/dates';
import { money } from './PayoutCard';

const input =
  'h-10 px-3 w-full bg-surface-dark-lighter border border-surface-dark-lighter rounded-lg text-white focus:outline-none focus:border-primary/50';

/** Records what was actually paid for a finished period, or changes or undoes it. */
export default function PayForm({ payout, methods, onDone }: { payout: Payout; methods: string[]; onDone: (message: string) => void }) {
  const a = payout.payment;
  const [editing, setEditing] = useState(!a);
  const [undoing, setUndoing] = useState(false);
  const [amount, setAmount] = useState(String(a?.paidAmount ?? payout.calculatedAmount));
  const [date, setDate] = useState(a?.paidDate ?? gymToday());
  const [method, setMethod] = useState(a?.paymentMethod ?? '');
  const [note, setNote] = useState(a?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (work: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      onDone(message);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save');
      setBusy(false);
    }
  };

  if (!editing && a) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        {error && <p className="text-red-400 text-sm w-full">{error}</p>}
        {undoing ? (
          <>
            <p className="mr-auto text-amber-300 text-sm">Undo it? The period goes back to unpaid and is worked out again.</p>
            <button type="button" onClick={() => setUndoing(false)} className="h-9 px-3 rounded-lg bg-surface-dark-lighter text-white/80 text-sm">
              Keep it
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => payrollApi.unpay(payout.id), `Undid ${payout.staffName}'s payment.`)}
              className="h-9 px-3 rounded-lg bg-red-500/15 text-red-300 hover:bg-red-500/25 text-sm disabled:opacity-50"
            >
              Undo payment
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setUndoing(true)} className="h-9 px-3 rounded-lg text-red-300 hover:bg-red-500/10 text-sm">
              Undo payment
            </button>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="h-9 px-3 rounded-lg bg-surface-dark-lighter text-white/80 hover:text-white text-sm"
            >
              Change payment
            </button>
          </>
        )}
      </div>
    );
  }

  const paid = Number(amount);
  const valid = amount !== '' && Number.isFinite(paid) && paid >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(date);
  const differs = valid && Math.abs(paid - payout.calculatedAmount) >= 0.005;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid)
          void run(
            () => payrollApi.pay(payout.id, { paidAmount: paid, paidDate: date, paymentMethod: method || null, note: note.trim() || null }),
            `Recorded ${money(paid)} paid to ${payout.staffName}.`,
          );
      }}
      className="space-y-3 border-t border-surface-dark-lighter pt-3"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm text-white/60 space-y-1">
          <span>Amount paid (ETB)</span>
          <input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={input} />
        </label>
        <label className="text-sm text-white/60 space-y-1">
          <span>Paid on</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
        </label>
        <label className="text-sm text-white/60 space-y-1">
          <span>Method</span>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={input}>
            <option value="">Not recorded</option>
            {/* A method since removed still shows on a payment that used it. */}
            {[...new Set([...methods, ...(a?.paymentMethod ? [a.paymentMethod] : [])])].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block text-sm text-white/60 space-y-1">
        <span>{differs ? `Why not the calculated ${money(payout.calculatedAmount)}? (e.g. an advance or bonus)` : 'Note (optional)'}</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} className={input} />
      </label>
      {error && <p className="text-red-400 text-sm">{error}</p>}
      <div className="flex flex-wrap items-center gap-2 justify-end">
        <p className="mr-auto text-white/40 text-xs">This records the payment; it does not send money.</p>
        {a && (
          <button type="button" onClick={() => setEditing(false)} className="h-10 px-4 rounded-lg bg-surface-dark-lighter text-white/80 hover:text-white">
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={busy || !valid}
          className="h-10 px-4 bg-primary text-black rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50"
        >
          {busy ? 'Saving…' : a ? 'Save payment' : 'Mark as paid'}
        </button>
      </div>
    </form>
  );
}
