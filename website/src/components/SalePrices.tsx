import Link from "next/link";
import ArrowButton from "./ArrowButton";
import { OFFER, OFFER_GROUPS, etb, monthsLabel, offerPrices } from "@/lib/offer";

/** The discounted prices of the plain gym membership, on the homepage while the offer runs. */
export default function SalePrices() {
  const pkg = OFFER_GROUPS[0].packages[0];

  return (
    <section id="sale-prices" className="page-width scroll-mt-24 px-6 pt-20 md:px-12 md:pt-24">
      <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">Christmas prices</h2>
      <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/65 sm:text-base">
        {pkg.name}: {pkg.note.toLowerCase()}. Offer ends {OFFER.lastDayLabel}.
      </p>

      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {offerPrices(pkg)
          .filter((p) => p.percent > 0)
          .map((p) => (
            <li key={p.months}>
              <Link
                href={`/join?offer=${pkg.id}&months=${p.months}`}
                className="group flex h-full flex-col rounded-3xl border border-white/10 bg-white/[0.03] p-6 transition-colors hover:border-[#ff3b52] sm:p-7"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="text-xl font-semibold tracking-tight">{monthsLabel(p.months)}</span>
                  <span className="rounded-full bg-[#c5122a] px-3.5 py-1.5 font-display text-lg uppercase leading-none tracking-wide">
                    {p.percent}% off
                  </span>
                </span>
                <s className="mt-6 text-lg tabular-nums text-white/55">{etb(p.original)} ETB</s>
                <span className="mt-1 text-4xl font-bold tabular-nums tracking-tight lg:text-5xl">
                  {etb(p.final)} <span className="text-base font-medium text-white/60">ETB</span>
                </span>
                <span className="mt-3 font-semibold text-[#ff7383]">You save {etb(p.saving)} ETB</span>
                <span className="mt-6 rounded-full border border-white/20 py-2.5 text-center text-[15px] font-semibold transition-colors group-hover:border-transparent group-hover:bg-[#c5122a]">
                  Get this price
                </span>
              </Link>
            </li>
          ))}
      </ul>

      <div className="mt-8">
        <ArrowButton href="/offers" variant="glass">
          See couple, group and spa prices
        </ArrowButton>
      </div>
    </section>
  );
}
