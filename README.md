# Stride

Real-time project boards for small teams: Kanban with work-in-progress limits, roles, live collaboration and an activity trail.

**Stack:** React + TypeScript (Vite) · Node/Express + TypeScript · PostgreSQL + Prisma · Socket.IO · JWT · Zod · Vitest

## Two Ways to Run the Website

| Mode | When | How |
|---|---|---|
| **Demo** | No backend. Data is stored in the browser, and other tabs act as teammates. | Leave `VITE_API_URL` empty |
| **Full Stack** | Real accounts, database and websockets. | Set `VITE_API_URL` to your API URL |

Both modes use the same UI and the same rules (roles, WIP limits, ordering).

## Run the Website Locally

```bash
cd web
npm install
npm run dev        # http://localhost:5173 (demo mode)
```

## Deploy the Website (Vercel, Free)

1. Push this repo to GitHub.
2. Vercel > Add New > Project > import the repo.
3. Set **Root Directory** to `web`. Framework preset: **Vite** (build `npm run build`, output `dist`).
4. Leave `VITE_API_URL` empty for a demo-mode site, or set it to your API URL.
5. Deploy. `web/vercel.json` already makes deep links like `/app/123` work.

Netlify works too: base directory `web`, build `npm run build`, publish `dist` (`public/_redirects` is included).

## Run the Full Stack Locally

```bash
docker compose up -d
cd server && cp .env.example .env && npm i && npx prisma migrate dev --name init && npm run dev
cd ../web && echo 'VITE_API_URL=http://localhost:4000' > .env.local && npm i && npm run dev
```

## Design Decisions

- **Fractional ranking:** A drag updates one row instead of renumbering a column.
- **Optimistic UI:** Cards move instantly and roll back with a message if the server refuses (for example, a WIP limit).
- **Server-enforced rules:** WIP limits and roles are checked in the API, never only in the browser.
- **Atomic task keys:** `WEB-12` numbers come from a transactional counter.
- **Realtime:** Authenticated Socket.IO rooms per project; clients refetch on change.
- **Audit trail:** Every mutation writes an activity record, shown in the Activity panel.

## Roadmap

Comments, sprints and burndown, column management UI, email invites, dnd-kit for touch drag, Supertest + GitHub Actions CI.