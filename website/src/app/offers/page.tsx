import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ArrowButton from "@/components/ArrowButton";
import JoinButton from "@/components/JoinButton";
import OfferGate from "@/components/OfferGate";
import Snow from "@/components/Snow";
import { PHONES } from "@/lib/contact";
import { DISCOUNTS, MAX_DISCOUNT, OFFER, OFFER_GROUPS, etb, monthsLabel, offerPrices, type OfferPackage } from "@/lib/offer";

export const metadata: Metadata = {
  title: "Christmas Special Offer",
  description: `Up to ${MAX_DISCOUNT}% off gym and spa memberships at Elevate Gym in Ayat, Addis Ababa. See every package and price.`,
  alternates: { canonical: "/offers" },
};

function PackageCard({ pkg }: { pkg: OfferPackage }) {
  return (
    <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
      <h3 className="text-2xl font-semibold tracking-tight">{pkg.name}</h3>
      <p className="mt-1 text-sm text-white/60">{pkg.note}</p>
      {pkg.perPerson && <p className="mt-1 text-sm font-medium text-white/85">Prices are per person.</p>}

      <ul className="mt-5 border-t border-white/10">
        {offerPrices(pkg).map((p) => (
          <li key={p.months}>
            <Link
              href={`/join?offer=${pkg.id}&months=${p.months}`}
              aria-label={`Get ${pkg.name}, ${monthsLabel(p.months)}, ${etb(p.final)} ETB${pkg.perPerson ? " per person" : ""}`}
              className="group flex items-center gap-3 border-b border-white/10 py-3.5 sm:gap-4"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium transition-colors group-hover:text-[#ff7383]">
                  {monthsLabel(p.months)}
                </span>
                {p.percent > 0 && (
                  <span className="mt-0.5 block text-xs font-medium text-[#ff7383]">
                    {p.percent}% off, save {etb(p.saving)}
                  </span>
                )}
              </span>
              <span className="text-right tabular-nums">
                {p.percent > 0 && (
                  <s className="block text-xs text-white/45">{etb(p.original)}</s>
                )}
                <span className="block text-lg font-semibold tracking-tight">
                  {etb(p.final)} <span className="text-xs font-medium text-white/55">ETB</span>
                </span>
              </span>
              <span className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold transition-colors group-hover:border-transparent group-hover:bg-[#c5122a]">
                Get it
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function OffersPage() {
  const reception = PHONES[1];

  return (
    <main>
      <Snow />
      <Header />

      <section className="page-width px-6 pb-12 pt-36 md:px-12 md:pt-44">
        <h1>
          <span className="rise block text-3xl font-semibold tracking-tight sm:text-5xl">
            Christmas special offer.
          </span>
          <span
            className="rise sale-red-text mt-3 block py-[0.04em] font-display text-[clamp(3.5rem,9vw,7rem)] uppercase leading-[0.95] tracking-wide"
            style={{ animationDelay: "100ms" }}
          >
            Up to {MAX_DISCOUNT}% off.
          </span>
        </h1>
        <p
          className="rise mt-6 max-w-lg text-[15px] leading-relaxed text-white/65 sm:text-base"
          style={{ animationDelay: "200ms" }}
        >
          <OfferGate ended="This offer has ended. Leave your number and we'll tell you about our current memberships.">
            Pick a package and leave your number. We&apos;ll call you to set it up. Offer ends{" "}
            <span className="font-medium text-white">{OFFER.lastDayLabel}</span>.
          </OfferGate>
        </p>
        <OfferGate ended={<div className="mt-8"><JoinButton /></div>}>
        <ul className="rise mt-8 grid max-w-xl grid-cols-3 gap-2 sm:gap-3" style={{ animationDelay: "300ms" }}>
          {Object.entries(DISCOUNTS).map(([months, percent]) => (
            <li key={months} className="glass rounded-2xl px-2 py-4 text-center">
              <span className="block text-2xl font-semibold tracking-tight text-[#ff4a5f] sm:text-3xl">{percent}% off</span>
              <span className="mt-1 block text-sm text-white/65">{monthsLabel(Number(months))}</span>
            </li>
          ))}
        </ul>
        </OfferGate>
      </section>

      <OfferGate>
      <div id="prices" className="scroll-mt-28" />
      {OFFER_GROUPS.map((group) => (
        <section key={group.title} className="page-width px-6 py-10 md:px-12">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{group.title}</h2>
          <p className="mt-2 text-[15px] text-white/60">{group.description}</p>
          <div className={`mt-7 grid gap-4 md:grid-cols-2 ${group.packages.length === 3 ? "xl:grid-cols-3" : ""}`}>
            {group.packages.map((pkg) => (
              <PackageCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
        </section>
      ))}
      </OfferGate>

      <section className="page-width px-6 py-20 md:px-12">
        <div className="texture-green offer-red flex flex-col gap-8 rounded-3xl p-7 text-white sm:p-10 md:flex-row md:items-center md:justify-between">
          <div className="relative">
            <h2 className="text-3xl font-semibold tracking-tight">Not sure which one fits?</h2>
            <p className="mt-2 text-[15px] text-white/85">Call reception and we&apos;ll help you choose.</p>
          </div>
          <div className="relative shrink-0">
            <ArrowButton href={`tel:${reception.tel}`} variant="dark">
              {reception.display}
            </ArrowButton>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
