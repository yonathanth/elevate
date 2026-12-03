/**
 * The Elevate API, called from the server only (server actions and server components;
 * the browser never talks to it from the public site). Production always uses
 * https://api.elevateplc.com, so a stale env file on the server can't point it elsewhere;
 * ELEVATE_API_URL only changes it in development.
 */
import { cacheLife } from "next/cache";
import { SAMPLE_CLASSES, type GymClass } from "./schedule";

const API_URL = (
  process.env.NODE_ENV === "production"
    ? "https://api.elevateplc.com"
    : process.env.ELEVATE_API_URL || "http://localhost:43130"
).replace(/\/+$/, "");

/**
 * The weekly class timetable (the desktop app's main schedule). Cached for a few
 * minutes, so a change made at the gym shows on the site shortly after it syncs.
 * `sample` is true when dev mode is showing placeholder classes instead.
 */
export async function getClassSchedule(): Promise<{ classes: GymClass[]; sample: boolean }> {
  "use cache";
  cacheLife("minutes");

  let classes: GymClass[] = [];
  try {
    const res = await fetch(`${API_URL}/api/site/catalog`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) {
      const data = (await res.json()) as { classes?: GymClass[] };
      classes = Array.isArray(data.classes) ? data.classes : [];
    } else {
      console.error(`[schedule] API answered ${res.status}`);
    }
  } catch (error) {
    console.error("[schedule] Could not reach the API", error);
  }

  if (classes.length === 0 && process.env.NODE_ENV === "development") {
    return { classes: SAMPLE_CLASSES, sample: true };
  }
  return { classes, sample: false };
}

/** Records a website registration as a lead. True when the API accepted it. */
export async function submitRegistration(body: {
  fullName: string;
  phoneNumber: string;
  notes?: string;
}): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/public/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`[join] API refused the registration: ${res.status}`);
    return res.ok;
  } catch (error) {
    console.error("[join] Could not reach the API", error);
    return false;
  }
}
