export const ADDRESS = {
  lines: ["Mount Moriah Mall", "Ayat, Kebre Demea", "Addis Ababa, Ethiopia"],
  query: "Mount Moriah Mall, Ayat, Addis Ababa",
};

export const PHONES = [
  { network: "Ethio telecom", display: "+251 961 112 200", tel: "+251961112200" },
  { network: "Ethio telecom", display: "+251 969 657 777", tel: "+251969657777" },
];

/** The number on the gym's posters, for memberships. */
export const RECEPTION = PHONES[1];

export const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS.query)}`;
export const MAPS_EMBED = `https://www.google.com/maps?q=${encodeURIComponent(ADDRESS.query)}&output=embed`;
