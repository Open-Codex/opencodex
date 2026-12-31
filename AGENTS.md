# opencodex — frontend agent instructions

Next.js 16 App Router frontend for OpenCodex Talent Hub. Root workspace context: `../AGENTS.md`.

## Stack

- Next.js `16.1.6`, React `19.2.3`, TypeScript strict, Tailwind CSS 4 (`@tailwindcss/postcss`).
- UI: local components in `components/`, `lucide-react`, `next-themes`, `react-markdown` + `remark-gfm`.
- No data library, no form library.
- Tests: Vitest + Testing Library (`jsdom` only where the DOM is needed).
- Node `^22.22.2 || ^24.15.0 || >=26.0.0`. Node 20 is end of life; Vercel resolves the range to Node 26.x.

## Commands

```bash
pnpm dev            # http://localhost:3000
pnpm build          # production build
pnpm typecheck      # tsc --noEmit
pnpm lint
pnpm test           # vitest run
pnpm test:watch
pnpm test:coverage
pnpm api-types:generate  # regenerate lib/api/openapi.gen.ts from ../talent-api/openapi.json
pnpm api-types:check     # fail if the generated types drifted from openapi.json
```

`api-types:generate` consumes the document exported by `pnpm openapi:export` in
`talent-api` (run `pnpm build && pnpm openapi:export` there first); pass `OPENAPI_JSON=<path>`
if it is not at `../talent-api/openapi.json`.

## Tests

- Specs live in `__tests__/` next to the code under test; shared fixtures in `test/fixtures.ts`.
- `test/setup.ts` loads `@testing-library/jest-dom` and unmounts rendered trees after each test.
- Import `describe`/`it`/`expect` from `vitest` explicitly: `globals` is off on purpose.
- The default environment is `node`. Add `// @vitest-environment jsdom` as the first line of a spec that needs the DOM (storage, React rendering).
- A failing spec makes `pnpm test` exit non-zero; never merge with a red suite.

## Structure

| Path | Purpose |
|---|---|
| `app/` | Routes, layout, metadata, sitemap/robots |
| `components/layout/` | Navbar, Footer, shell |
| `components/ui/` | Buttons, badges, markdown renderer, primitives |
| `components/profile/` | Developer Card export (client island + offscreen card) |
| `components/explore/` | Filter sidebar and developer grid |
| `components/providers/` | `AuthContext`, theme provider |
| `lib/api/` | HTTP client and per-domain services |
| `lib/types.ts` | UI domain types |
| `lib/mock-actions.ts` | Server-side cached public data helpers (featured/profile) |
| `lib/api/contact.service.ts` | Contact form submission to the same-origin route handler |

The only route handler is `app/api/contact/route.ts` (`POST /api/contact`, EmailJS).

## Conventions

- Tabs for indentation in `lib/` and `components/`; match the file you touch.
- Import alias `@/*`.
- Default to Server Components. Add `"use client"` only for state, effects, browser APIs or event handlers.
- API HTTP goes through `lib/api/client.ts` → `fetchApi`. Never call `fetch` directly in a component or page, and never hardcode the API base URL. Same-origin Next route handlers (only `POST /api/contact`) are called from `lib/api/contact.service.ts`.
- Add one function per endpoint in the matching `lib/api/*.service.ts`; wire types come from the generated `lib/api/openapi.gen.ts` (never edit it by hand) and `lib/api/types.ts` aliases those schemas and keeps the mapper/enum maps. Regenerate with `pnpm api-types:generate` after an API contract change and run `pnpm api-types:check` to detect drift; do not hand-write response shapes.
- Enum display mapping lives in the frontend (`SENIORITY_MAP`, `STATUS_MAP`). The wire format is uppercase.
- Styling: Tailwind utilities plus the design tokens in `app/globals.css`. Reuse existing utility classes; avoid adding new large inline-style objects.
- Metadata: every public route should have a title/description. Do not remove `generateMetadata` from `/p/[username]`.
- Accessibility: interactive elements must be real buttons/links; add `aria-pressed` for toggles and `aria-expanded` for collapsible groups; associate form labels (or `aria-label` when the visual cue is a placeholder). The global `:focus-visible` ring in `app/globals.css` covers controls without `.btn`/`.input` focus styles.

## Auth

