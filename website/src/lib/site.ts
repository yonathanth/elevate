import { ADDRESS } from "@/lib/contact";

/**
 * Who and where the site is, for search engines and link previews: page metadata, the
 * sitemap, robots.txt and the structured data in the root layout all read this, so the
 * name, address and claims stay the same everywhere.
 *
 * Only facts the site already states go here. The phone numbers in lib/contact are
 * placeholders, so they are left out of the structured data until they are real.
 */
export const SITE = {
  url: "https://elevateplc.com",
  domain: "elevateplc.com",
  name: "Elevate Gym",
  shortName: "Elevate",
  tagline: "The biggest gym in Ethiopia",
  description:
    "Elevate Gym is the biggest gym in Ethiopia and East Africa: 3,612 m² of training floor, studio and combat classes, spa and recovery, open 24/7 at Mount Moriah Mall in Ayat, Addis Ababa, near Semit, CMC and Tafo.",
  floorAreaM2: 3612,
  locale: "en_ET",
  address: {
    venue: ADDRESS.lines[0],
    street: ADDRESS.lines[1],
    locality: "Addis Ababa",
    district: "Ayat",
    country: "ET",
  },
  /**
   * Neighbourhoods the gym is close to, which people search by ("gym near Semit"). The
   * gym has one location, in Ayat; these are its immediate neighbours, not branches.
   * Only places genuinely close: add more (Kotebe, Gerji...) if members come from there.
   */
  nearby: ["Ayat", "Semit", "CMC", "Tafo", "Legetafo"],
} as const;

/** "Minutes from Semit, CMC, Tafo and Legetafo." under the address, for people searching by area. */
export const NEARBY_LINE = (() => {
  const around = SITE.nearby.filter((n) => n !== SITE.address.district);
  return `Minutes from ${around.slice(0, -1).join(", ")} and ${around[around.length - 1]}.`;
})();

/** The site's address for one path, e.g. absoluteUrl("/about"). */
export function absoluteUrl(path = "/"): string {
  return new URL(path, SITE.url).toString();
}
