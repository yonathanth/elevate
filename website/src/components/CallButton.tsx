import { RECEPTION } from "@/lib/contact";

type Props = {
  size?: "sm" | "md" | "lg";
  variant?: "solid" | "dark" | "sale" | "outline";
  fullWidth?: boolean;
  /** Only "Call us" on small screens, where the number doesn't fit. */
  short?: boolean;
};

const SIZES = {
  sm: "gap-2 px-4 py-2 text-[15px]",
  md: "gap-2.5 px-6 py-3 text-[15px]",
  lg: "gap-3 px-7 py-4 text-base",
};

const VARIANTS = {
  solid: "bg-gradient-brand text-black",
  dark: "bg-black text-white",
  sale: "bg-[#c5122a] text-white shadow-[0_6px_28px_-6px_rgba(255,43,68,0.7)]",
  outline: "border border-white/20 text-white hover:border-brand/60 hover:text-brand",
};

/** Calls reception. The number is written out, for visitors on a computer. */
export default function CallButton({ size = "md", variant = "solid", fullWidth = false, short = false }: Props) {
  return (
    <a
      href={`tel:${RECEPTION.tel}`}
      aria-label={`Call reception, ${RECEPTION.display}`}
      className={`items-center justify-center whitespace-nowrap rounded-full font-semibold tabular-nums transition-transform hover:scale-[1.03] ${SIZES[size]} ${VARIANTS[variant]} ${
        fullWidth ? "flex w-full hover:scale-[1.01]" : "inline-flex"
      }`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .57 3.6 1 1 0 0 1-.25 1z" />
      </svg>
      {short ? (
        <>
          <span className="lg:hidden">Call us</span>
          <span className="hidden lg:inline">{RECEPTION.display}</span>
        </>
      ) : (
        <>Call {RECEPTION.display}</>
      )}
    </a>
  );
}
