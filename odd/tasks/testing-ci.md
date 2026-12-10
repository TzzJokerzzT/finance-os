# Testing harness and GitHub CI

Gives this repository a runner it never had (five `*.test.ts` files exist against `bun:test` with nothing installed), a unit and integration suite for the non-login modules, and a GitHub Actions pipeline. Login stays out of scope.

## Specs

- **S1** — Unit and integration tests run through one configured runner. Verbatim request: "Implementamos testing unitarios e integración, con jest y vitest". Decision D1 narrows the stack to Vitest for both layers; keeping Jest and Vitest side by side means two transform pipelines, two module configs and two setups for the same job.
- **S2** — Login is out of scope. Verbatim: "de momento no implementes test para el login ya que esa feature no esta en mi scope es para otra persona". No test is added under `src/features/auth/login/**` or `app/login/**`, and no test asserts login behavior indirectly. The existing `src/features/auth/login/utils/validation.test.ts` is left exactly as it is and is not collected by the suite.
- **S3** — GitHub CI/CD. Verbatim: "luego implementemos CI/CD para github". Decision D3: one GitHub Actions workflow on `pull_request` and on pushes to `production` that installs with Bun and runs, in this order, Biome check, `tsc --noEmit`, the Vitest suite, and `next build`.
- **S4** — Delivery stays with the human. Verbatim: "Yo me encargo de subir los cambios al repositorio". No push, no remote creation, no pull request, no tag.
- **S5** — Integration covers UI and network. Decision D2: React Testing Library for components and hooks, MSW for HTTP contracts.
- **S6** — The existing `bun:test` files keep every assertion they already have and run under the chosen runner: `bun:test` imports and the `@types/bun` workaround comments disappear, assertions do not.
- **S7** — `bun run test` (single run, non-watch), `bun run test:watch`, `bun run typecheck` and `bun run lint` work from a clean `node_modules`, and `bun run build` still passes. A suite that only passes in watch mode or only with the dev server running does not satisfy this spec.

- **S8** — `bun run lint` (repo-wide `biome check`) exits 0 on this branch. Decision D4: pre-existing debt is fixed rather than muted, so no `continue-on-error` and no path-wide lint exclusions; warnings and infos may remain because they do not fail the gate.

## Tasks

- **T8** — Make the repo-wide lint gate green: 133 lint errors in `design/**/*.html` (a11y SVG titles, inner declarations, unused variables) and the format errors in `next.config.ts`. `package.json` and `tsconfig.json` are formatted by Bun and Next, so the formatter is disabled for them instead of enforcing tabs the tools rewrite. Specs: S8. Commit: style: clear the design artifact lint debt
- **T1** — Install the harness and wire the scripts: dev dependencies, `vitest.config.ts`, shared setup file, `test`/`test:watch`/`typecheck` scripts. Specs: S1, S5, S7. Commit: feat(testing): add the vitest harness and scripts
- **T2** — Migrate the five `bun:test` files to the runner, assertions untouched. Specs: S6. Commit: test(auth): run the register utils tests on vitest
- **T3** — Unit suite for the pure non-login modules (money, classes, theme, remaining register utils gaps). Specs: S1, S2. Commit: test(ui): cover the unit-level non-login modules
- **T4** — Integration suite: MSW server plus RTL over `RegisterForm`, `useRegister`, `register-service` and the http client. Specs: S1, S5, S2. Commit: test(auth): cover the register flow end to end
- **T5** — GitHub Actions workflow. Specs: S3. Commit: ci: add the github actions pipeline
- **T7** — Add a spec line for the lint gate. Specs: S8.
- **T6** — Verify: lint, typecheck, suite and build green on the branch; no login test added. Specs: S2, S7. Commit: none (verification)

## Log

- **L1** — "Implementamos testing unitarios e integración, con jest y vitest de momento no implementes test para el login ya que esa feature no esta en mi scope es para otra persona, luego implementemos CI/CD para github. Yo me encargo de subir los cambios al repositorio"
- **L2** — Decisions taken with the human in this session: D1 Vitest only (unit and integration); D2 integration covers UI plus network (RTL + MSW); D3 CI runs lint + typecheck + tests + build with Bun. Chosen on the explicit ask: "Solo Vitest (recomendado)", "UI + red (recomendado)", "lint + typecheck + tests + build".
- **L3** — Human decision on the red lint gate: "Arreglar la deuda y bloquear todo". Human decision on commit signing: "Desbloqueo la clave y espera", so commits stay SSH-signed. Discovery in L4 reframed the debt: all 133 lint errors live in `design/**/*.html` mockups; `src/` and `app/` are clean.
- **L4** — Lint debt reframed by evidence: no error lives in `src/` or `app/`; 133 were in `design/**/*.html` mockups and 4 were formatting in `design`/`next.config.ts`. The static divider at `design/financeos/13-components.html:1824` keeps `role="presentation"`, matching the sibling `.nav-sep` dividers, because Biome demands `aria-valuenow` for `role="separator"` and a non-focusable divider must not claim a value.
- **L5** — Review slice boundary: at the close of the unit suite the branch holds 429 authored changed lines in 3 commits, past the ~400-line guidance. Delivery shape (two chained PRs: harness plus unit, then integration plus CI) is the human's call; the work keeps landing in reviewable commits regardless.
- **L6** — Verification on the branch, before independent review: `bun run lint` exit 0 (371 warnings, 167 infos, none blocking), `bun run typecheck` exit 0, `bun run test` exit 0 (15 files, 85 tests), `bun run build` exit 0 with the five routes prerendered. `bunx vitest run src/features/auth/login` collects nothing, and `git diff origin/production...HEAD -- src/features/auth/login app/login` is empty, so S2 holds by configuration and by absence of edits.
- **L7** — Final slice: 6 commits, 2102 authored changed lines, of which the largest block is formatting and a11y metadata inside the 16 design artboards. Delivery shape stays the human's decision.
- **L8** — Independent verification: S1-S8 covered, no blocker, eight advisories. Applied: the network proof and the isolation guard (two new files), the retitle of a test whose name claimed more than it asserted, `packageManager` aligned to the lockfile-authoring Bun 1.4.5, and 15 s test/hook timeouts for slower CI runners. Rejected with reason: the cross-origin variant of the base-URL test (jsdom rejects the XHR as a `Network Error` before MSW can see it, so it was rewritten as a same-origin path-prefix proof and confirmed non-vacuous by removing `baseURL`), `ThemeProvider` in the render helper (`RegisterForm` consumes no theme context), and `retry: 1` in the test query client (the covered path is a mutation).
- **L9** — Post-hardening gate: `bun run lint` 0, `bun run typecheck` 0, `bun run test` 0 (17 files, 88 tests), `bun install --frozen-lockfile --dry-run` 0, `bun run build` 0.
- **L10** — History reordered on the human's decision ("Reordenar: cada commit verde") so no commit is red: design lint debt first, harness and the bun:test migration in one commit, then unit, integration and network suites, then CI, then docs. Verified commit by commit: `bun run lint` exits 0 in all seven, the suite grows 36 -> 62 -> 85 -> 88, and the CI commit lands when both gates are already green. Tree is byte-identical to the pre-rewrite branch.

