# CLAUDE.md — Elevate Management App

Next.js app for Elevate Gym's management: sign-in at `/`, then the panel (`app/(panel)`).
Talks to `../backend`: always https://api.elevateplc.com in production (`lib/site.ts`); `NEXT_PUBLIC_API_URL` only in development. Only admins and supervisors sign in; accounts are
created by an admin under Accounts. No member/trainer portals or online payments. Payroll is admin-only.

- Theme follows the public website (`../website`): near-black `#070907`, brand green `#0ace26` and its
  gradient, Urbanist + Anton. Tokens in `app/globals.css`; panel styles in `components/layout/panel.css`;
  sign-in screens in `components/auth/auth.css`.
- Permission checks in the UI (`useAuth().can`, `RequireRole`) are only for UX; the API enforces them.
  Keep `lib/permissions.ts` in step with `backend/src/auth/permissions.ts`.
- Synced desktop data is read-only here; sync is one-way (desktop → web).
- Run `npx tsc --noEmit` and `npm run build` before finishing.
