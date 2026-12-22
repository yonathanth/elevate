import Link from "next/link";
import OfferGate from "./OfferGate";
import { MAX_DISCOUNT, OFFER } from "@/lib/offer";

/** Snow over the bar: left %, size px, fall seconds, delay seconds. Fixed, so the server and browser agree. */
const FLAKES = [
  [3, 9, 6.5, 0], [10, 6, 8, 3.1], [17, 11, 7.2, 5.2], [24, 7, 9, 1.4], [31, 9, 6.8, 4.3], [38, 6, 8.4, 6.4], [45, 10, 7.6, 2.2],
  [52, 7, 9.2, 5.8], [59, 9, 6.6, 0.8], [66, 6, 8.2, 3.7], [73, 11, 7.4, 6.1], [80, 7, 8.8, 1.9], [87, 9, 7, 4.8], [94, 6, 8.6, 2.7],
];

/** Slim bar above the homepage header, linking to the offer. Gone once the offer ends. */
export default function OfferBar() {
  return (
    <OfferGate>
      <Link
        href="/offers"
        className="texture-green group flex w-full items-center justify-center gap-3 px-4 py-2.5 text-center text-[13px] font-semibold leading-tight text-black sm:text-sm"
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
        </span>
        <span>
          <span className="hidden sm:inline">{OFFER.name}: </span>
          <span className="sm:hidden">Christmas offer: </span>
          up to {MAX_DISCOUNT}% off<span className="hidden sm:inline"> memberships</span>
        </span>
        <span className="shrink-0 rounded-full bg-black px-3 py-1 text-xs text-white transition-transform group-hover:scale-105">
          See prices
        </span>
      </Link>
    </OfferGate>
  );
}
