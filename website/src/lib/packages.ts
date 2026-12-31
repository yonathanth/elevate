/**
 * The gym's membership packages, typed in from its posters. No prices here: the website
 * asks people to call for those.
 */
export type Package = {
  id: string;
  name: string;
  /** Who it is for. */
  note: string;
  /** Lengths it is sold in, in months. */
  months: number[];
};

export type PackageGroup = {
  id: string;
  title: string;
  /** What it gives access to. */
  access: string;
  description: string;
  packages: Package[];
};

export const PACKAGE_GROUPS: PackageGroup[] = [
  {
    id: "royal",
    title: "Elevate Royal",
    access: "Gym + spa",
    description: "The complete fitness, spa and wellness experience.",
    packages: [
      { id: "royal-individual", name: "Individual", note: "Full gym and spa access for you.", months: [1, 3, 6, 12] },
      { id: "royal-couple", name: "Couple", note: "Gym and spa for two.", months: [1, 3, 6, 12] },
      { id: "royal-unity", name: "Unity", note: "Gym and spa for a group of 5.", months: [3, 6, 12] },
    ],
  },
  {
    id: "power",
    title: "Elevate Power",
    access: "Gym only",
    description: "Strength, discipline and transformation.",
    packages: [
      { id: "power-individual", name: "Individual", note: "Full gym access for you.", months: [1, 3, 6, 12] },
      { id: "power-couple", name: "Couple", note: "Better together, stronger together.", months: [1, 3, 6, 12] },
      { id: "power-unity", name: "Unity", note: "For companies and groups of 5 to 10.", months: [3, 6, 12] },
      {
        id: "power-off-peak",
        name: "Off-Peak",
        note: "Train 10:00 AM – 4:00 PM (4:00 – 10:00 Ethiopian time).",
        months: [1, 3, 6, 12],
      },
    ],
  },
];

/** Arranged at reception. */
export const CUSTOM_PACKAGES = [
  "Customized corporate memberships",
  "Group and family packages",
  "Personal training",
  "Day passes and special events",
];

export const monthsLabel = (months: number) =>
  months === 12 ? "1 year" : `${months} ${months === 1 ? "month" : "months"}`;
