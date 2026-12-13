# Changelog

All notable changes are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Phase 1 — Foundation (2026-12-13)

**Implemented**
- Monorepo: pnpm workspaces + Turborepo, strict TypeScript, ESLint 10 (type-aware), Prettier. Local services via Docker Compose (Postgres 17, Valkey 8, Mailpit).
- `packages/config`: validated environment with production hardening (https origin, no example secret, rate limiting cannot be disabled).
- `packages/db`: Prisma 7 schema and first migration (users, sessions, accounts, verifications, 2FA, workspaces, memberships, invitations, plans, audit log). Prefixed random IDs.
- `packages/core`: permission matrix and `authorize()`, workspaces, members (last-owner protection), invitations (hashed, email-bound, quota-checked), audit log (IP truncation, metadata redaction), plan limits, Redis rate limiter, mailer, logger, serializable transactions with retry, idempotent seed.
- Authentication (Better Auth): email/password with argon2id and a common-password blocklist, required email verification, password reset, TOTP 2FA with encrypted backup codes, session listing and revocation, optional Discord sign-in and linking, email-confirmed account deletion, IP and per-account rate limits.
- Web app: landing page (honest feature status and security explanation, pricing read from the database), auth pages, onboarding, dashboard shell with the 12 sections (unbuilt sections show their delivery phase), workspace overview from real data, workspace settings (general, members, invitations, deletion), account settings, invitation acceptance. Dark-first theme with a light mode. Per-request CSP nonce and security headers.

**Deviations from the Phase 0 plan** (recorded as decisions D16–D21 in ARCHITECTURE.md)
- Valkey instead of Redis locally. The S3 server (MinIO) is deferred to Phase 2.
- Sessions use Better Auth's storage (signed cookie, token stored as issued) rather than a hashed-token table.
- Account deletion is immediate after email confirmation, with no 7-day grace period.
- Deferred: generic step-up re-authentication and the AES-GCM helper (Phase 2); tabs, command palette and breadcrumbs (Phase 3).

**Tests**
- Vitest: 181 tests (168 in core, 13 in config). Unit: ID encoding, crypto (RFC 4231 HMAC vectors), the full role × permission matrix, plan limits, audit redaction, env validation. Integration against Postgres and Redis: tenant isolation (404 across workspaces), concurrent last-owner demotion, concurrent invitation acceptance, seat quotas, workspace deletion, limiter atomicity.
- Playwright (production build): sign-up and email verification via Mailpit, unverified sign-in refused, workspace creation, invitation sent and accepted by a new user, 2FA enrolment, TOTP sign-in with a wrong code rejected, cross-tenant 404.
- Clean-copy check: fresh `pnpm install`, typecheck, lint and production build of the tracked files only.

**Fixed during the phase**
- Prisma 7 no longer generates the client after `migrate dev`: `pnpm db:migrate` now regenerates it.
- Better Auth stored 2FA backup codes in plaintext by default: they are now encrypted.
- Better Auth linked OAuth accounts implicitly on a matching email: implicit linking is disabled.
- `clientIp()` trusted the first `X-Forwarded-For` entry (client-controlled behind an appending proxy): it now accepts only a single-address header, matching Better Auth.
- Form fields could be stringified as `[object File]`: a typed `formText()` helper is used everywhere.
- Prisma's own error log printed handled errors (retries, slug collisions) unredacted: errors are now logged once, by the app logger.

**Open items**
- Step-up re-authentication for destructive workspace actions (Phase 2, before API tokens).
- Plan prices in the seed are placeholders until the admin console (Phase 6).
- Staff 2FA enforcement arrives with the admin console (Phase 6).

### Phase 0 — Repository audit & architecture (2026-12-13)

**Implemented**
- Audited the repository and toolchain (empty repository; Node 20 is EOL; no container runtime, Postgres or Redis; git and Homebrew outdated).
- Studied the functional reference (JNKIE public docs) and what each monetization provider can verify.
- Designed the architecture: monorepo layout, technology choices, domain model, RBAC, licensing protocol, storage encryption, monetization adapters, API conventions, testing, deployment and backups.

**Product decisions (by owner)**
- Name: **Sigil**. Local infrastructure: **OrbStack + Docker Compose**. Payments: **Stripe** (behind an adapter). Keys: **hash-only, shown once**.

**Files created**
- `ARCHITECTURE.md`, `ROADMAP.md`, `API.md` (draft), `SECURITY.md`, `README.md`, `CHANGELOG.md`

**Tests**
- None (no code in this phase).

**Open items**
- Provider capability matrix needs re-verification against official docs (Phase 4).
- Business risk: compare payment and platform acceptable-use policies against the target market before launch (ARCHITECTURE §2.3).
