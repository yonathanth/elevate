/** Dev-only flag over placeholder classes, so they are never mistaken for the real timetable. */
export default function SampleNotice({ className = "" }: { className?: string }) {
  return (
    <p className={`rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200 ${className}`}>
      <strong className="font-semibold">Sample timetable (dev mode only).</strong> The API has no
      classes yet. Once the desktop app syncs its schedule, the real one shows here. Production
      never shows these.
    </p>
  );
}
