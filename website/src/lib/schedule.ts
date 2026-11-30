import { CATEGORIES } from "./offerings";

/** One weekly class, as the API's public catalog returns it. */
export type GymClass = {
  id: number;
  /** 1 = Monday ... 7 = Sunday */
  dayOfWeek: number;
  title: string;
  /** "HH:mm", 24-hour */
  startTime: string;
  endTime: string;
  trainer: string | null;
  room: string | null;
  color: string | null;
};

export const DAYS = [
  { short: "Mon", long: "Monday" },
  { short: "Tue", long: "Tuesday" },
  { short: "Wed", long: "Wednesday" },
  { short: "Thu", long: "Thursday" },
  { short: "Fri", long: "Friday" },
  { short: "Sat", long: "Saturday" },
  { short: "Sun", long: "Sunday" },
];

/** The gym's clock: "today" and "live now" follow Addis Ababa time, wherever the visitor is. */
const GYM_TIME_ZONE = "Africa/Addis_Ababa";

/** Today's day (1 = Monday ... 7 = Sunday) and minutes since midnight, at the gym. */
export function gymNow(date = new Date()): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: GYM_TIME_ZONE,
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = DAYS.findIndex((d) => d.short === get("weekday")) + 1;
  return { day: day || 1, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** "06:00" → "6:00 AM" */
export function formatTime(time: string): string {
  const total = toMinutes(time);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/**
 * Where "Book" sends a visitor. The join form only preselects offerings it knows,
 * so a class whose title matches one (e.g. "Zumba") opens with it chosen.
 */
export function bookHref(title: string): string {
  const name = title.trim().toLowerCase();
  for (const c of CATEGORIES) {
    const item = c.items.find((i) => i.name.toLowerCase() === name);
    if (item) return `/join?interest=${c.id}&offering=${encodeURIComponent(item.name)}`;
  }
  return "/join";
}

// ---------------------------------------------------------------------------
// Class-centric views: what each class is, and when it next happens
// ---------------------------------------------------------------------------

export type ClassLook = {
  category: string;
  description: string | null;
  image: string;
  position: string;
};

// Most specific first: matched against the lower-cased class title.
const LOOKS: { match: RegExp; category: string; image: string; position: string }[] = [
  { match: /kick|muay|thai|mma|grappl|jiu|wrestl/, category: "Combat", image: "/offerings/combat.jpg", position: "object-[60%_center]" },
  { match: /box/, category: "Combat", image: "/team/combat-coach.jpg", position: "object-[center_30%]" },
  { match: /pilates|yoga|stretch|mobility/, category: "Studio", image: "/offerings/pilates-yoga.jpg", position: "object-[65%_center]" },
  { match: /zumba|aerobic|dance|step/, category: "Studio", image: "/offerings/pilates-yoga.jpg", position: "object-[20%_center]" },
  { match: /circuit|hiit|bootcamp|rope/, category: "Training", image: "/team/conditioning-coach.jpg", position: "object-[center_35%]" },
  { match: /hyrox|cross|functional/, category: "Training", image: "/offerings/hyrox.jpg", position: "object-center" },
  { match: /cardio|spin|cycl|run/, category: "Training", image: "/facilities/cardio.jpg", position: "object-center" },
  { match: /strength|lift|weight|power/, category: "Training", image: "/facilities/strength.jpg", position: "object-center" },
];

/** Photo, category and blurb for a class, from its title. */
export function classLook(title: string): ClassLook {
  const name = title.trim().toLowerCase();
  const offering = CATEGORIES.flatMap((c) => c.items.map((i) => ({ c, i }))).find(
    ({ i }) => i.name.toLowerCase() === name,
  );
  const look = LOOKS.find((l) => l.match.test(name));
  return {
    category: look?.category ?? offering?.c.short ?? "Class",
    description: offering?.i.description ?? null,
    image: look?.image ?? offering?.c.image ?? "/facilities/gym-floor.jpg",
    position: look?.position ?? offering?.c.imagePosition ?? "object-center",
  };
}

export type GymNow = { day: number; minutes: number };

const WEEK = 7 * 1440;

/** A class occurrence relative to now: minutes until it starts, or live. */
export type Session = GymClass & { inMinutes: number; live: boolean };

export function sessionFrom(c: GymClass, now: GymNow): Session {
  const start = (c.dayOfWeek - 1) * 1440 + toMinutes(c.startTime);
  const end = (c.dayOfWeek - 1) * 1440 + toMinutes(c.endTime);
  const t = (now.day - 1) * 1440 + now.minutes;
  if (t >= start && t < end) return { ...c, inMinutes: 0, live: true };
  let inMinutes = start - t;
  if (inMinutes < 0) inMinutes += WEEK;
  return { ...c, inMinutes, live: false };
}

/** Every class this week, live ones first, then soonest to start. */
export function upcoming(classes: GymClass[], now: GymNow): Session[] {
  return classes
    .map((c) => sessionFrom(c, now))
    .sort((a, b) => Number(b.live) - Number(a.live) || a.inMinutes - b.inMinutes);
}

/** "Live now", "In 25 min", "In 3 h", "Tomorrow", "Wednesday" */
export function whenLabel(s: Session, now: GymNow): string {
  if (s.live) return "Live now";
  if (s.inMinutes < 60) return `In ${s.inMinutes} min`;
  const daysAhead = (s.dayOfWeek - now.day + 7) % 7;
  if (daysAhead === 0 && s.inMinutes < 1440) {
    return s.inMinutes < 6 * 60 ? `In ${Math.round(s.inMinutes / 60)} h` : "Today";
  }
  if (daysAhead === 1) return "Tomorrow";
  return DAYS[s.dayOfWeek - 1].long;
}

/** One entry per class title, with its weekly sessions. */
export type ClassType = {
  title: string;
  look: ClassLook;
  sessions: GymClass[];
  color: string | null;
};

export function classTypes(classes: GymClass[]): ClassType[] {
  const byTitle = new Map<string, GymClass[]>();
  for (const c of classes) byTitle.set(c.title, [...(byTitle.get(c.title) ?? []), c]);
  return [...byTitle.entries()].map(([title, sessions]) => ({
    title,
    look: classLook(title),
    sessions: [...sessions].sort(
      (a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime),
    ),
    color: sessions.find((s) => s.color)?.color ?? null,
  }));
}

/**
 * Shown only by `next dev` while the API has no timetable yet (before the desktop app
 * syncs), so the layout can be seen. Never used in production.
 */
export const SAMPLE_CLASSES: GymClass[] = (() => {
  const week: [number, string, string, string, string, string][] = [
    [1, "Aerobics", "06:00", "07:00", "Studio 1", "#0ace26"],
    [1, "Boxing", "07:30", "08:30", "Combat zone", "#ef4444"],
    [1, "Hot Pilates", "12:00", "12:50", "Hot studio", "#f59e0b"],
    [1, "Zumba", "18:00", "19:00", "Studio 1", "#ec4899"],
    [1, "MMA", "19:30", "21:00", "Combat zone", "#ef4444"],
    [2, "Yoga", "06:30", "07:30", "Studio 2", "#38bdf8"],
    [2, "Cross Fitness", "07:00", "08:00", "Functional floor", "#a3e635"],
    [2, "Kickboxing", "18:00", "19:00", "Combat zone", "#ef4444"],
    [2, "Intense circuit workout", "19:15", "20:00", "Functional floor", "#a3e635"],
    [3, "Aerobics", "06:00", "07:00", "Studio 1", "#0ace26"],
    [3, "Muay Thai", "07:30", "08:30", "Combat zone", "#ef4444"],
    [3, "Hot Pilates", "12:00", "12:50", "Hot studio", "#f59e0b"],
    [3, "Hyrox training", "18:00", "19:15", "Functional floor", "#a3e635"],
    [3, "Zumba", "19:30", "20:30", "Studio 1", "#ec4899"],
    [4, "Yoga", "06:30", "07:30", "Studio 2", "#38bdf8"],
    [4, "Boxing", "07:30", "08:30", "Combat zone", "#ef4444"],
    [4, "Cross Fitness", "18:00", "19:00", "Functional floor", "#a3e635"],
    [4, "MMA", "19:30", "21:00", "Combat zone", "#ef4444"],
    [5, "Aerobics", "06:00", "07:00", "Studio 1", "#0ace26"],
    [5, "Hot Pilates", "12:00", "12:50", "Hot studio", "#f59e0b"],
    [5, "Kickboxing", "18:00", "19:00", "Combat zone", "#ef4444"],
    [5, "Zumba", "19:15", "20:15", "Studio 1", "#ec4899"],
    [6, "Hyrox training", "08:00", "09:30", "Functional floor", "#a3e635"],
    [6, "Yoga", "09:00", "10:00", "Studio 2", "#38bdf8"],
    [6, "Muay Thai", "10:30", "11:30", "Combat zone", "#ef4444"],
    [6, "Zumba", "16:00", "17:00", "Studio 1", "#ec4899"],
    [7, "Yoga", "09:00", "10:00", "Studio 2", "#38bdf8"],
    [7, "Intense circuit workout", "10:30", "11:15", "Functional floor", "#a3e635"],
  ];
  return week.map(([dayOfWeek, title, startTime, endTime, room, color], i) => ({
    id: -(i + 1),
    dayOfWeek,
    title,
    startTime,
    endTime,
    trainer: null,
    room,
    color,
  }));
})();
