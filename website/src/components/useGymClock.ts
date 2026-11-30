"use client";

import { useSyncExternalStore } from "react";
import { gymNow, type GymNow } from "@/lib/schedule";

// The gym's clock as an external store that ticks every 30 s, so countdowns and
// "Live now" stay right while the page is open. The snapshot is a string so React
// compares it by value.
function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 30_000);
  return () => clearInterval(timer);
}
function snapshot() {
  const { day, minutes } = gymNow();
  return `${day}:${minutes}`;
}

/**
 * The server render has no clock: it gets Monday 00:00 with `ready: false`, and the
 * real gym time takes over as soon as the page hydrates.
 */
export function useGymClock(): { now: GymNow; ready: boolean } {
  const snap = useSyncExternalStore(subscribe, snapshot, () => "");
  if (!snap) return { now: { day: 1, minutes: 0 }, ready: false };
  const [day, minutes] = snap.split(":").map(Number);
  return { now: { day, minutes }, ready: true };
}
