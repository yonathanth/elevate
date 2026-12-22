import Link from "next/link";
import ArrowButton from "./ArrowButton";
import OfferCountdown from "./OfferCountdown";
import VideoTour from "./VideoTour";
import { MAX_DISCOUNT, MAX_SAVING, etb } from "@/lib/offer";

/** The homepage hero copy while the Christmas offer runs. */
export default function SaleHero() {
  return (
    <section className="relative mt-auto px-6 pb-12 pt-6 md:px-12 md:pb-14 md:pt-28">
      <div className="relative">
        <h1 className="rise">
          <span className="block font-display text-[clamp(1.6rem,4vw,3rem)] uppercase leading-none tracking-wide">
            Christmas sale: up to
          </span>
          <span className="sale-red-text mt-1 block whitespace-nowrap py-[0.04em] font-display text-[min(23vw,8rem)] md:text-[clamp(6rem,min(15vw,26svh),13rem)] uppercase leading-[0.95] tracking-wide">
            {MAX_DISCOUNT}% off
          </span>
        </h1>
        <div className="absolute right-10 top-1/2 hidden -translate-y-1/2 scale-[1.15] md:block lg:right-16">
          <VideoTour />
        </div>
      </div>

      <p className="rise mt-3 text-xl font-bold tracking-tight sm:text-3xl" style={{ animationDelay: "120ms" }}>
        Save up to {etb(MAX_SAVING)} ETB on your membership
      </p>

      <div
        className="rise mt-6 flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-10"
        style={{ animationDelay: "240ms" }}
      >
        <OfferCountdown />
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <ArrowButton href="/offers" variant="sale">
            Claim your discount
          </ArrowButton>
          <Link
            href="#sale-prices"
            className="text-[15px] text-white/90 underline-offset-4 hover:text-white hover:underline"
          >
            See sale prices
          </Link>
        </div>
      </div>
    </section>
  );
}
