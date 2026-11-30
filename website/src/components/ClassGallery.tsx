"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import ArrowButton from "./ArrowButton";
import { useGymClock } from "./useGymClock";
import { lockScroll } from "@/lib/scroll";
import {
  DAYS,
  bookHref,
  classTypes,
  formatTime,
  sessionFrom,
  whenLabel,
  type ClassType,
  type GymClass,
  type GymNow,
} from "@/lib/schedule";

/** The next session of a class type, relative to now. */
function nextOf(t: ClassType, now: GymNow) {
  return t.sessions
    .map((s) => sessionFrom(s, now))
    .sort((a, b) => Number(b.live) - Number(a.live) || a.inMinutes - b.inMinutes)[0];
}

/** M T W T F S S as plain letters: green on the days the class runs, faint otherwise. */
function WeekStrip({ sessions }: { sessions: GymClass[] }) {
  const days = new Set(sessions.map((s) => s.dayOfWeek));
  return (
    <p
      className="flex gap-3 text-sm font-semibold tracking-wide"
      aria-label={`Runs on ${DAYS.filter((_, i) => days.has(i + 1)).map((d) => d.long).join(", ")}`}
    >
      {DAYS.map((d, i) => (
        <span key={d.short} aria-hidden className={days.has(i + 1) ? "text-brand" : "text-white/25"}>
          {d.short[0]}
        </span>
      ))}
    </p>
  );
}

