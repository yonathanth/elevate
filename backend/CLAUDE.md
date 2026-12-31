# CLAUDE.md — Elevate Gym Backend

NestJS + TypeORM + PostgreSQL (Neon), Passport/JWT. Serves three clients:
- the offline **desktop app** (API key): one-way sync desktop → web, plus the existing
  desktop pull of website prospects (`GET /api/potential-customers`);
- the **management app** (`../admin`, JWT): admins and supervisors only;
- the **public website** (`../website`): `POST /api/public/register` (leads) and `GET /api/site/catalog`.

## Accounts and roles
- Roles: `admin` (full control) and `supervisor` (role defaults plus per-account grants/denies, `src/auth/permissions.ts`).
- Only an admin creates, edits, (de)activates accounts and sets permissions. Sync never creates or changes accounts.
- No member, trainer or staff logins, no portals, no payslips, no online payments. Don't re-add them without being asked.
- Payroll (`src/payroll`) is admin-only and web-only: pay setup, calculated pay periods, marking them paid. It never writes to the desktop; the expense is entered there by hand.
- RBAC is enforced on the backend (`@Auth`, `@RequirePermission`, `account-policy.ts`); `route-access.spec.ts` fails if a route ships unguarded.

## Database
- Schema changes go through TypeORM migrations in `src/migrations` (`npm run migration:generate -- src/migrations/Name`, `npm run migration:run`). Never `synchronize`.
- Ask before running migrations or data changes against the shared database, and never delete or rewrite real data without explicit approval.
- `npm run create:admin -- <email> <password> [name]` creates or resets an admin.

## Rules
- Keep the desktop sync contract stable and one-way; don't add web → desktop pushes.
- Secrets live in `.env` (see `.env.example`), never in code or commits.
- Run `npx tsc --noEmit` and `npx jest` before finishing.
