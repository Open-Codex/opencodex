# Contributing to opencodex

Frontend for OpenCodex Talent Hub: Next.js 16, React 19, TypeScript and Tailwind CSS 4.
This document is the public workflow; the execution plan for both repositories lives
in the workspace `ROADMAP.md`.

## Before you start

- Every change starts as a GitHub issue, using the bug or feature template.
- One repository per pull request. Contract changes land in `talent-api` first, then here.
- Do not add dependencies or move lockfiles inside an unrelated pull request; pnpm is
  the only package manager and `pnpm-lock.yaml` is the only lockfile.

## Workflow

1. Create a branch from `main`: `feat/...`, `fix/...`, `test/...`, `chore/...` or `docs/...`.
2. Commit with [Conventional Commits](https://www.conventionalcommits.org/), for example
   `fix(auth): reject expired tokens`.
3. Open a pull request that links the issue with `Closes #N`.
4. CI must be green before merge.

Titles, descriptions and commit messages are in English, with no AI attribution.

## Branch protection and contribution flow

`main` is the production branch and is protected on GitHub. Changes reach it
only through a pull request with a green CI; direct pushes, force pushes and
branch deletion are blocked, including for administrators. No approval is
required: maintainers merge their own pull requests.

`dev` mirrors `main` and is not part of the contribution flow; do not open pull
requests against it. It is protected against force pushes and deletion.

### Maintainer flow

1. Branch from `main`, commit, and open a pull request against `main`.
2. Wait for the `Lint, typecheck, tests and build` check to pass.
3. Merge the pull request with a merge commit and delete the feature branch.

### External contributions

Issues are open to everyone. To contribute code without write access:

1. Fork the repository and create a branch in your fork.
2. Open a pull request against `main` that links the issue with `Closes #N`.
3. CI runs on the pull request. The first contribution from a new contributor
   needs a maintainer to approve the workflow run.
4. A maintainer reviews and merges the pull request. External contributors
   cannot push to `main` or merge pull requests; they can rewrite their own fork.

If the CI job name changes, update the required status check in the branch
protection settings; otherwise pull requests wait for a check that no longer
exists.

## Pull requests

- Keep them review-sized: around ≤ 400 changed lines. Split larger work into stacked
  pull requests.
- Tests and documentation travel with the behavior.
- Report exactly which commands you ran and their result. Do not claim checks you did
  not run.

## Verification

Run the same commands CI runs:

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The build uses dummy API URLs in CI; locally, `.env.local` is enough. For UI changes,
also check the affected route in the browser. `pnpm test:coverage` shows the V8 coverage
report if you touch tested logic.

If the API wire contract changed, in the sibling `talent-api` repo run
`pnpm build && pnpm openapi:export`, then regenerate the frontend types with
`pnpm api-types:generate` and confirm `pnpm api-types:check` passes. Never edit
`lib/api/openapi.gen.ts` by hand.

## Code of conduct

See `CODE_OF_CONDUCT.md`.
