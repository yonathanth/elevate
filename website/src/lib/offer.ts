/** The Christmas special offer: a discount on every package, by length of membership. */
export const OFFER = {
  name: "Christmas special offer",
  /**
   * Last day of the offer, "YYYY-MM-DD" in Addis Ababa. After it the offer bar, the sale
   * headline and the discounts on /packages go; the packages stay.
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
