import OfferGate from "./OfferGate";

/** left %, size px, fall seconds, delay seconds. Fixed, so the server and browser agree. */
const FLAKES = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37 + 5) % 100,
  size: 8 + ((i * 5) % 9),
  fall: 13 + ((i * 7) % 11),
  delay: (i * 4.3) % 24,
}));

/** Light snow over the whole screen while the Christmas offer runs. Clicks pass through it. */
export default function Snow() {
  return (
    <OfferGate>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
        {FLAKES.map((f, i) => (
          <svg
            key={i}
            viewBox="0 0 12 12"
            className={`page-snowflake ${i % 2 ? "max-sm:hidden" : ""}`}
            style={{
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              animationDuration: `${f.fall}s`,
              animationDelay: `-${f.delay}s`,
            }}
          >
            <path d="M6 .5v11M1.2 3.2l9.6 5.6M10.8 3.2 1.2 8.8" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
          </svg>
        ))}
      </div>
    </OfferGate>
  );
}
