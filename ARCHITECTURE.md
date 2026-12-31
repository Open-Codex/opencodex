# Architecture — opencodex

Repo-scoped architecture of the OpenCodex Talent Hub frontend. Verified against the code
on **2026-12-20**; it describes the current state, not the target state. Product scope,
the cross-repo contract and the evolution plan live in the workspace docs
(`../OPENCODEX.md`, `../architecture.md`, `../ROADMAP.md`).

## 1. Role in the system

This repository is the web client: Next.js 16 App Router deployed on Vercel. It renders
public profiles and the explore directory, and hosts the authenticated dashboard and the
admin panel. All data comes from the separate NestJS API over HTTP; there is no shared
type package, so the wire types are generated from the API's OpenAPI document into
`lib/api/openapi.gen.ts` (`pnpm api-types:generate`, drift check `pnpm api-types:check`).
`lib/api/types.ts` aliases those schemas and keeps the enum/UI mapping by hand.

## 2. Runtime topology

```text
Browser
   │
   ▼
Vercel (opencodex.app) ── Next.js 16 App Router
   │  fetch (REST, /api/v1)
   ▼
api.opencodex.app ── Cloudflare ── Oracle Cloud VPS ── NestJS + Neon PostgreSQL
```

- Client components call the API through `NEXT_PUBLIC_API_URL`.
- Server components (sitemap, public profile) use `API_URL`.
- The deployed API CORS only allows the production origins, so local development runs
  against a local API.

## 3. Stack

| Element | Value |
|---|---|
| Framework | Next.js 16.1.6 (App Router, Server Components) |
| UI | React 19.2.3, TypeScript 5 strict, Tailwind CSS 4 |
| Components | Local UI kit, `lucide-react`, `next-themes` |
| Markdown | `react-markdown` + `remark-gfm` |
| Card export | `html2canvas-pro` (dynamic import; 1200×630 card → 2400×1260 PNG) |
| Data | Native `fetch` wrapper in `lib/api/`, no data library |
| Tests | Vitest 5 + Testing Library 16; `node` default, `jsdom` per file |
| Runtime | Node `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`; pnpm 11.22.0 |
| Deploy | Vercel |

## 4. Routing and render model

| Route | File | Type | Notes |
|---|---|---|---|
| `/` | `app/page.tsx` | Server | Home + featured profiles (cached 300 s) |
| `/about` | `app/about/page.tsx` | Server | — |
| `/faq` | `app/faq/page.tsx` | Server | Own metadata |
| `/privacy` | `app/privacy/page.tsx` | Server | — |
| `/login` | `app/login/page.tsx` | Client | Form + `AuthContext`; password recovery marked coming soon |
| `/register` | `app/register/page.tsx` | Client | Form + `AuthContext` |
| `/dashboard` | `app/dashboard/page.tsx` | Client | Own profile, skills, projects |
| `/admin` | `app/admin/page.tsx` | Client | Requires `systemRole === "ADMIN"`; Featured Developers (search + 10/page) and Skills tabs; featured toggle and skill edit/delete (with confirmations) |
| `/explore` | `app/explore/page.tsx` | Server + client results | Filters and grid fetched from the browser |
| `/contact` | `app/contact/page.tsx` | Client | Contact form → `POST /api/contact` → EmailJS REST |
| `/api/contact` | `app/api/contact/route.ts` | Route handler | Validates `{ name, email, subject, message }` and sends via EmailJS (server-only env) |
| `/p/[username]` | `app/p/[username]/page.tsx` | Server | Public profile (cached 60 s) + route `error.tsx`; sidebar hosts the Developer Card export client island |
| `/sitemap.xml` | `app/sitemap.ts` | Server | Revalidates every 86400 s |
| `/robots.txt` | `app/robots.ts` | Server | — |

There is no `middleware.ts`, root `error.tsx`, `loading.tsx` or `not-found.tsx`; only
`/p/[username]` has a route-level `error.tsx`. `app/dashboard/layout.tsx` and
`app/admin/layout.tsx` exist only to export `noindex` metadata; the visual shell is
still `app/layout.tsx`. There are no Server Actions. The only route handler is `POST
/api/contact` (`app/api/contact/route.ts`), which validates the message and forwards it
to EmailJS REST using the server-only `PUBLIC_EMAILJS_*` variables (no `NEXT_PUBLIC_`
prefix, so they never reach the browser) and, when set, `EMAILJS_PRIVATE_KEY` as
`accessToken` for EmailJS strict mode. The public
profile fetches the user’s README directly from `raw.githubusercontent.com` (only the
`main` branch, no timeout).

