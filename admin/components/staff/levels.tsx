import type { ReactNode } from 'react';
import type { Level } from '@/lib/api';

export const LEVEL_TEXT: Record<Level, string> = {
  good: 'text-emerald-400',
  fair: 'text-amber-300',
  poor: 'text-red-400',
};
export const LEVEL_DOT: Record<Level, string> = {
  good: 'bg-emerald-400',
  fair: 'bg-amber-400',
  poor: 'bg-red-400',
};
const LEVEL_PILL: Record<Level, string> = {
  good: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  fair: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  poor: 'border-red-500/30 bg-red-500/10 text-red-300',
};

/** A figure in green, yellow or red; plain when it is not being judged. */
export function LevelPill({ level, children, title }: { level: Level | null; children: ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums whitespace-nowrap ${
        level ? LEVEL_PILL[level] : 'border-white/10 text-white/60'
      }`}
    >
      {children}
    </span>
  );
}
