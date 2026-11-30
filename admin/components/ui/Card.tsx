import type { ReactNode } from 'react';

/** A titled panel. */
export function Card({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="bg-surface-dark rounded-xl border border-white/5 p-6">
      {(title || action) && (
        <div className="flex items-center justify-between mb-4">
          {title && <h2 className="text-white text-lg font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** A labelled value in a detail card. */
export function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <p className="text-white/40 text-xs uppercase tracking-wider">{label}</p>
      <p className="text-white mt-1">{value ?? '—'}</p>
    </div>
  );
}
