'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Icon from '@/components/ui/Icon';
import { PERIOD_LABELS, period, type Period, type PeriodKey } from '@/lib/periods';

/**
 * The panel's dialog: a bottom sheet on phones, a centred card from `sm` up. Closes on
 * Escape and on a backdrop click. `footer` stays pinned while the body scrolls.
 */
export default function Modal({
  title,
  subtitle,
  headerAction,
  footer,
  onClose,
  children,
  size = 'md',
}: {
  title: string;
  subtitle?: ReactNode;
  /** Small action beside the close button, e.g. "Clear all". */
  headerAction?: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  size?: 'md' | 'lg';
}) {
  const titleId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className={`bg-surface-dark flex w-full flex-col overflow-hidden border border-surface-dark-lighter shadow-2xl max-h-[88dvh] rounded-t-2xl sm:rounded-2xl ${
          size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg'
        }`}
      >
        <div className="flex items-start gap-3 px-5 pt-5 pb-3">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-white text-base font-semibold">
              {title}
            </h2>
            {subtitle && <p className="text-white/50 text-sm mt-0.5">{subtitle}</p>}
          </div>
          {headerAction}
          <button onClick={onClose} aria-label="Close" className="-mr-1 p-1 text-white/50 hover:text-white">
            <Icon name="close" className="text-xl" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer && (
          <div className="flex items-center gap-2 border-t border-surface-dark-lighter px-5 py-3">{footer}</div>
        )}
      </div>
    </div>
  );
}

/** A toggle pill for filter choices. */
export function Chip({
  on,
  onClick,
  children,
  dot,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  dot?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
        on
          ? 'border-primary/60 bg-primary/15 text-[#c8ffd0]'
          : 'border-white/10 text-white/70 hover:border-white/25 hover:text-white'
      }`}
    >
      {dot && <span className={`size-2 rounded-full ${dot}`} />}
      {children}
    </button>
  );
}

/** A titled group of chips inside a filter dialog. */
export function ChipGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-white/45 text-[11px] font-semibold uppercase tracking-[0.1em] mb-2">{title}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  );
}

/** The toolbar button that opens a filter dialog, with a count of active filters. */
export function FiltersButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-10 px-4 inline-flex items-center gap-2 rounded-lg border text-sm font-medium transition-colors ${
        count > 0
          ? 'border-primary/50 bg-primary/10 text-white'
          : 'border-white/10 bg-surface-dark-lighter text-white/80 hover:text-white'
      }`}
    >
      <Icon name="tune" className="text-lg" />
      Filters
      {count > 0 && (
        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-[#031a07] text-[11px] font-bold inline-grid place-items-center">
          {count}
        </span>
      )}
    </button>
  );
}

/** An applied filter shown under the toolbar; the × removes just that one. */
export function ActiveChip({ label, onRemove }: { label: string; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] pl-3 pr-1.5 py-1 text-xs text-white/80">
      {label}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className="grid place-items-center rounded-full p-0.5 text-white/50 hover:bg-white/10 hover:text-white"
        >
          <Icon name="close" className="text-sm" />
        </button>
      )}
    </span>
  );
}

const dateField =
  'w-full h-10 px-3 bg-surface-dark-lighter border border-surface-dark-lighter rounded-lg text-white focus:outline-none focus:border-primary/50';

/** From / To date inputs, with a note when they are the wrong way round. */
export function DateRangeInputs({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="block text-white/50 text-xs">From</span>
          <input type="date" value={from} max={to || undefined} onChange={(e) => onChange(e.target.value, to)} className={dateField} />
        </label>
        <label className="space-y-1">
          <span className="block text-white/50 text-xs">To</span>
          <input type="date" value={to} min={from || undefined} onChange={(e) => onChange(from, e.target.value)} className={dateField} />
        </label>
      </div>
      {from && to && from > to && <p className="text-red-400 text-xs">&ldquo;From&rdquo; is after &ldquo;To&rdquo;.</p>}
    </div>
  );
}