**Developer Card export:** `/p/[username]` mounts `components/profile/ExportDeveloperCard.tsx`
(a client island). It renders an offscreen `1200×630` card (`aria-hidden`, fixed brand
colors independent of the theme) with name, headline (seniority + role), avatar, up to 10
skills and the public profile URL, and exports it on click through `html2canvas-pro`
(dynamically imported, `scale: 2`, so the PNG is `2400×1260`) downloaded as
`opencodex-<username>-card.png`. Long names/headlines truncate in JS, empty fields fall
back to `@username`/`Developer` or are omitted, and failures show an accessible
`role="alert"`. The dependency is `html2canvas-pro` instead of the roadmap’s
`html2canvas` (declared deviation: same API, maintained fork with modern CSS support).

## 5. API access layer

`lib/api/client.ts` is the only HTTP wrapper:

```text
Public server reads
        │
        ▼
lib/mock-actions.ts  ──►  lib/api/*.service.ts  ──►  fetchApi()
  (next.revalidate)                                   ├── Bearer from localStorage
                                                      └── cache: "no-store" by default
Browser (explore results, dashboard, auth)
        │
        └───────────────►  lib/api/*.service.ts  ──►  fetchApi()
```

- Base URL: `NEXT_PUBLIC_API_URL`, fallback `http://localhost:5000/api/v1`.
- Token: `localStorage["oct_token"]`, sent as `Authorization: Bearer` when present.
- Errors: `ApiError(status, message, body)`; 204 resolves to `undefined`.
- No timeout, no retry, no token refresh.
- Contact submissions are the same-origin exception: `lib/api/contact.service.ts` posts to
  `/api/contact`; the route handler calls EmailJS REST server-side (sending
  `EMAILJS_PRIVATE_KEY` as `accessToken` when set). Do not call EmailJS or read its
  environment variables from client components.
- `fetchApi` defaults to `cache: "no-store"` so authenticated routes and mutations are
  never cached. Only public server reads pass `next.revalidate`: featured developers
  300 s, public profile 60 s; cache hits do not call the API.
- `lib/mock-actions.ts` is not a mock: it wraps those two public server reads and lets
  errors propagate. Home renders a featured error state, and `/p/[username]` only
  returns 404 when the API returns 404; any other failure is rendered by
  `app/p/[username]/error.tsx`.
- Explore (`components/explore/ExploreResults.tsx`) is a Client Component that fetches
  `GET /developer?...` from the browser, so the API rate limit sees the user’s IP
  instead of Vercel’s egress IP. The UI distinguishes loading, error (with retry) and
  empty results.

## 6. Authentication model

1. `POST /auth/login` or `/auth/register` returns `{ access_token }`.
2. `AuthContext.login()` stores the token in `localStorage` and decodes the payload with
   `atob` (no signature verification).
3. The context exposes `{ userId, email, systemRole }`.
4. Route protection is client-side only: `/dashboard` redirects when there is no user;
   `/admin` requires `systemRole === "ADMIN"`.
5. There is no refresh, revocation or server-side logout.
6. Password recovery is not implemented; `/login` shows "Forgot password? Coming soon"
   and the workspace roadmap tracks it as standby. There is no reset endpoint or token
   model.
7. GitHub OAuth (Step 46) is link + login only: `/login` offers "Sign in with GitHub"
   (link to `${API_BASE}/auth/github/login`), and `/auth/github/callback` reads the
   one-time exchange code from the URL fragment, posts it to `POST /auth/github/exchange`
   and stores the returned JWT through `AuthContext.login()`. The dashboard "Connected
   accounts" section starts the link flow with `POST /auth/github/link` (redirects the
   browser to `authorizeUrl`) and unlinks with `DELETE /auth/github/link` after inline
   confirmation. There is no GitHub button on `/register`; GitHub never creates accounts
   or links by email. The frontend never sees GitHub tokens. `lib/github-oauth.ts` maps
   callback/link errors to friendly messages.

An XSS can read the token. There is no `Content-Security-Policy` in `next.config.ts`
(Fase 3 tracks both).

## 7. SEO and analytics

- Global metadata lives in `app/layout.tsx` with `metadataBase` from `SITE_URL`
  (`lib/site.ts`), title template, Open Graph and Twitter fields.
- Real 1200×630 Open Graph images are generated with `next/og` (`ImageResponse`):
  `app/opengraph-image.tsx` for the site and
  `app/p/[username]/opengraph-image.tsx` per profile (name, role and a Featured
  badge when `dev.featured`). Both emit absolute `og:image`/`twitter:image` URLs.
  There is no static `/og-image.png`.
