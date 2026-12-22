/**
 * The Christmas special offer, typed in from the gym's posters. It does not come from the
 * desktop app: a sign-up for one of these reaches the gym as an ordinary lead with the
 * package written in its notes, and reception sets up the matching plan there.
 */
export const OFFER = {
  name: "Christmas special offer",
  /**
   * Last day of the offer, "YYYY-MM-DD" in Addis Ababa. After it the homepage bar goes,
   * /offers says the offer has ended, and links to an offer price open the plain form.
   */
  lastDay: "2027-01-06",
  lastDayLabel: "6 January 2027",
};

/** Whether today, in Addis Ababa, is on or before the offer's last day. */
export function offerRunning(): boolean {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa" }).format(new Date());
  return today <= OFFER.lastDay;
}

/** The moment the last day is over in Addis Ababa (UTC+3 all year). */
export const offerEndsAt = () => Date.parse(`${OFFER.lastDay}T00:00:00+03:00`) + 86_400_000;

/** Percent off, by length of membership in months. */
export const DISCOUNTS: Record<number, number> = { 3: 10, 6: 15, 12: 20 };
export const MAX_DISCOUNT = Math.max(...Object.values(DISCOUNTS));

export type OfferPackage = {
  id: string;
  name: string;
  note: string;
  /** Group packages: the price is what each member pays, not the whole group. */
  perPerson?: boolean;
  /** Price in ETB before the discount, by length in months. */
  prices: Record<number, number>;
};

export type OfferGroup = {
  title: string;
  description: string;
  packages: OfferPackage[];
};

export const OFFER_GROUPS: OfferGroup[] = [
  {
    title: "Gym",
    description: "Access to the training floor.",
    packages: [
      {
        id: "gym-power",
        name: "Elevate Power",
        note: "Gym access only",
        prices: { 1: 14000, 3: 35000, 6: 60000, 12: 100000 },
      },
      {
        id: "gym-off-peak",
        name: "Off-Peak Gym",
        note: "Gym only. Train 10:00 AM – 4:00 PM (4:00 – 10:00 Ethiopian time)",
        prices: { 1: 11200, 3: 28000, 6: 48000, 12: 80000 },
      },
      {
        id: "gym-unity",
        name: "Elevate Unity",
        note: "Corporate membership, 5 to 10 members",
        perPerson: true,
        prices: { 3: 30000, 6: 52000, 12: 88000 },
      },
      {
        id: "gym-couple",
        name: "Elevate Couple",
        note: "Couple membership",
        perPerson: true,
        prices: { 1: 12000, 3: 32000, 6: 54000, 12: 90000 },
      },
    ],
  },
  {
    title: "Gym & spa",
    description: "The training floor plus the spa.",
    packages: [
      {
        id: "spa-royal",
        name: "Elevate Royal",
        note: "Full gym and spa access",
        prices: { 1: 23000, 3: 55000, 6: 80000, 12: 120000 },
      },
      {
        id: "spa-unity",
        name: "Elevate Unity",
        note: "Gym and spa for 5 members",
        perPerson: true,
        prices: { 3: 50000, 6: 72000, 12: 110000 },
      },
      {
        id: "spa-couple",
        name: "Elevate Couple",
        note: "Gym and spa for couples",
        perPerson: true,
        prices: { 1: 20000, 3: 50000, 6: 72000, 12: 110000 },
      },
    ],
  },
];

export type OfferPrice = { months: number; original: number; percent: number; saving: number; final: number };

/** A package's prices, shortest first. */
export function offerPrices(pkg: OfferPackage): OfferPrice[] {
  return Object.entries(pkg.prices)
    .map(([m, original]) => {
      const months = Number(m);
      const percent = DISCOUNTS[months] ?? 0;
      const saving = Math.round((original * percent) / 100);
      return { months, original, percent, saving, final: original - saving };
    })
    .sort((a, b) => a.months - b.months);
}

/** The largest amount any one package saves, in ETB. */
export const MAX_SAVING = Math.max(
  ...OFFER_GROUPS.flatMap((g) => g.packages.flatMap((p) => offerPrices(p).map((o) => o.saving))),
);

export const monthsLabel = (months: number) =>
  months === 12 ? "1 year" : `${months} ${months === 1 ? "month" : "months"}`;

export const etb = (amount: number) => amount.toLocaleString("en-US");

/** The package and length named in a /join link, or null when either doesn't exist. */
export function findOffer(id: unknown, months: unknown) {
  for (const group of OFFER_GROUPS) {
    const pkg = group.packages.find((p) => p.id === id);
    const price = pkg && offerPrices(pkg).find((p) => String(p.months) === months);
    if (pkg && price) return { group, pkg, price };
  }
  return null;
}
