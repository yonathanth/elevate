import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ArrowButton from "@/components/ArrowButton";
import UpNext from "@/components/UpNext";
import ClassGallery from "@/components/ClassGallery";
import SampleNotice from "@/components/SampleNotice";
import { getClassSchedule } from "@/lib/api";

export const metadata: Metadata = {
  title: "Class Schedule",
  description:
    "The weekly class timetable at Elevate Gym in Ayat, Addis Ababa: studio, combat and conditioning classes every day of the week.",
  alternates: { canonical: "/schedule" },
};

export default async function SchedulePage() {
  const { classes, sample } = await getClassSchedule();
  const types = new Set(classes.map((c) => c.title)).size;

  return (
    <main>
      <Header />

      {/* Intro */}
      <section className="page-width px-6 pb-12 pt-36 md:px-12 md:pb-16 md:pt-44">
        <h1>
          <span className="rise block text-4xl font-semibold tracking-tight sm:text-5xl">
            Classes.
          </span>
          <span
            className="rise text-gradient mt-3 block py-[0.04em] font-display text-[clamp(3.5rem,9vw,7rem)] uppercase leading-[0.95] tracking-wide"
            style={{ animationDelay: "100ms" }}
          >
            Show up. Sweat.
          </span>
        </h1>
        <p
          className="rise mt-6 max-w-lg text-[15px] leading-relaxed text-white/65 sm:text-base"
          style={{ animationDelay: "200ms" }}
        >
          {classes.length > 0
            ? `${classes.length} coached sessions a week across ${types} class types. Times are in Addis Ababa time.`
            : "Coached group classes across studio, combat and conditioning, every day of the week."}
        </p>
      </section>

      <div className="page-width px-6 md:px-12">
        {sample && <SampleNotice className="mb-8" />}
        {classes.length > 0 ? (
          <>
            <UpNext classes={classes} />

            <div className="mt-24 md:mt-32">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Pick your class.</h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-white/60 sm:text-[15px]">
                Tap a class to see every session this week.
              </p>
              <div className="mt-8">
                <ClassGallery classes={classes} />
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-3xl border border-dashed border-white/15 px-6 py-20 text-center">
            <p className="text-2xl font-semibold tracking-tight">The timetable is on its way.</p>
            <p className="mx-auto mt-3 max-w-md text-[15px] text-white/60">
              We&apos;re updating this week&apos;s classes. Call or message us for today&apos;s
              times, and remember the gym floor is open 24/7.
            </p>
            <div className="mt-8 flex justify-center">
              <ArrowButton href="/contact" variant="glass">
                Contact us
              </ArrowButton>
            </div>
          </div>
        )}
      </div>

      {/* Closing CTA */}
      <section className="page-width px-6 py-24 md:px-12 md:py-32">
        <div className="texture-green flex flex-col gap-8 rounded-3xl p-7 text-black sm:p-10 md:flex-row md:items-end md:justify-between lg:p-12">
          <div className="relative">
            <h2 className="font-display text-[clamp(3rem,7vw,5.5rem)] uppercase leading-[0.9] tracking-wide">
              Your first class.
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-black/70 sm:text-base">
              Join today and our team will help you pick the sessions that fit your goals.
            </p>
          </div>
          <div className="relative shrink-0">
            <ArrowButton href="/join" variant="dark">
              Join now
            </ArrowButton>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