- Profile `generateMetadata` keeps title/description and adds
  `robots: index, follow`, canonical `/p/[username]`, `og:url` resolved against
  `metadataBase` and `twitter:card: summary_large_image`. A missing profile returns
  404 with `noindex`.
- `app/sitemap.ts` uses `SITE_URL` and `API_URL`; it includes the static pages plus
  every public profile, with featured profiles at `daily`/priority `0.9` and the rest
  at `monthly`/priority `0.6`. `priority` and `changefreq` are sitemap hints; Google
  does not guarantee crawl priority from them.
- `app/robots.ts` allows `/` and disallows `/dashboard`, `/admin`, `/login` and
  `/register`; the sitemap points to `https://opencodex.app/sitemap.xml`.
  `app/dashboard/layout.tsx` and `app/admin/layout.tsx` also set
  `robots: { index: false, follow: false }`.
- GA4 (`gtag`, ID `G-X33ZHKR5M8`) is in `app/layout.tsx` and gated by Google Consent
  Mode v2: a `beforeInteractive` script (`lib/consent.ts`) defines `dataLayer`/`gtag`
  and sets all four v2 fields denied by default, reading stored `oct_consent` only to
  grant `analytics_storage`; ad fields stay denied. The banner
  (`components/layout/CookieConsent.tsx`) shows only with no stored choice, persists
  Accept/Reject in `localStorage`, calls `gtag('consent', 'update', ...)`, clears `_ga*`
  cookies on reject/withdrawal and can be reopened from "Cookie settings" in the footer.
  The privacy policy and About page disclose the tag and consent flow (B-WEB-10, Step 36
  plus consent follow-up). The privacy policy also discloses GitHub account linking
  (immutable GitHub numeric account ID, username, encrypted access/refresh tokens,
  purpose, and the Dashboard → Connected accounts → Unlink GitHub path).

## 8. Testing and CI

- Vitest with `@vitejs/plugin-react`; `vitest.config.mts` resolves the `@/*` alias from
  `tsconfig.json` natively.
- 33 spec files and **145 passing tests** (verified 2026-12-30): API client (including
  cache modes), API type mapping (including summary payload defaults and unknown enum
  fallbacks), generated-types drift check (missing document, drift without modifying the
  file, unknown flags), public data helpers (cache options and error
  propagation), developer service (filters including `remoteOk` and trimmed `search`,
  `getMe`, cache options and admin featured toggle), skill service (admin update/delete),
  GitHub OAuth (helper error/feedback mapping and fragment/query parsing, auth service
  exchange/link/unlink requests, callback page exchange/error/redirect states, login
  GitHub button and dashboard connected accounts/inline unlink/redirect feedback),
  `AuthContext`, `FilterSidebar` (filters, `aria-pressed`, collapsible group
  state and search label), `DeveloperGrid` (pagination keeps filters and marks the
  current page with `aria-current`), `ExploreResults` (loading, empty, error and retry),
  home featured states, profile error boundary, profile metadata (canonical, robots, OG
  URL and Twitter card), developer card export (accessible button, mocked
  `html2canvas-pro` capture and download, loading state, empty fields, long-name
  truncation, skill cap, accessible error, profile integration and regression probes for
  truncation boundaries, filename sanitization, hostile-text escaping, SSR and
  SkillBadge sizes), robots rules, sitemap
  (all profiles, featured priority and API fallback), private route `noindex` metadata,
  privacy/analytics disclosure (GA4 on the privacy and About pages, plus GitHub linking
  id/username/encrypted tokens/purpose/unlink disclosure), Consent Mode v2
  defaults and the cookie consent banner (accept/reject, stored choice, footer reopening
  and GA cookie cleanup), the admin
  panel (accessible tabs with arrow-key switching, 10-per-page developers, submit-only
  search with clear/reset and search kept across pages, featured toggle with feedback,
  edit/delete confirmations and cancel paths, accessible alert on API error, non-admin
  redirect), the dashboard
  profile load, associated labels, pressed toggles, top error alert, keyboard skill
  suggestions, labelled remove actions, save payload with `avatarSeed` and availability
  `status`, editable seed, availability selector, clearing all skills, the contact flow (route handler validation including subject,
  EmailJS payload, optional `EMAILJS_PRIVATE_KEY` → `accessToken` and failures, page
  submit and error states) and the login password-recovery notice.
- Specs live in `__tests__/` next to the code. The default environment is `node`; DOM
  specs opt in with `// @vitest-environment jsdom` as the first line. `globals` is off;
  `allowOnly: false` turns a stray `.only` into a failure.
