# TikDD agent guide

TikDD resolves media links across languages. Keep the SEO Web app, control-plane API,
resolver Workers and Delivery service decoupled.

## Work items

- For scope and acceptance criteria, use the relevant entry in [the roadmap](docs/development-plan.md)
  and its linked work item. When resuming, check Git and any relevant PR or deployment state
  before repeating an operation. Preserve unrelated changes.
- Complete the authorized stages without asking again for routine steps. If one stage is blocked,
  finish independent work and report what passed, what remains unverified and why.
- Before changing a service boundary, read the affected package README and relevant
  [ADRs](docs/architecture/adr/README.md). Add an ADR for decisions that change persistence,
  task states, provider selection or media delivery.
- For releases, follow [production deployment](docs/production-deployment.md). Verify the deployed
  commit, active Worker configuration and platform rollout separately before claiming a route is live.

## Implementation boundaries

- **Platforms** — Use catalog slugs and explicit host rules in `@tikdd/platform`. Cover spoofed
  hosts in tests. Never accept arbitrary hosts through a generic extractor.
- **Providers** — Each provider's runtime-validated manifest owns platform support and priority.
  Keep routing decisions out of Web/API conditionals. Mock providers must refuse production startup.
- **Fallback** — Keep attempts sequential and bounded. Distinguish terminal errors, retries and
  fallback eligibility. Persist the sanitized attempt ledger.
- **Contracts** — Normalize provider-specific fields through `@tikdd/contracts` before they leave
  `packages/providers`. Update OpenAPI and the matching contract together.
- **Delivery** — Treat submitted URLs and upstream responses as untrusted. Require an explicit
  host allowlist and validate every redirect. Never expose a general-purpose proxy. Public resolve
  results must omit download URLs. Delivery owns delivery credentials and upstream headers.
- **SEO** — Keep task and result pages non-indexable. Include only stable localized content
  pages in sitemaps.

## Verification

- For every adapter change, add sanitized fixtures, error-decision tests and routing contract
  tests. Run focused tests with `pnpm test <test-file>` while iterating.
- Run `pnpm check` before handoff. It covers lint, type checks, tests and production builds.
- For local integration, `pnpm dev` starts the offline Web, API, Worker and Delivery stack,
  checks PostgreSQL and Redis and applies local migrations. Use `pnpm infra:status` for health.
  Once ready, run `pnpm smoke:local` in another terminal to resolve the Instagram fixture.
  `pnpm dev:stop` leaves PostgreSQL and Redis running.
- For live download verification, confirm the selected provider in the attempt ledger, redeem
  the ticket and check the saved file's size and expected media tracks. Keep signed URLs, cookies,
  tokens and raw upstream responses out of logs and evidence.