- Token key: `localStorage["oct_token"]`. Do not introduce a second storage key.
- `AuthContext` decodes the JWT payload without verifying the signature; never treat that decode as authorization.
- Route protection is client-side only (`dashboard`, `admin`). Do not claim server-side protection exists.
- GitHub OAuth (Step 46) is link + login only: `/login` links to `${API_BASE}/auth/github/login`; `app/auth/github/callback/page.tsx` reads the one-time `#code=` fragment, exchanges it through `AuthService.exchangeGithubCode`, stores the token with `AuthContext.login()` and replaces to `/dashboard`; `/dashboard` "Connected accounts" uses `AuthService.startGithubLink()` (`POST /auth/github/link` → `authorizeUrl` → `navigateToExternalUrl`) and `AuthService.unlinkGithub()` (`DELETE /auth/github/link`, inline confirmation). There is no GitHub button on `/register` and no OAuth registration. Error/feedback messages live in `lib/github-oauth.ts`. No new Vercel env vars: the API base comes from `NEXT_PUBLIC_API_URL`.

## Known gotchas

- `lib/mock-actions.ts` does not swallow errors. It wraps the two public server reads with Next.js Data Cache: featured developers `revalidate: 300`, public profile `revalidate: 60`. Home shows a featured error state; `/p/[username]` only calls `notFound()` on API 404 and renders `app/p/[username]/error.tsx` for other failures.
- Explore listing and filters fetch from the browser (`components/explore/ExploreResults.tsx` → `DeveloperService.getAll`) so the API rate limit sees the user’s IP; do not move that fetch back into a Server Component.
- `fetchApi` defaults to `cache: "no-store"`. Only public server reads pass `next: { revalidate }`; authenticated routes and mutations must stay uncached.
- `/dashboard` loads the own profile with `GET /developer/me` (JWT; added to the API in Step 21). Do not reintroduce the `GET /developer?limit=50` scan.
- `/dashboard` sends `avatarStyle`, the editable `avatarSeed` (≤ 64 chars) and the availability `status` (`AVAILABLE`/`BUSY`/`UNAVAILABLE` via `statusToApi`, loaded with `availabilityFromApi`) in `PATCH /developer/me`; saving always calls `POST /skill/me`, so removing every skill sends `{ skills: [] }` and clears them (API supports the empty array since Step 34 / B-WEB-06; status editable since Step 41).
- `/dashboard` project creation: `Add Project` only adds a local draft (`isNew`, empty fields); `POST /project` runs only on `Create Project` (non-empty title required). Drafts skip the `onBlur` PATCH and discard locally without `DELETE`; after creation the card uses the real id and autosaves on blur like existing projects. Invalid URLs are rejected by the API; the draft stays and shows an inline alert in the card (Step 38 / B-WEB-08).
- The explore `remote` toggle (`?remote=true`) is forwarded to the API as `remoteOk=true` (`GET /developer`). `language` parameters are not forwarded because the model has no language field; deferred to a later step.
- `/p/[username]` fetches the README from `raw.githubusercontent.com` (only `main`, no timeout).
- Developer Card export (Step 45): `/p/[username]` mounts `components/profile/ExportDeveloperCard.tsx` (client island) with an accessible "Download Developer Card" button and an offscreen `1200×630` card (`data-testid="developer-card"`, `aria-hidden`, fixed brand colors independent of the theme). Export dynamically imports `html2canvas-pro` (declared deviation from the roadmap's `html2canvas`: same API, maintained fork with modern CSS support), captures at `scale: 2` (`2400×1260` PNG) and downloads `opencodex-<username>-card.png`. Long names/headlines truncate in JS; empty fields fall back to `@username`/`Developer` or are omitted; failures show `role="alert"`. Tests mock `html2canvas-pro` and `URL.createObjectURL`/anchor click because jsdom has no canvas; real pixel fidelity requires a browser smoke test.
- SEO metadata uses `SITE_URL` from `lib/site.ts` as `metadataBase`. Open Graph images are generated with `next/og`: `app/opengraph-image.tsx` (site) and `app/p/[username]/opengraph-image.tsx` (profile, with a Featured badge when `dev.featured`). Do not reintroduce `/og-image.png`; avoid glyphs outside the default font (like `★`) in OG image text because they trigger dynamic font downloads.
- `/admin` (Step 44 + search follow-up) requires `systemRole === "ADMIN"` client-side; the API enforces `JwtAuthGuard` + `RolesGuard` on its endpoints. It has accessible `Featured Developers` and `Skills` tabs (`role=tablist/tab/tabpanel`, arrow-key switching); Featured is the default and loads developers 10 per page via `GET /developer?page=N&limit=10` (with `search` when a query is active). The search form submits only on Enter/button (never per keystroke, protecting the 120/min developer-read budget), trims, resets to page 1, keeps the query across pages/retry, and offers Clear plus a query-aware empty state. It toggles `featured` with `PATCH /developer/:id/featured`, edits with `PATCH /skill/:id`, and deletes with `DELETE /skill/:id` (Skills tab). Both edit and delete open an inline confirmation step and send no request until confirmed; deleting warns that the skill is removed from every developer profile (the API deletes only its `DeveloperSkill` rows and the skill in one transaction). The home reflects the featured mark within its 300 s featured cache; the public profile/OG within 60 s.
- `app/robots.ts` disallows `/dashboard`, `/admin`, `/login` and `/register` (no trailing slash); `app/dashboard/layout.tsx` and `app/admin/layout.tsx` export `noindex` metadata. `app/sitemap.ts` includes every public profile, with featured profiles at `daily`/priority `0.9` and the rest at `monthly`/priority `0.6`.
- GA4 is gated by Google Consent Mode v2. `lib/consent.ts` builds the `beforeInteractive` default script in `app/layout.tsx` (all four v2 fields denied; stored `localStorage["oct_consent"]` can grant only `analytics_storage`) and the update payload keeps ad fields denied. The banner and footer "Cookie settings" live in `components/layout/CookieConsent.tsx`; the banner renders `null` while the server snapshot is `loading` to avoid a hydration mismatch, and rejecting/withdrawing clears `_ga*` cookies.
- The privacy policy (`app/privacy/page.tsx`) discloses GitHub account linking (immutable GitHub numeric account ID, username, encrypted access/refresh tokens with AES-256-GCM, purpose, and the Dashboard → Connected accounts → Unlink GitHub path, keeping password login). Keep this disclosure aligned if GitHub scopes or token usage change (e.g. Steps 47/48); `app/__tests__/privacy-github.test.tsx` pins the key disclosures.
- `/contact` posts through `lib/api/contact.service.ts` to the same-origin route handler `POST /api/contact` (`app/api/contact/route.ts`), which validates `{ name, email, subject, message }` (subject ≤ 200) and calls EmailJS REST (`https://api.emailjs.com/api/v1.0/email/send`) with `PUBLIC_EMAILJS_SERVICE_ID`, `PUBLIC_EMAILJS_TEMPLATE_ID` and `PUBLIC_EMAILJS_PUBLIC_KEY`, plus optional `EMAILJS_PRIVATE_KEY` sent as `accessToken` when EmailJS strict mode requires it. Those variables are server-only: `PUBLIC_` is not `NEXT_PUBLIC_`, so Next.js does not inline them into client bundles; never read them in client components. Template params are `name`, `email`, `subject`, `message`. EmailJS needs a connected email service and Account → Security → API access from server-side environments enabled; otherwise the route returns 502/500 and the form shows an error with `contact@opencodex.app` as fallback.
- `/login` shows "Forgot password? Coming soon" as a non-interactive note with no link. Password recovery has no API endpoint yet and is tracked as standby in the workspace roadmap; do not restore the dead `href="#"` link.
- GitHub OAuth: the callback code travels in the URL fragment (`/auth/github/callback#code=...`), never the query string, and the app JWT is only obtained after `POST /auth/github/exchange`. The callback page is `noindex` via its layout. Dashboard link feedback arrives as `?github=linked` or `?github=error&reason=...`, is shown once and the query is removed with `history.replaceState`. `lib/github-oauth.ts` centralizes error messages and external navigation (mocked in tests).

## Change discipline

- Touch only what the task asks. Do not “clean up” dead code, dependencies, or formatting in unrelated files.
- pnpm is the only package manager: keep `pnpm-lock.yaml` as the single tracked lockfile and never commit `package-lock.json`, `yarn.lock` or `bun.lock`. Vercel picks the package manager from the lockfile, so an extra one silently changes the deployment install. See root `AGENTS.md`.
- Any change to an API call requires the matching API capability to exist first, or an explicit note that it is blocked on the API.
- Verification for this repo: `pnpm lint` + `pnpm typecheck` + `pnpm test` + `pnpm build`, plus a manual check of the affected route(s). Report the exact commands and results.
