# Elevate Gym

| Folder | What | Dev |
| --- | --- | --- |
| `website/` | Public site. The Join form records a lead through the API; the footer links staff to the management app. | `npm run dev` (port 3000) |
| `admin/` | Management app: sign-in, then the dashboard. Admin and supervisor accounts only, created by an admin. | `npm run dev` (port 3001) |
| `backend/` | NestJS API: desktop sync (one-way), management API, public registration. | `npm run start:dev` (port 43130) |

Setup: copy each `.env.example` to `.env` (`.env.local` for the Next apps), then in `backend/`
run `npm run migration:run` and `npm run create:admin -- <email> <password>`.
