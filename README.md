# OpenCodex Talent

<div align="center">
  <h3>The open-source platform for developer identity and talent discovery.</h3>
  <p>Developers build a structured professional profile — skills, projects, seniority and public pages — and share one URL that actually represents what they can build.</p>
</div>

---

## Features

- **Public developer profiles** at `/p/[username]` with skills, projects, seniority, availability and social links.
- **Explore directory** with filters for stack, seniority, location and availability.
- **Private dashboard** for profile, skills and project management.
- **Admin panel** for the global skill catalogue (RBAC: `ADMIN` only).
- **JWT authentication** with register/login and client-side session hydration.
- **Geometric avatars** generated from a seed — no image uploads.
- **SEO**: metadata templates, dynamic sitemap of featured profiles, robots rules.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.1.6 (App Router, Server Components) |
| UI | React 19.2.3, TypeScript 5 (strict), Tailwind CSS 4 |
| Components | Local UI kit, `lucide-react`, `next-themes` |
| Content | `react-markdown` + `remark-gfm` for profile READMEs |
| Data | Native `fetch` wrapper in `lib/api/` (no client data library) |
| Backend | [OpenCodex Talent API](https://github.com/Open-Codex/talent-api) (NestJS + Prisma) |
| Deploy | Vercel |

## Requirements

- **Node.js `>=20.9.0`** (required by Next.js 16).
- **pnpm 11** (the repository still tracks `package-lock.json`; `pnpm-lock.yaml` exists locally but is untracked. Consolidating the package manager is tracked in `../ROADMAP.md` R-T02).
- The API running locally on port `5000` for full functionality.

## Getting started

```bash
git clone https://github.com/Open-Codex/opencodex.git
cd opencodex
pnpm install
```

Create `.env.local`:

```env
# Used by client components
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1

# Used by server components (sitemap, server data fetching)
API_URL=http://localhost:5000/api/v1
```

Run the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

The API must be running at `http://localhost:5000/api/v1`. The deployed API only accepts `https://opencodex.app` as a CORS origin, so the local frontend cannot call `api.opencodex.app` directly.

## Scripts

| Script | Description |
|---|---|
| `pnpm dev` | Development server with hot reload |
| `pnpm build` | Production build (also the only full type check) |
| `pnpm start` | Serve the production build |
| `pnpm lint` | ESLint (flat config, `next/core-web-vitals`) |

There is no test runner and no separate `typecheck` script yet.

## Project structure

```text
app/                     App Router routes, layout, metadata, sitemap, robots
  p/[username]/          Public developer profile
  dashboard/             Authenticated profile, skills and projects
  admin/                 Skill catalogue administration
components/
  layout/                Navbar, Footer
  explore/               Filter sidebar, developer grid
  ui/                    Buttons, badges, markdown renderer
  providers/             AuthContext, theme provider
lib/
  api/                   fetch wrapper and per-domain services
  types.ts               UI domain types
  mock-actions.ts        Server-side data helpers
public/                  Static assets
```

## API integration

All HTTP calls go through `lib/api/client.ts`:

- Base URL from `NEXT_PUBLIC_API_URL`.
- JSON headers plus `Authorization: Bearer <token>` when a session exists.
- `204 No Content` resolves to `undefined`.
- Non-2xx responses throw `ApiError(status, message, body)`.

Services in `lib/api/`:

| Service | Responsibility |
|---|---|
| `auth.service.ts` | Login and registration |
| `developer.service.ts` | Paginated directory, profile by username, featured, own-profile update |
| `project.service.ts` | Project CRUD |
| `skill.service.ts` | Catalogue, self-assignment, admin creation |

Response mapping lives in `lib/api/types.ts` (uppercase API enums → UI labels).

> **Auth note:** the JWT is stored in `localStorage["oct_token"]` and route protection is client-side only. Do not treat it as server-enforced authorization.

## Known limitations

Tracked with evidence in [`../architecture.md`](../architecture.md) §10 and planned in [`../ROADMAP.md`](../ROADMAP.md):

- Saving the profile currently fails with 400 because `avatarStyle` is not accepted by the API DTO.
- The dashboard loads the own profile by scanning the first 50 developers (no `GET /developer/me`).
- `remote` and `language` filters are displayed but not sent to the API.
- No automated tests, no CI, no `error.tsx`/`loading.tsx`.
- `lib/data.ts` is dead mock data.

## Related repositories and docs

- API: [Open-Codex/talent-api](https://github.com/Open-Codex/talent-api)
- Product definition: [`../OPENCODEX.md`](../OPENCODEX.md)
- Architecture: [`../architecture.md`](../architecture.md)
- Roadmap: [`../ROADMAP.md`](../ROADMAP.md)
- Agent instructions: [`AGENTS.md`](./AGENTS.md)

## Contributing

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/your-feature`).
3. Use Conventional Commits.
4. Open a pull request against `main`.

Keep changes scoped: this repository is the frontend only. Contract changes start in the API.

## License

Apache License 2.0. See [`LICENSE`](./LICENSE).
