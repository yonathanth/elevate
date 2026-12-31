import type { PackageGroup } from "@/lib/packages";

/** "Elevate Royal" or "Elevate Power" as a wordmark. The size comes from the parent's text size. */
export default function PackageName({ group }: { group: PackageGroup }) {
  const [brand, name] = group.title.split(" ");
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-[0.24em] font-graceful font-medium leading-none">
      <span className="text-white/90">{brand}</span>{" "}
      {/* The padding keeps the italic's overhang inside the gradient */}
      <span className={`-mr-[0.1em] py-[0.12em] pr-[0.1em] text-[1.2em] italic ${group.id === "royal" ? "text-gold" : "text-gradient"}`}>
        {name}
      </span>
    </span>
  );
}
