"use client";

import Image from "next/image";
import Link from "next/link";
import ArrowButton from "./ArrowButton";
import { useGymClock } from "./useGymClock";
import {
  DAYS,
  bookHref,
  classLook,
  formatTime,
  upcoming,
  whenLabel,
  type GymClass,
  type Session,
} from "@/lib/schedule";

function LiveDot() {
  return (
    <span className="relative grid h-2 w-2 place-items-center">
      <span className="pulse-ring absolute h-2 w-2 rounded-full bg-brand" />
      <span className="h-2 w-2 rounded-full bg-brand" />
    </span>
  );
}

function meta(s: GymClass) {
  return [s.room, s.trainer && `with ${s.trainer}`].filter(Boolean).join(" · ");
}

/** The class happening now or next, big, with the next few lined up beside it. */
export default function UpNext({ classes, rail = 4 }: { classes: GymClass[]; rail?: number }) {
  const { now, ready } = useGymClock();
  const [next, ...later] = upcoming(classes, now);
  if (!next) return null;
  const look = classLook(next.title);

  return (
    // Until the visitor's clock is known the cards hold their space but stay hidden,
    // so nobody sees Monday's classes flash by first.
    <div
      className={`grid gap-3 transition-opacity duration-700 lg:grid-cols-12 ${
        ready ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Spotlight */}
      <article className="group relative min-h-[460px] overflow-hidden rounded-3xl lg:col-span-7 lg:min-h-[560px]">
        <Image
          key={next.id}
          src={look.image}
          alt=""
          fill
          sizes="(min-width: 1024px) 58vw, 100vw"
          className={`object-cover transition-transform duration-[1.2s] group-hover:scale-105 ${look.position}`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/10" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent" />

        <div className="relative flex h-full min-h-[inherit] flex-col justify-between p-6 sm:p-8 lg:p-10">
          <div className="flex items-start justify-between gap-4">
            <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium">
              {next.live ? <LiveDot /> : <span className="h-2 w-2 rounded-full bg-white/60" />}
              {next.live ? "Happening now" : "Up next"}
            </span>
            {/* Countdown; nothing here while the class is live (the pill says so) */}
            {!next.live && (
              <span className="text-right">
                <span className="block font-display text-4xl uppercase leading-none tracking-wide text-brand sm:text-5xl">
                  {whenLabel(next, now).replace(/^In /, "")}
                </span>
                {next.inMinutes < 360 && (
                  <span className="mt-1 block text-xs uppercase tracking-[0.2em] text-white/60">
                    until start
                  </span>
                )}
              </span>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/60">
              {look.category}
            </p>
            <h3 className="mt-2 font-display text-[clamp(3.25rem,8vw,6.5rem)] uppercase leading-[0.9] tracking-wide">
              {next.title}
            </h3>
            <p className="mt-4 text-[15px] text-white/75">
              {DAYS[next.dayOfWeek - 1].long} · {formatTime(next.startTime)} – {formatTime(next.endTime)}
              {meta(next) && <span className="text-white/50"> · {meta(next)}</span>}
            </p>
            <div className="mt-6">
              <ArrowButton href={bookHref(next.title)}>Book this class</ArrowButton>
            </div>
          </div>
        </div>
      </article>

      {/* Coming up */}
      <div className="flex min-w-0 flex-col gap-3 lg:col-span-5">
        <p className="px-1 pt-2 text-xs font-semibold uppercase tracking-[0.3em] text-white/45 lg:pt-0">
          Coming up
        </p>
        {later.slice(0, rail).map((s) => (
          <RailCard key={s.id} session={s} label={whenLabel(s, now)} />
        ))}
      </div>
    </div>
  );
}

function RailCard({ session: s, label }: { session: Session; label: string }) {
  const look = classLook(s.title);
  return (
    <Link
      href={bookHref(s.title)}
      className="group flex flex-1 items-center gap-4 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-2 pr-5 transition-colors hover:border-brand/40 hover:bg-white/[0.06]"
    >
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl sm:h-28 sm:w-28">
        <Image
          src={look.image}
          alt=""
          fill
          sizes="112px"
          className={`object-cover transition-transform duration-700 group-hover:scale-110 ${look.position}`}
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-xs font-semibold uppercase tracking-[0.2em] ${s.live || s.inMinutes < 60 ? "text-brand" : "text-white/45"}`}>
          {label}
        </p>
        <h4 className="mt-1 truncate text-xl font-semibold tracking-tight transition-colors group-hover:text-brand sm:text-2xl">
          {s.title}
        </h4>
        <p className="mt-0.5 truncate text-sm text-white/55">
          {formatTime(s.startTime)} · {s.room ?? look.category}
        </p>
      </div>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/15 transition-all duration-300 group-hover:rotate-45 group-hover:border-transparent group-hover:bg-gradient-brand group-hover:text-black">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 17L17 7M8 7h9v9" />
        </svg>
      </span>
    </Link>
  );
}