- Coverage uses the V8 provider; `pnpm test:coverage` writes text and HTML reports.
- CI (`.github/workflows/ci.yml`) runs on `pull_request` and push to `dev`/`main` with
  Node 24 and pnpm cached: frozen install → lint → typecheck → test → build, with dummy
  API URLs for the build. The required check is `Lint, typecheck, tests and build`.

## 9. Deployment

- Vercel builds every push to `main` (production) and every pull request (preview).
- Environment variables: `NEXT_PUBLIC_API_URL`, `API_URL`, the server-only EmailJS trio
  `PUBLIC_EMAILJS_SERVICE_ID`, `PUBLIC_EMAILJS_TEMPLATE_ID` and `PUBLIC_EMAILJS_PUBLIC_KEY`,
  and the optional `EMAILJS_PRIVATE_KEY` (used by `POST /api/contact`; local API defaults
  point to `http://localhost:5000/api/v1`). `EMAILJS_PRIVATE_KEY` is sent as `accessToken`
  and is required when EmailJS strict mode is enabled for server-side API access. EmailJS
  also requires a connected email service, server-side API access enabled in
  Account → Security and a template using `{{name}}`, `{{email}}`, `{{subject}}` and
  `{{message}}`; missing settings make the route answer 502.
- Rollback is Vercel’s deployment rollback or a revert commit; the versioned procedure
  lives in the workspace `../RUNBOOK.md`.
- GitHub OAuth needs no new Vercel variables; the API must be deployed with its GitHub
  OAuth env vars and callback URL first, and the browser reaches `/auth/github/*` through
  `NEXT_PUBLIC_API_URL`.
- `dev` mirrors `main`; it is not a deploy branch.

## 10. Conventions

- Default to Server Components; add `"use client"` only for state, effects, browser APIs
  or event handlers.
- API HTTP goes through `lib/api/client.ts` → `fetchApi`; never call `fetch` directly in a
  component and never hardcode the API base URL. Same-origin Next route handlers (only
  `POST /api/contact`) are called from `lib/api/contact.service.ts`.
- One function per endpoint in the matching `lib/api/*.service.ts`; keep DTO mapping in
  `lib/api/types.ts`.
- Wire types come from the generated `lib/api/openapi.gen.ts` (`pnpm api-types:generate`
  from `talent-api`'s `openapi.json`; `pnpm api-types:check` detects drift). Never edit
  the generated file by hand or hand-write response shapes in `lib/api/types.ts`: change
  the API DTO/Swagger and regenerate, then update the enum/UI mapping if needed.
- GitHub OAuth UI helpers live in `lib/github-oauth.ts`; the login URL is built with
  `getApiBaseUrl()`/`getGithubLoginUrl()`, and the callback page reads the exchange code
  from the URL fragment (never from the query) before calling `AuthService.exchangeGithubCode`.
- Enum display mapping lives in the frontend (`SENIORITY_MAP`, `STATUS_MAP`); the wire
  format is uppercase.
- Use the Tailwind tokens and utility classes from `app/globals.css`; avoid new large
  inline style objects.
- Interactive elements must be real buttons/links, with `aria-pressed` for toggles and
  `aria-expanded` for collapsible groups; form controls need associated labels (or
  `aria-label` when the visual cue is only a placeholder). The global `:focus-visible`
  ring in `app/globals.css` covers controls without `.btn`/`.input` focus styles.
- Keep `pnpm-lock.yaml` as the only lockfile: Vercel picks the package manager from it.

## 11. Known debt

See [`README.md`](./README.md#known-limitations) for the user-visible list. Structural
debt:

- Monolithic pages with extensive inline styles (`dashboard`, public profile).
- Seniority/role lists duplicated across register, dashboard and `mock-actions`.
- `mapApiDeveloperToFrontend` fills `country`, `languages` and `tags` with empty values
  the API does not expose.
- No root `error.tsx`/`loading.tsx`; the public profile has its own error boundary;
  README fetches without timeout.
- Password recovery is not implemented; `/login` shows "Forgot password? Coming soon" and
  the workspace roadmap tracks it as standby (needs an email sender and API logic).
- Contact submissions have input validation but no rate limiting or captcha; EmailJS
  account quotas and server-side restrictions apply.

## 12. References

- Repo workflow: [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- Repo README: [`README.md`](./README.md)
- Agent instructions: [`AGENTS.md`](./AGENTS.md)
- System architecture: [`../architecture.md`](../architecture.md)
- Roadmap: [`../ROADMAP.md`](../ROADMAP.md)
