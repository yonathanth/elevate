import ArrowButton from "./ArrowButton";
import UpNext from "./UpNext";
import SampleNotice from "./SampleNotice";
import { getClassSchedule } from "@/lib/api";

/** Home page section: the class on now or next, and what follows. */
export default async function ClassSchedule() {
  const { classes, sample } = await getClassSchedule();
  // Nothing synced yet (production): leave the section out rather than show an empty box
  if (classes.length === 0) return null;
  const types = new Set(classes.map((c) => c.title)).size;

  return (
    <section id="classes" className="page-width scroll-mt-8 px-6 py-24 md:px-12 md:py-32">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-xl">
          <h2 className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Never train alone.
            <span className="text-gradient mt-3 block py-[0.04em] font-display text-[clamp(3.5rem,8vw,6rem)] font-normal uppercase leading-[0.95] tracking-wide">
              Join a class.
            </span>
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-white/65 sm:text-[15px]">
            {classes.length} coached sessions a week across {types} classes. Here&apos;s
            what&apos;s on next.
          </p>
        </div>
        <div className="shrink-0">
          <ArrowButton href="/schedule" variant="glass">
            All classes
          </ArrowButton>
        </div>
      </div>

      {sample && <SampleNotice className="mt-10" />}

      <div className="mt-10">
        <UpNext classes={classes} rail={3} />
      </div>
    </section>
  );
}
