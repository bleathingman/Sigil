# Sigil — Roadmap & Progress Checklist

Legend: `[x]` done and verified · `[~]` in progress · `[ ]` not started · `[-]` moved to a later phase.
A phase is **complete** only when its exit criteria pass. Phase-end reports are recorded in [CHANGELOG.md](CHANGELOG.md).

| Phase | Name | Status |
|---|---|---|
| 0 | Repository audit and architecture | **Complete** |
| 1 | Foundation | **Complete** |
| 2 | Core licensing | Next |
| 3 | Developer experience | Not started |
| 4 | Monetization | Not started |
| 5 | Discord | Not started |
| 6 | Business features | Not started |
| 7 | Production readiness | Not started |

---

## Phase 0 — Repository audit ✅

- [x] Inspect the repository (empty, not under git)
- [x] Inventory the toolchain (Node 20 EOL, no Docker/Postgres/Redis, old git and Homebrew)
- [x] Study the functional reference (JNKIE public docs) and verification options for each provider
- [x] Decide key product questions: Sigil name, OrbStack, Stripe, hash-only keys
- [x] ARCHITECTURE.md (threat model, domain model, RBAC, licensing protocol, decision log)
- [x] ROADMAP.md, README.md, SECURITY.md, API.md (draft contract), CHANGELOG.md

## Phase 1 — Foundation ✅

Items marked `[-]` were deliberately moved to a later phase; the reason is given inline.

**Environment**
- [x] Node 24 LTS (nvm) and `.nvmrc`; pnpm 10 via corepack
- [x] OrbStack; `infra/compose.yaml` with Postgres 17, Valkey 8 (Redis-compatible) and Mailpit, with healthchecks, bound to 127.0.0.1
- [-] MinIO → **Phase 2**: its community images are no longer distributed; the local S3-compatible server is chosen when storage is built
- [x] `git init`, `.gitignore`, `.editorconfig`, `.prettierrc.json`

**Monorepo**
- [x] pnpm workspaces + Turborepo; strict shared tsconfig; ESLint 10 flat config with type-aware rules; Prettier
- [x] `packages/config`: zod env schema, `.env.example`, fail-fast validation with production hardening rules (tested)
- [x] `packages/db`: Prisma 7 schema (identity, tenancy, plans, audit), first migration
- [x] Seed: plans (FREE / PRO / ENTERPRISE) and super-admin promotion from env. Tiers move to Phase 2 with services
- [x] `packages/core`: `UserContext`/`WorkspaceContext`, `authorize()`, permission matrix, typed errors, audit writer, prefixed ID generator, crypto primitives (CSPRNG tokens, SHA-256, HMAC, constant-time compare), serializable-transaction helper, Redis rate limiter, mailer, logger
- [-] AES-256-GCM helper → **Phase 2**, with its first consumer (script envelope encryption). TOTP secrets are already encrypted by Better Auth

**Auth & tenancy**
- [x] Better Auth: email/password (argon2id), required email verification, password reset, DB sessions, signed cookie (`__Secure-` prefix in production; see ARCHITECTURE D18)
- [x] Discord OAuth sign-in and linking (enabled only when credentials are set; hidden otherwise)
- [x] TOTP 2FA with 10 encrypted backup codes; password re-entry for 2FA changes
- [-] Generic step-up re-authentication for workspace actions → **Phase 2**, required before API tokens
- [x] Workspace creation after verification, memberships, invitations (email-bound, hashed tokens), role changes, last-owner protection
- [x] Account settings: profile, password change, sessions list/revoke, Discord link/unlink, 2FA, delete account (email-confirmed, immediate; see D19)
- [x] Rate limiting on auth endpoints (Redis, atomic) plus a per-account sign-in throttle
- [x] Security headers and per-request CSP nonce in `proxy.ts`

**UI foundation**
- [x] Design tokens (dark-first, light supported), IBM Plex typography, radius ≤ 6px, short motion
- [x] Components owned in-repo on Radix primitives: button, input, select, field, card, badge, alert, table, dialog, sheet, dropdown, toast, skeleton, empty state, avatar, separator
- [-] Tabs, command palette and breadcrumbs → **Phase 3**: no Phase 1 screen needs them yet
- [x] Landing page (product, honest status per feature, honest security explanation, pricing read from DB plans)
- [x] Auth pages: sign in, sign up, verify, forgot/reset, 2FA challenge; invitation acceptance page
- [x] Dashboard shell: sidebar with the 12 sections, workspace switcher, user menu, mobile navigation
- [x] Overview wired to real queries (members, pending invitations, recent audit activity, plan)
- [x] Each not-yet-built section shows which phase delivers it, never fake data

**Exit criteria**
- [x] `pnpm dev` starts from a clean copy with the documented steps (verified: fresh install, typecheck, lint and build of the tracked files only)
- [x] Sign up → verify (Mailpit) → create workspace → invite → 2FA enrol → sign out/in with TOTP works end to end (Playwright, production build)
- [x] Unit tests (crypto vectors, full authz matrix, env validation) and integration tests (tenancy, concurrency, quotas, rate limiter) pass; Playwright suite passes
- [x] typecheck and lint clean

## Phase 2 — Core licensing