/** Preset chips for a date range, plus From/To when Custom is picked. */
export function PeriodPicker({
  value,
  onChange,
  presets,
  title = 'Period',
}: {
  value: Period;
  onChange: (p: Period) => void;
  presets: Exclude<PeriodKey, 'custom'>[];
  title?: string;
}) {
  return (
    <div className="space-y-3">
      <ChipGroup title={title}>
        {presets.map((k) => (
          <Chip key={k} on={value.key === k} onClick={() => onChange(period(k))}>
            {PERIOD_LABELS[k]}
          </Chip>
        ))}
        <Chip on={value.key === 'custom'} onClick={() => onChange({ ...value, key: 'custom' })}>
          Custom
        </Chip>
      </ChipGroup>
      {value.key === 'custom' && (
        <DateRangeInputs from={value.from} to={value.to} onChange={(from, to) => onChange({ key: 'custom', from, to })} />
      )}
    </div>
  );
}

/** Footer for a filter dialog: the live match count, Cancel, and Apply ("Show N"). */
export function FilterFooter({
  count,
  noun,
  onCancel,
  onApply,
  disabled,
}: {
  /** null while counting; undefined when the dialog has no count. */
  count?: number | null;
  noun?: [string, string];
  onCancel: () => void;
  onApply: () => void;
  disabled?: boolean;
}) {
  const counted = typeof count === 'number';
  return (
    <>
      <span className="flex-1 text-white/50 text-sm tabular-nums">
        {count === undefined || disabled ? '' : !counted ? 'Counting…' : noun ? `${count} ${count === 1 ? noun[0] : noun[1]}` : `${count} match`}
      </span>
      <button
        type="button"
        onClick={onCancel}
        className="h-10 px-4 rounded-lg bg-surface-dark-lighter text-white/80 hover:text-white transition-colors"
      >
        Cancel
      </button>
      <button
        type="button"
        onClick={onApply}
        disabled={disabled}
        className="h-10 px-5 rounded-lg bg-primary text-black font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
      >
        {counted && !disabled ? `Show ${count}` : 'Apply'}
      </button>
    </>
  );
}

/** Clear-all link for a dialog header. */
export function ClearAll({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-white/50 text-sm underline underline-offset-2 hover:text-white mt-0.5">
      Clear all
    </button>
  );
}

/** One-of chips with an "Any" choice first; `value` null means any. */
export function SingleChoice<T extends string | number>({
  title,
  value,
  onChange,
  options,
  anyLabel = 'Any',
}: {
  title: string;
  value: T | null;
  onChange: (v: T | null) => void;
  options: Array<{ value: T; label: string; dot?: string }>;
  anyLabel?: string;
}) {
  return (
    <ChipGroup title={title}>
      <Chip on={value == null} onClick={() => onChange(null)}>
        {anyLabel}
      </Chip>
      {options.map((o) => (
        <Chip key={String(o.value)} on={value === o.value} dot={o.dot} onClick={() => onChange(o.value)}>
          {o.label}
        </Chip>
      ))}
    </ChipGroup>
  );
}

/**
 * How many rows a draft filter would show, for the dialog footer. Debounced, and keyed
 * to the query it was counted for, so a count never shows for the wrong choice.
 * Null while counting (or when `enabled` is false).
 */
export function useLiveCount(key: string, count: () => Promise<number>, enabled = true): number | null {
  const [counted, setCounted] = useState<{ key: string; n: number } | null>(null);
  const fn = useRef(count);
  useEffect(() => {
    fn.current = count;
  });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const t = window.setTimeout(() => {
      fn.current()
        .then((n) => alive && setCounted({ key, n }))
        .catch(() => {});
    }, 250);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [key, enabled]);
  return enabled && counted?.key === key ? counted.n : null;
}

/** The search box at the start of a filter toolbar. */
export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative min-w-0 flex-1 basis-full sm:basis-60 sm:max-w-sm">
      <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-lg text-white/40" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full h-10 pl-9 pr-3 bg-surface-dark-lighter border border-surface-dark-lighter rounded-lg text-white placeholder:text-white/35 focus:outline-none focus:border-primary/50"
      />
    </div>
  );
}

/** `value`, once it has stopped changing for `ms`. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** The toolbar's result count, pushed to the right. */
export function ResultCount({ total, noun }: { total: number | undefined; noun: [string, string] }) {
  if (total == null) return null;
  return (
    <span className="ml-auto text-white/40 text-sm tabular-nums">
      {total} {total === 1 ? noun[0] : noun[1]}
    </span>
  );
}
