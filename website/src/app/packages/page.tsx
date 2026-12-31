import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CallButton from "@/components/CallButton";
import PackageName from "@/components/PackageName";
import OfferGate from "@/components/OfferGate";
import Snow from "@/components/Snow";
import { DISCOUNTS, MAX_DISCOUNT, OFFER } from "@/lib/offer";
import { CUSTOM_PACKAGES, PACKAGE_GROUPS, monthsLabel, type Package } from "@/lib/packages";

export const metadata: Metadata = {
  title: "Membership Packages",
  description:
    "Gym and spa memberships at Elevate Gym in Ayat, Addis Ababa: Elevate Royal and Elevate Power, for individuals, couples and groups.",
  alternates: { canonical: "/packages" },
};

function PackageCard({ pkg }: { pkg: Package }) {
  return (
    <article className="flex flex-col rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
      <h3 className="text-2xl font-semibold tracking-tight">{pkg.name}</h3>
      <p className="mt-1 text-sm leading-relaxed text-white/60">{pkg.note}</p>

      <ul className="mb-6 mt-5 border-t border-white/10">
        {pkg.months.map((months) => (
          <li key={months} className="flex items-center justify-between gap-3 border-b border-white/10 py-3 text-[15px] font-medium">
            {monthsLabel(months)}
            {DISCOUNTS[months] && (
              <OfferGate>
                <span className="rounded-full bg-[#c5122a] px-3 py-1 text-xs font-semibold">{DISCOUNTS[months]}% off</span>
              </OfferGate>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-auto">
        <CallButton variant="outline" fullWidth />
      </div>
    </article>
  );
}

export default function PackagesPage() {
  return (
    <main>
      <Snow />
      <Header />

      <section className="page-width px-6 pb-12 pt-36 md:px-12 md:pt-44">
        <h1 className="rise text-4xl font-semibold tracking-tight sm:text-6xl">Membership packages.</h1>
        <p
          className="rise mt-5 max-w-lg text-[15px] leading-relaxed text-white/65 sm:text-base"
          style={{ animationDelay: "100ms" }}
        >
          Royal comes with the gym and the spa. Power is the gym only. Call us for prices and to get started.
        </p>
        <div className="rise mt-8" style={{ animationDelay: "200ms" }}>
          <CallButton size="lg" />
        </div>

        <OfferGate>
          <div className="rise mt-12" style={{ animationDelay: "300ms" }}>
            <h2 className="sale-red-text py-[0.04em] font-display text-[clamp(2.2rem,6vw,4.5rem)] uppercase leading-[0.95] tracking-wide">
              Christmas offer: up to {MAX_DISCOUNT}% off
            </h2>
            <p className="mt-2 text-[15px] text-white/65">
              On every package of 3 months or longer. Ends <span className="font-medium text-white">{OFFER.lastDayLabel}</span>.
            </p>
            <ul className="mt-6 grid max-w-xl grid-cols-3 gap-2 sm:gap-3">
              {Object.entries(DISCOUNTS).map(([months, percent]) => (
                <li key={months} className="glass rounded-2xl px-2 py-4 text-center">
                  <span className="block text-2xl font-semibold tracking-tight text-[#ff4a5f] sm:text-3xl">{percent}% off</span>
                  <span className="mt-1 block text-sm text-white/65">{monthsLabel(Number(months))}</span>
                </li>
              ))}
            </ul>
          </div>
        </OfferGate>
      </section>

      {PACKAGE_GROUPS.map((group) => (
        <section key={group.id} id={group.id} className="page-width scroll-mt-28 px-6 py-10 md:px-12">
          <p className="text-sm font-semibold text-brand">{group.access}</p>
          <h2 className="mt-1 text-5xl sm:text-6xl">
            <PackageName group={group} />
          </h2>
          <p className="mt-2 text-[15px] text-white/60">{group.description}</p>
          <div className={`mt-7 grid gap-4 md:grid-cols-2 ${group.packages.length === 3 ? "lg:grid-cols-3" : "xl:grid-cols-4"}`}>
            {group.packages.map((pkg) => (
              <PackageCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
        </section>
      ))}

      <section className="page-width px-6 py-20 md:px-12">
        <div className="texture-green flex flex-col gap-8 rounded-3xl p-7 text-black sm:p-10 md:flex-row md:items-center md:justify-between">
          <div className="relative">
            <h2 className="text-3xl font-semibold tracking-tight">Need something else?</h2>
            <p className="mt-2 text-[15px] text-black/75">Reception can arrange it for you.</p>
            <ul className="mt-5 grid gap-x-8 gap-y-2 text-[15px] font-medium sm:grid-cols-2">
              {CUSTOM_PACKAGES.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
          <div className="relative shrink-0">
            <CallButton variant="dark" />
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
