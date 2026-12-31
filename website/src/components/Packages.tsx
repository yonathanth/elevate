import Link from "next/link";
import ArrowButton from "./ArrowButton";
import CallButton from "./CallButton";
import PackageName from "./PackageName";
import { PACKAGE_GROUPS } from "@/lib/packages";

/** The two kinds of membership and who each comes for, on the homepage. */
export default function Packages() {
  return (
    <section id="packages" className="page-width scroll-mt-24 px-6 pt-20 md:px-12 md:pt-24">
      <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">Membership packages</h2>
      <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/65 sm:text-base">
        Two memberships, for one person, a couple or a group.
      </p>

      <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {PACKAGE_GROUPS.map((group) => (
          <li key={group.id}>
            <Link
              href={`/packages#${group.id}`}
              className="group flex h-full flex-col rounded-3xl border border-white/10 bg-white/[0.03] p-6 transition-colors hover:border-brand/50 sm:p-8"
            >
              <span className="text-sm font-semibold text-brand">{group.access}</span>
              <span className="mt-2 text-[2.6rem] sm:text-5xl">
                <PackageName group={group} />
              </span>
              <span className="mt-2 text-[15px] text-white/60">{group.description}</span>
              <span className="mt-6 flex flex-wrap gap-2">
                {group.packages.map((p) => (
                  <span key={p.id} className="rounded-full border border-white/15 px-3.5 py-1.5 text-sm font-medium text-white/85">
                    {p.name}
                  </span>
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <CallButton />
        <ArrowButton href="/packages" variant="glass">
          See all packages
        </ArrowButton>
      </div>
    </section>
  );
}
