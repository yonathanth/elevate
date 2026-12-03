/** The Elevate mark (same shapes as the website's, public/icon.svg and the app icons). Sized by className. */
export default function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="119 94 1073 1028" className={className} aria-hidden="true" focusable="false">
      <polygon fill="#06E30D" points="119,648 681,94 791,202 119,859" />
      <polygon fill="#06E30D" points="119,964 846,248 1192,588 1192,807 845,448 195,1090 119,1090" />
      <polygon fill="#06E30D" points="725,658 833,554 1192,911 1192,1122" />
    </svg>
  );
}
