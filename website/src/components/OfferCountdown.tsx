"use client";

import { useSyncExternalStore } from "react";
import { offerEndsAt } from "@/lib/offer";

const subscribe = (onChange: () => void) => {
  const timer = setInterval(onChange, 1000);
  return () => clearInterval(timer);
};
const secondsLeft = () => Math.max(0, Math.floor((offerEndsAt() - Date.now()) / 1000));

/** Days, hours, minutes and seconds until the offer's last day is over in Addis Ababa. Dashes until the page has a clock. */
function useTimeLeft(): string[] {
  const left = useSyncExternalStore(subscribe, secondsLeft, () => null);
  if (left === null) return ["--", "--", "--", "--"];
  return [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60].map((n) =>
    String(n).padStart(2, "0"),
  );
}

/** The countdown on one line, for the offer bar. Fixed-width numbers, so the bar doesn't shift every second. */
export function InlineCountdown() {
  const units = ["d", "h", "m", "s"];
  return useTimeLeft().map((value, i) => (
    <span key={units[i]} className={i ? "ml-[0.3em]" : ""}>
      <span className="inline-block w-[2.1ch] text-right">{value}</span>
      <span className="text-[0.7em]">{units[i]}</span>
    </span>
  ));
}

const LABELS = ["Days", "Hours", "Min", "Sec"];

/** The countdown as four boxes, for the homepage hero. */
export default function OfferCountdown() {
  const time = useTimeLeft();

  return (
    <div role="timer" aria-label="Time left on the offer" className="flex gap-2">
      {LABELS.map((label, i) => (
        <span key={label} className="glass w-[3.6rem] rounded-xl py-2 text-center sm:w-[4.25rem]">
          <span className="block font-display text-2xl leading-none tabular-nums sm:text-3xl">
            {time[i]}
          </span>
          <span className="mt-1 block text-[11px] font-medium text-white/70">{label}</span>
        </span>
      ))}
    </div>
  );
}
