"use client";

import { useSyncExternalStore } from "react";
import { offerRunning } from "@/lib/offer";

const subscribe = () => () => {};

/** Shows its children while the offer runs, and `ended` after its last day. */
export default function OfferGate({ children, ended = null }: { children: React.ReactNode; ended?: React.ReactNode }) {
  // The page is prerendered, so the visitor's browser has the final say on the date.
  const running = useSyncExternalStore(subscribe, offerRunning, () => true);
  return running ? children : ended;
}
