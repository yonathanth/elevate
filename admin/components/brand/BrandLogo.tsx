import LogoMark from './LogoMark';

/**
 * The Elevate logo, as on the public website: the green mark beside "Elevate" in
 * Urbanist. `tag` adds a small label (e.g. "Management").
 */
export default function BrandLogo({
  className = '',
  tag,
  decorative = false,
}: {
  className?: string;
  tag?: string;
  decorative?: boolean;
}) {
  return (
    <span
      className={`elevate-logo inline-flex items-baseline gap-2 ${className}`}
      aria-hidden={decorative || undefined}
    >
      <span className="inline-flex items-center gap-2 text-2xl font-semibold tracking-tight text-white">
        <LogoMark className="h-[1.05em] w-auto shrink-0" />
        Elevate
      </span>
      {tag && (
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">{tag}</span>
      )}
    </span>
  );
}
