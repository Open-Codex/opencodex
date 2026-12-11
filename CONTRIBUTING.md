# Contributing to opencodex

Frontend for OpenCodex Talent Hub: Next.js 16, React 19, TypeScript and Tailwind CSS 4.
This document is the public workflow; the execution plan for both repositories lives
in the workspace `ROADMAP.md`.

## Before you start

- Every change starts as a GitHub issue, using the bug or feature template.
- One repository per pull request. Contract changes land in `talent-api` first, then here.
- Do not add dependencies or move lockfiles inside an unrelated pull request; the pnpm
  migration is tracked in ROADMAP Fase 0.

## Workflow

1. Create a branch from `main`: `feat/...`, `fix/...`, `test/...`, `chore/...` or `docs/...`.
2. Commit with [Conventional Commits](https://www.conventionalcommits.org/), for example
   `fix(auth): reject expired tokens`.
3. Open a pull request that links the issue with `Closes #N`.
4. CI must be green before merge.

Titles, descriptions and commit messages are in English, with no AI attribution.

## Pull requests

- Keep them review-sized: around ≤ 400 changed lines. Split larger work into stacked
  pull requests.
- Tests and documentation travel with the behavior.
- Report exactly which commands you ran and their result. Do not claim checks you did
  not run.

## Verification

```bash
pnpm install
pnpm lint
pnpm build
```

There is no test runner and no `typecheck` script yet; both are tracked in ROADMAP
Fase 0. `pnpm build` is the full type check today. For UI changes, also check the
affected route in the browser.

## Code of conduct

See `CODE_OF_CONDUCT.md`.
