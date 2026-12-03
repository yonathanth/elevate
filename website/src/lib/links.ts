/** The management app (staff sign-in). Set NEXT_PUBLIC_ADMIN_URL, e.g. https://admin.elevateplc.com. */
export const ADMIN_URL = (process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:3001").replace(/\/+$/, "");
