import Link from "next/link";
import { InlineCountdown } from "./OfferCountdown";
import OfferGate from "./OfferGate";
import { MAX_DISCOUNT, OFFER } from "@/lib/offer";

/** Snow over the bar: left %, size px, fall seconds, delay seconds. Fixed, so the server and browser agree. */
const FLAKES = [
  [3, 9, 6.5, 0], [10, 6, 8, 3.1], [17, 11, 7.2, 5.2], [24, 7, 9, 1.4], [31, 9, 6.8, 4.3], [38, 6, 8.4, 6.4], [45, 10, 7.6, 2.2],
  [52, 7, 9.2, 5.8], [59, 9, 6.6, 0.8], [66, 6, 8.2, 3.7], [73, 11, 7.4, 6.1], [80, 7, 8.8, 1.9], [87, 9, 7, 4.8], [94, 6, 8.6, 2.7],
];

/**
 * Slim bar above the header, counting down to the end of the offer. Gone once it ends.
 * `showDiscount` is off on the homepage, where the headline already says it.
 */
export default function OfferBar({ href, showDiscount }: { href: string; showDiscount: boolean }) {
  return (
    <OfferGate>
      <Link
        href={href}
        aria-label={`${OFFER.name}: up to ${MAX_DISCOUNT}% off until ${OFFER.lastDayLabel}. See packages`}
        className="texture-green offer-red offer-bar group flex h-[var(--offer-bar)] w-full items-center justify-center gap-[2.5vw] whitespace-nowrap px-2 text-[clamp(10px,3.4vw,14px)] font-semibold leading-tight text-white sm:gap-5 sm:text-base"
      >
        <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          {FLAKES.map(([left, size, fall, delay]) => (
            <svg
              key={left}
              viewBox="0 0 12 12"
              className="snowflake"
              style={{ left: `${left}%`, width: size, height: size, animationDuration: `${fall}s`, animationDelay: `-${delay}s` }}
            >
              <path d="M6 .5v11M1.2 3.2l9.6 5.6M10.8 3.2 1.2 8.8" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
          ))}
          <span className="offer-shine" />
        </span>
        <span>
          {showDiscount ? (
            <>
              Up to {MAX_DISCOUNT}% off<span className="hidden sm:inline"> Christmas sale, ends in</span>
            </>
          ) : (
            <>
              <span className="hidden sm:inline">Christmas sale</span>
              <span className="sm:hidden">Sale</span> ends in
            </>
          )}
        </span>
        <span className="offer-pop shrink-0 font-display text-[clamp(15px,5.6vw,24px)] font-normal uppercase leading-none tracking-wide sm:text-[28px]">
          <InlineCountdown />
        </span>
        <span className="offer-cta flex shrink-0 items-center gap-1.5 rounded-full bg-white px-[2.8vw] py-1.5 text-[clamp(10px,3.3vw,13px)] font-bold text-[#b30d22] transition-transform group-hover:scale-105 sm:px-4 sm:text-sm">
          <span className="sm:hidden">See</span>
          <span className="hidden sm:inline">See packages</span>
          <span aria-hidden className="offer-arrow">
            →
          </span>
        </span>
      </Link>
    </OfferGate>
  );
}
