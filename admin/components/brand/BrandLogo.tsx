/**
 * The Elevate wordmark, as on the public website: lowercase "elevate" in Urbanist,
 * with the brand-green dot. `tag` adds a small label (e.g. "Management").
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
      <span className="text-2xl font-semibold lowercase tracking-tight text-white">
        elevate<span className="text-brand">.</span>
      </span>
      {tag && (
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">{tag}</span>
      )}
    </span>
  );
}
