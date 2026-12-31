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
- **Admin panel** for featured developers (search, 10 per page) and the global skill catalogue (accessible tabs; RBAC: `ADMIN` only; skill edit/delete require explicit confirmation).
- **JWT authentication** with register/login and client-side session hydration.
- **Geometric avatars** generated from a seed — no image uploads.
- **Developer Card export** from public profiles: an accessible button renders a 1200×630 card (name, role, seniority, avatar, skills and profile URL) and downloads it as a 2400×1260 PNG using `html2canvas-pro` (loaded on demand).
- **Contact form** delivered through EmailJS via a server-side route handler.
- **SEO**: `metadataBase` with canonical URLs, generated Open Graph images for the site and every profile, dynamic sitemap of all public profiles (featured prioritized) and robots rules that keep private routes out of search.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.1.6 (App Router, Server Components) |
| UI | React 19.2.3, TypeScript 5 (strict), Tailwind CSS 4 |
| Components | Local UI kit, `lucide-react`, `next-themes` |
| Content | `react-markdown` + `remark-gfm` for profile READMEs |
| Card export | `html2canvas-pro` (dynamically imported on click) |
| Data | Native `fetch` wrapper in `lib/api/` (no client data library) |
| Wire types | Generated from the API's OpenAPI document with `openapi-typescript` (`lib/api/openapi.gen.ts`) |
| Tests | Vitest 5 + Testing Library 16 (jsdom per file) |
| CI | GitHub Actions: lint, typecheck, tests and build |
| Backend | [OpenCodex Talent API](https://github.com/Open-Codex/talent-api) (NestJS + Prisma) |
| Deploy | Vercel |

## Requirements

- **Node.js `^22.22.2 || ^24.15.0 || >=26.0.0`** (Node 20 is end of life; Vercel resolves the range to Node 26.x).
- **pnpm `11.22.0`** (`packageManager` pins it) — the only package manager. `pnpm-lock.yaml` is the single tracked lockfile.
- The API running locally on port `5000` for full functionality.

## Getting started

```bash
git clone https://github.com/Open-Codex/opencodex.git
cd opencodex
pnpm install --frozen-lockfile
```

Create `.env.local`:

```env
# Used by client components
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1

# Used by server components (sitemap, server data fetching)
API_URL=http://localhost:5000/api/v1

# Used by the server-side contact route handler (EmailJS)
PUBLIC_EMAILJS_SERVICE_ID=your_service_id
PUBLIC_EMAILJS_TEMPLATE_ID=your_template_id
PUBLIC_EMAILJS_PUBLIC_KEY=your_public_key
# Required when EmailJS strict mode is enabled for server-side API access
EMAILJS_PRIVATE_KEY=your_private_key
```

Run the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

The API must be running at `http://localhost:5000/api/v1`. The deployed API only accepts the production origins as CORS origins, so the local frontend cannot call `api.opencodex.app` directly.

GitHub OAuth (link an existing account and sign in with GitHub) needs no new frontend variables: the login button and dashboard link flow use `NEXT_PUBLIC_API_URL` to reach `/auth/github/*` on the API. The GitHub OAuth App, callback URL and API secrets are configured on the API side (see `../RUNBOOK.md`).

The contact form posts to the same-origin route handler `POST /api/contact`, which validates the fields and sends through the EmailJS REST API using those server-only variables (the `PUBLIC_` prefix is not `NEXT_PUBLIC_`, so Next.js does not inline them into client bundles). `EMAILJS_PRIVATE_KEY` is optional and, when present, is sent as `accessToken`; EmailJS strict mode for server-side API access requires it. In the EmailJS dashboard the email service must be connected and Account → Security must allow API access from server-side environments; the template must use `{{name}}`, `{{email}}`, `{{subject}}` and `{{message}}`.

## Scripts

| Script | Description |
|---|---|
| `pnpm dev` | Development server with hot reload |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build |
| `pnpm lint` | ESLint (flat config, `next/core-web-vitals`) |
| `pnpm typecheck` | TypeScript check without emitting (`tsc --noEmit`) |
| `pnpm test` | Vitest run |
| `pnpm test:watch` | Vitest in watch mode |
| `pnpm test:coverage` | Vitest run with V8 coverage |
| `pnpm api-types:generate` | Regenerate `lib/api/openapi.gen.ts` from the API's `openapi.json` (`../talent-api/openapi.json` by default; override with `OPENAPI_JSON`) |
| `pnpm api-types:check` | Exit non-zero if the committed generated types drift from the exported OpenAPI document |

## Testing

- 33 spec files, **145 passing tests** (verified 2026-12-30): API client (Bearer header, `ApiError`, 204, `no-store` default and `next.revalidate`), type mapping (including availability wire helpers and summary-payload defaults), generated-types drift check (missing document, drift without touching the file, unknown flags), public data helpers (featured/profile cache options and error propagation), developer service (pagination, filters including `remoteOk` and trimmed `search`, `getMe`, cache options, admin featured toggle), skill service (admin update/delete), GitHub OAuth helpers (`lib/__tests__/github-oauth.test.ts`: callback error mapping, fragment/query parsing, link feedback; `auth.service.test.ts`: login URL, exchange/link/unlink requests; callback page success/error/redirect; login GitHub button; dashboard connected accounts, inline unlink confirmation and redirect feedback), `AuthContext` (hydration, expired token, logout), `FilterSidebar` (filters, `aria-pressed`, collapsible group state and technology search label), `DeveloperGrid` (pagination keeps filters and marks the current page with `aria-current`), `ExploreResults` (loading, empty, error and retry), home featured states, profile error boundary, profile metadata (canonical, robots, OG URL, Twitter card), developer card export (accessible button, mocked `html2canvas-pro` capture and download, loading state, empty fields, long-name truncation, skill cap, accessible error, profile integration and regression probes for truncation boundaries, filename sanitization, hostile-text escaping, SSR and SkillBadge sizes), robots rules, sitemap (all profiles, featured priority, API fallback), private route `noindex` metadata, privacy/analytics disclosure (GA4 on the privacy and About pages, plus the GitHub account-linking disclosure covering immutable id, username, encrypted tokens, purpose and unlink path), Consent Mode v2 defaults and the cookie consent banner (accept/reject, stored choice, footer reopening and GA cookie cleanup), the admin panel (accessible Featured/Skills tabs with keyboard switching, 10-per-page developer list, submit-only search with clear/reset and pagination keeping the query, featured toggle with feedback, edit and delete confirmations with cancel/confirm paths, accessible alert on API failure, non-admin redirect), and the dashboard profile load, associated field labels, pressed toggles, top error alert, keyboard skill suggestions, labelled remove actions, save payload with `avatarSeed` and availability `status`, editable seed, availability selector and clearing all skills, the contact flow (route handler validation including subject, EmailJS payload, optional `EMAILJS_PRIVATE_KEY` → `accessToken` and failure paths, page submit and error states) and the login password-recovery notice.
- Specs live in `__tests__/` next to the code under test. The default environment is `node`; a spec that touches the DOM opts in with `// @vitest-environment jsdom` as its first line.
- `globals` is off: import `describe`/`it`/`expect` from `vitest` explicitly.
- `allowOnly: false` makes a stray `.only` fail the suite instead of silently skipping tests.
- CI (`.github/workflows/ci.yml`) runs on every pull request and on pushes to `dev`/`main`. The required check is `Lint, typecheck, tests and build`.

## Project structure

```text
app/                     App Router routes, layout, metadata, sitemap, robots
  api/contact/           Contact form route handler (EmailJS, server-only env)
  auth/github/callback/  GitHub OAuth client callback (exchanges the one-time code)
  p/[username]/          Public developer profile
  dashboard/             Authenticated profile, skills, projects, connected accounts
  admin/                 Admin panel: featured developers and skill catalogue moderation
components/
  layout/                Navbar, Footer
  explore/               Filter sidebar, browser-fetched results, developer grid
  profile/               Developer Card export (client island + offscreen card)
  ui/                    Buttons, badges, markdown renderer
  providers/             AuthContext, theme provider
lib/
  api/                   fetch wrapper, generated OpenAPI wire types and per-domain services
  github-oauth.ts        GitHub OAuth callback/link feedback helpers and external navigation
  types.ts               UI domain types
  mock-actions.ts        Server-side cached public data helpers
```

## API integration

All HTTP calls go through `lib/api/client.ts`:

- Base URL from `NEXT_PUBLIC_API_URL`, fallback `http://localhost:5000/api/v1`.
- JSON headers plus `Authorization: Bearer <token>` when a session exists.
- `204 No Content` resolves to `undefined`.
- Non-2xx responses throw `ApiError(status, message, body)`.
- Requests default to `cache: "no-store"`; only public server reads opt into Next.js Data Cache: featured developers for 300 s and the public profile for 60 s. Explore fetches `GET /developer?...` from the browser so the API rate limit sees the user's IP.

Services in `lib/api/`:

| Service | Responsibility |
|---|---|
| `auth.service.ts` | Login, registration, GitHub OAuth code exchange and link/unlink |
| `developer.service.ts` | Paginated directory, profile by username, featured, own-profile update, admin featured toggle |
| `project.service.ts` | Project CRUD |
| `skill.service.ts` | Catalogue, self-assignment, admin creation, editing and deletion |

Wire types are **generated** into `lib/api/openapi.gen.ts` from `talent-api`'s
`openapi.json` (`pnpm api-types:generate`; `pnpm api-types:check` detects drift).
To refresh them, in the sibling API repo run `pnpm build && pnpm openapi:export` and
then call the script pointing at that file (the default path is
`../talent-api/openapi.json`; `OPENAPI_JSON=<path>` overrides it). Never edit the
generated file by hand. `lib/api/types.ts` aliases the generated schemas (`ApiDeveloperPublic`,
`ApiDeveloperSummary`, `ApiProject`, `ApiSkill`, …), keeps the enum/UI mapping and
`mapApiDeveloperToFrontend` (uppercase API enums → UI labels).

> **Auth note:** the JWT is stored in `localStorage["oct_token"]` and route protection is client-side only. Do not treat it as server-enforced authorization. GitHub sign-in is only for accounts already registered with email+password; there is no GitHub registration button. A linked developer can use either login method.

## Deployment

Vercel builds and deploys every push to `main`; pull requests get preview deployments. Required environment variables:

| Variable | Used by |
|---|---|
| `NEXT_PUBLIC_API_URL` | Client components |
| `API_URL` | Server components (sitemap) |
| `PUBLIC_EMAILJS_SERVICE_ID` | Server route handler (`/api/contact` → EmailJS) |
| `PUBLIC_EMAILJS_TEMPLATE_ID` | Server route handler (`/api/contact` → EmailJS) |
| `PUBLIC_EMAILJS_PUBLIC_KEY` | Server route handler (`/api/contact` → EmailJS) |
| `EMAILJS_PRIVATE_KEY` | Server route handler (`/api/contact` → EmailJS `accessToken`, strict mode) |

GitHub OAuth adds no Vercel variables: the frontend only needs `NEXT_PUBLIC_API_URL` pointing at the API, and the OAuth App/secret configuration lives on the API/VPS side.

The deploy, rollback and environment procedure lives in the workspace runbook (`../RUNBOOK.md`).

## Known limitations

Tracked with evidence in [`ARCHITECTURE.md`](./ARCHITECTURE.md) and the workspace `../architecture.md` §10:

- `language` filter parameters are not sent to the API because the model has no language field; deferred to a later step.
- Password recovery is not implemented: `/login` shows “Forgot password? Coming soon” and the workspace roadmap tracks it as standby until an email sender and API logic are chosen.
- Contact delivery depends on EmailJS account settings (connected email service, server-side API access and, in strict mode, `EMAILJS_PRIVATE_KEY`); any failure shows an error with `contact@opencodex.app` as fallback.
- No root `error.tsx`/`loading.tsx`; the public profile has its own error boundary; profile README fetches have no timeout.

## Related repositories and docs

- API: [Open-Codex/talent-api](https://github.com/Open-Codex/talent-api)
- Frontend architecture: [`ARCHITECTURE.md`](./ARCHITECTURE.md)
- Product definition: [`../OPENCODEX.md`](../OPENCODEX.md)
- System architecture: [`../architecture.md`](../architecture.md)
- Roadmap: [`../ROADMAP.md`](../ROADMAP.md)
- Deploy and rollback: [`../RUNBOOK.md`](../RUNBOOK.md)
- Agent instructions: [`AGENTS.md`](./AGENTS.md)

## Contributing

See [`CONTRIBUTING.md`](./CONTRIBUTING.md). Keep changes scoped: this repository is the frontend only. Contract changes start in the API.

## License

Apache License 2.0. See [`LICENSE`](./LICENSE).