- [ ] Prisma models: Service, Tier, Script, ScriptVersion, LicenseKey, DeviceBinding, DeviceBan, EndUser, ClientSession, ExecutionEvent, DailyMetric
- [ ] Choose the local S3-compatible server (MinIO's community images are discontinued) and add it to Compose
- [ ] Storage interface (S3) + AES-256-GCM helper + envelope encryption for script versions
- [ ] Step-up re-authentication for destructive workspace actions and API-token creation
- [ ] Services CRUD + settings (key format, validity, HWID policy, max devices)
- [ ] Scripts: create, upload/paste, versions, publish/rollback, enable/disable, delete, metadata edit
- [ ] Tiers: workspace-wide ordering, Standard/Premium seeded
- [ ] Key generator: CSPRNG, unbiased alphabet mapping, custom formats with ≥96-bit entropy check
- [ ] Keys: single/bulk create (idempotent), list/search/filter (prefix, status, service, tier, end user), detail with history
- [ ] Key actions: revoke, suspend, reactivate, reset device(s), extend expiry, edit note/end user
- [ ] Licensing engine pipeline (§10.3) with stable error codes
- [ ] Concurrency-safe binding and use counting (serializable transaction + retries)
- [ ] Key/service Redis cache with invalidation
- [ ] Device bans; End users page
- [ ] API tokens: create (shown once), scopes, expiry, IP allowlist, revoke; `apps/api` bearer auth
- [ ] Audit logging on every mutation

**Exit criteria**
- [ ] Tests: generation entropy and format, normalization, every pipeline branch, first-bind race, maxUses race, expiry modes, reset logging, cross-tenant access denied
- [ ] Dashboard Scripts/Services/Keys/Users pages fully functional

## Phase 3 — Developer experience

- [ ] `apps/api` complete: all endpoints in API.md, envelope, cursor pagination, idempotency, rate-limit headers, request logging
- [ ] OpenAPI 3.1 generated from zod; docs page in web app
- [ ] Client protocol: handshake, heartbeat, script fetch, end; nonce + timestamp replay protection; HMAC session signing; Ed25519 response signing with `kid` rotation
- [ ] Session lifecycle: reaper, termination, key-revocation cascade
- [ ] Script distribution: generated loader, `no-store` delivery, optional leak-attribution marker
- [ ] SSE real-time (sessions, executions, key events) in dashboard
- [ ] Sessions page (active and history, terminate)
- [ ] Luau SDK: strict types, transports, device providers, crypto (tested against RFC vectors), retries, examples, docs
- [ ] Lune test suite against local API
- [ ] API.md finalized from implementation
- [ ] Dashboard UI: tabs, command palette (⌘K), breadcrumbs

## Phase 4 — Monetization

- [ ] Re-verify every provider against official docs; update capability matrix
- [ ] Provider adapter interface + registry; encrypted credentials; masked display
- [ ] Adapters: Linkvertise, Work.ink, Lockr (if confirmed), Cuty, ShrtFly, ShrinkEarn, Custom; LootLabs/LinkUnlocker per research outcome
- [ ] Key flows: CRUD, checkpoint ordering (drag & drop), tier and validity of issued keys
- [ ] Public flow pages (mobile first): Turnstile, Discord gate, checkpoint progression, key reveal and copy
- [ ] Return tokens, dwell time, ordering, rate limits, cooldowns, same-key-on-revisit
- [ ] SSRF guard for Custom provider
- [ ] Per-provider analytics (starts, completions, verification outcomes, dwell distribution)
- [ ] Tests with recorded provider responses; e2e through a fake provider **in test only**

## Phase 5 — Discord

- [ ] `apps/bot` with discord.js; command registration script
- [ ] Guild linking flow from dashboard; account linking via Discord OAuth
- [ ] Internal API routes with service-token auth; actor resolution → core RBAC
- [ ] All 10 commands with embeds; ephemeral replies for secrets; role gates
- [ ] Audit mirroring to log channel
- [ ] Tests for actor resolution and permission denial paths

## Phase 6 — Business features

- [ ] Plans admin (limits schema editor), workspace overrides
- [ ] Quota enforcement across core create services; usage counters; grace behavior
- [ ] Stripe Checkout, Customer Portal, webhook processing (idempotent), Billing page
- [ ] Advanced analytics (time series, retention-aware, per service/script/provider)
- [ ] Admin console: users, workspaces, suspend/delete, platform stats, API usage, plans, provider catalog, audit, errors, failed jobs, platform settings
- [ ] Staff 2FA enforcement; support actions audited

## Phase 7 — Production readiness

- [ ] Security review (authz matrix complete, headers, CSP, SSRF, dependency audit); RLS enabled
- [ ] k6 load test on handshake/heartbeat; tune indexes, caching, pool sizes
- [ ] ExecutionEvent partitioning + retention jobs
- [ ] Error handling review; Sentry wiring; ErrorLog admin view
- [ ] Dockerfiles, `compose.prod.yaml`, Caddyfile, CI pipeline, release/migration procedure
- [ ] Backups + tested restore drill; secret rotation runbook
- [ ] Legal pages (Terms, Privacy, DPA), data retention documented
- [ ] Documentation complete: README install/deploy guide, API.md, SECURITY.md, SDK docs

---

## Backlog (post-v1 candidates)

- Keyless mode for services (Standard tier, still rate-limited and ban-checked)
- Shop webhooks (incoming purchase → key delivery, HMAC-verified)
- Outgoing developer webhooks (key redeemed, session terminated…)
- Custom roles (enterprise)
- KMS-backed KEKs (AWS KMS / GCP KMS)
- End-user key portal (self-service HWID reset outside Discord)