/** Every class type as a poster card; tapping one opens its week. */
export default function ClassGallery({ classes }: { classes: GymClass[] }) {
  const { now, ready } = useGymClock();
  const types = useMemo(() => classTypes(classes), [classes]);
  const categories = useMemo(() => [...new Set(types.map((t) => t.look.category))], [types]);
  const [category, setCategory] = useState<string | null>(null);
  const [open, setOpen] = useState<ClassType | null>(null);
  const close = useCallback(() => setOpen(null), []);

  // Soonest first once the clock is known; alphabetical for the server render
  const shown = useMemo(() => {
    const list = types.filter((t) => !category || t.look.category === category);
    return ready
      ? list
          .map((t) => ({ t, n: nextOf(t, now) }))
          .sort((a, b) => Number(b.n.live) - Number(a.n.live) || a.n.inMinutes - b.n.inMinutes)
          .map(({ t }) => t)
      : [...list].sort((a, b) => a.title.localeCompare(b.title));
  }, [types, category, ready, now]);

  return (
    <div>
      {categories.length > 1 && (
        <div className="flex flex-wrap gap-2" aria-label="Filter classes">
          {[null, ...categories].map((c) => {
            const active = category === c;
            const count = c ? types.filter((t) => t.look.category === c).length : types.length;
            return (
              <button
                key={c ?? "all"}
                onClick={() => setCategory(c)}
                aria-pressed={active}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-gradient-brand text-black"
                    : "border border-white/10 text-white/65 hover:border-white/25 hover:text-white"
                }`}
              >
                {c ?? "All classes"}
                <span className={`ml-2 tabular-nums ${active ? "text-black/55" : "text-white/35"}`}>{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Flex-wrap rather than grid, so a last row that isn't full sits centered.
          Widths match 1 / 2 / 3 / 4 columns with the 0.75rem gap. */}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {shown.map((t) => {
          const n = nextOf(t, now);
          return (
            <button
              key={t.title}
              onClick={() => setOpen(t)}
              className="group relative aspect-[3/4] w-full overflow-hidden rounded-3xl text-left outline-none ring-brand focus-visible:ring-2 sm:w-[calc((100%-0.75rem)/2)] lg:w-[calc((100%-1.5rem)/3)] xl:w-[calc((100%-2.25rem)/4)]"
            >
              <Image
                src={t.look.image}
                alt=""
                fill
                sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                className={`object-cover transition-transform duration-700 group-hover:scale-105 ${t.look.position}`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-black/20" />

              <div className="relative flex h-full flex-col justify-between p-5">
                <div className="flex items-center justify-between">
                  <span className="glass rounded-full px-3 py-1 text-xs font-medium">{t.look.category}</span>
                  <span className="text-xs font-medium text-white/70">
                    {t.sessions.length}× a week
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-[2.75rem] uppercase leading-[0.9] tracking-wide transition-colors group-hover:text-brand">
                    {t.title}
                  </h3>
                  <p
                    className={`mt-3 flex items-center gap-2 text-sm transition-opacity ${ready ? "opacity-100" : "opacity-0"} ${
                      n.live ? "text-brand" : "text-white/75"
                    }`}
                  >
                    {n.live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />}
                    {n.live ? "Live now" : `Next: ${whenLabel(n, now)}, ${formatTime(n.startTime)}`}
                  </p>
                  <div className="mt-4">
                    <WeekStrip sessions={t.sessions} />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {open && <ClassSheet type={open} now={now} onClose={close} />}
    </div>
  );
}

function ClassSheet({ type: t, now, onClose }: { type: ClassType; now: GymNow; onClose: () => void }) {
  const next = nextOf(t, now);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    lockScroll(true);
    return () => {
      window.removeEventListener("keydown", onKey);
      lockScroll(false);
    };
  }, [onClose]);

  const byDay = DAYS.map((d, i) => ({ d, list: t.sessions.filter((s) => s.dayOfWeek === i + 1) })).filter(
    (x) => x.list.length > 0,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-stretch md:justify-end" role="dialog" aria-modal aria-label={t.title}>
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <div
        data-lenis-prevent
        className="sheet-in relative max-h-[90svh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-background md:max-h-none md:max-w-lg md:rounded-none md:rounded-l-3xl"
      >
        <div className="relative h-64 md:h-80">
          <Image src={t.look.image} alt="" fill sizes="512px" className={`object-cover ${t.look.position}`} />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
          <button
            onClick={onClose}
            aria-label="Close"
            className="glass absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <div className="absolute inset-x-0 bottom-0 px-6 pb-2">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/60">{t.look.category}</p>
            <h2 className="mt-1 font-display text-6xl uppercase leading-[0.9] tracking-wide">{t.title}</h2>
          </div>
        </div>

        <div className="px-6 pb-8 pt-4">
          {t.look.description && (
            <p className="text-[15px] leading-relaxed text-white/70">{t.look.description}</p>
          )}

          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-brand/30 bg-brand/10 px-4 py-3">
            <span className={`h-2 w-2 rounded-full bg-brand ${next.live ? "animate-pulse" : ""}`} />
            <p className="text-sm">
              <span className="font-semibold text-brand">{next.live ? "On right now" : whenLabel(next, now)}</span>
              <span className="text-white/70">
                {" "}· {DAYS[next.dayOfWeek - 1].long}, {formatTime(next.startTime)} – {formatTime(next.endTime)}
              </span>
            </p>
          </div>

          <h3 className="mt-8 text-xs font-semibold uppercase tracking-[0.3em] text-white/45">This week</h3>
          <ul className="mt-3 divide-y divide-white/10 border-y border-white/10">
            {byDay.map(({ d, list }) => (
              <li key={d.short} className="flex gap-4 py-3.5">
                <span className={`w-12 shrink-0 pt-1 text-sm font-semibold ${now.day === DAYS.indexOf(d) + 1 ? "text-brand" : "text-white/55"}`}>
                  {d.short}
                </span>
                <div className="flex flex-1 flex-wrap gap-2">
                  {list.map((s) => (
                    <span key={s.id} className="rounded-xl bg-white/[0.06] px-3 py-1.5 text-sm">
                      <span className="font-semibold tabular-nums">{formatTime(s.startTime)}</span>
                      <span className="text-white/45">
                        {" "}– {formatTime(s.endTime)}
                        {s.room && ` · ${s.room}`}
                        {s.trainer && ` · ${s.trainer}`}
                      </span>
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <ArrowButton href={bookHref(t.title)} size="lg" fullWidth>
              Book {t.title}
            </ArrowButton>
          </div>
        </div>
      </div>
    </div>
  );
}
