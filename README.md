# Sigil

Licensing, protected delivery and monetized key flows for Luau script publishers.

> **Status: Phase 1 (Foundation) complete.** Accounts, workspaces, teams, invitations, 2FA and the dashboard shell work end to end. Licensing (scripts, keys, devices), the public API, the SDK, monetization, Discord and billing are **not built yet**. The dashboard labels each of those sections with the phase that delivers it. See [ROADMAP.md](ROADMAP.md).

## What Sigil does

| Capability | Status |
|---|---|
| **Accounts**: email/password, email verification, password reset, TOTP 2FA with backup codes, session management, optional Discord sign-in, account deletion | Available |
| **Teams**: workspaces, roles (Owner, Admin, Developer, Support, Viewer), email invitations, audit log | Available |
| **Scripts**: Luau sources with versioning, encrypted at rest and served only to validated sessions | Phase 2 |
| **Keys**: CSPRNG keys in custom formats, with expiry, use limits, tiers, device binding, suspension and revocation | Phase 2 |
| **Sessions**: live sessions with heartbeats and instant termination | Phase 3 |
| **REST API + Luau SDK**: scoped API tokens, OpenAPI docs, typed SDK with signed requests | Phase 3 |
| **Key flows**: monetization checkpoints (Linkvertise, Work.ink and more), each labelled with whether completion is actually verified | Phase 4 |
| **Discord bot** | Phase 5 |
| **Plans & billing** (Stripe), admin console | Phase 6 |

## Documentation

| File | Contents |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design, threat model, domain model, licensing protocol, decision log |
| [ROADMAP.md](ROADMAP.md) | Phases and progress checklist |
| [API.md](API.md) | REST API v1 contract (draft, implemented in Phase 3) |
| [SECURITY.md](SECURITY.md) | Security model, implemented controls, deployment requirements |
| [CHANGELOG.md](CHANGELOG.md) | Phase reports and changes |

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Radix primitives · PostgreSQL 17 + Prisma 7 · Valkey 8 (Redis-compatible) · Better Auth · pino · Vitest and Playwright · pnpm workspaces + Turborepo · Node 24 LTS.

## Repository layout

```
apps/web          Next.js app: marketing site, auth pages, dashboard, server actions
packages/config   Validated environment schema (zod); the apps refuse to boot on bad config
packages/db       Prisma schema, migrations and client
packages/core     All business logic: authorization, workspaces, members, invitations,
                  audit log, rate limiting, mail. Apps call core; they never query the DB directly
e2e               Playwright end-to-end tests (run against a production build)
infra             Docker Compose for local Postgres, Valkey and Mailpit
```

## Getting started

### Prerequisites

- **Node 24 LTS**: `nvm install 24 && nvm use` (the repository has an `.nvmrc`).
- **pnpm** through corepack: `corepack enable`.
- **Docker**. On macOS we use [OrbStack](https://orbstack.dev) (choose "Docker" on first launch).

### First run

```sh
cp .env.example .env
# Replace BETTER_AUTH_SECRET with a real secret:
openssl rand -base64 48

pnpm install
pnpm infra:up     # Postgres (5432), Valkey (6379), Mailpit (SMTP 1025, UI 8025)
pnpm db:migrate   # applies migrations and generates the Prisma client
pnpm db:seed      # creates the FREE / PRO / ENTERPRISE plans
pnpm dev          # http://localhost:3000
```

Every email (verification, password reset, invitations) is delivered to **Mailpit** at <http://localhost:8025>. Nothing leaves your machine.

To make your own account a platform super admin, sign up and verify your email first. Then set `SEED_SUPER_ADMIN_EMAIL` in `.env` and run `pnpm db:seed` again.

> The plan prices in the seed are placeholders. Plans and quotas become editable in the admin console (Phase 6).

### Discord sign-in (optional)

1. Create an application at <https://discord.com/developers/applications>.
2. Under **OAuth2**, add the redirect URL `http://localhost:3000/api/auth/callback/discord`.
3. Set `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` in `.env`, then restart `pnpm dev`.

Without both values, the Discord buttons are hidden. Nothing is simulated.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the web app in development mode |
| `pnpm build` | Production build (`apps/web/.next/standalone`) |
| `pnpm typecheck` / `pnpm lint` | TypeScript and ESLint across the monorepo |
| `pnpm test` | Unit and integration tests (Vitest, against the `sigil_test` database) |
| `pnpm test:e2e` | Builds the app, starts it on port 3100 against `sigil_test`, then runs Playwright |
| `pnpm db:migrate` | Creates and applies a migration in development, then regenerates the client |
| `pnpm db:deploy` | Applies pending migrations (CI and production) |
| `pnpm db:studio` | Prisma Studio |
| `pnpm infra:up` / `pnpm infra:down` | Starts or stops local services |

Tests never touch your development data. They refuse to run against any database whose name does not contain `test`. The e2e suite uses Redis database 1 and clears the Mailpit inbox.

The first time you run `pnpm test:e2e`, install the browser with `pnpm --filter @sigil/e2e exec playwright install chromium`.

## Troubleshooting

- **`The column … does not exist` or a Prisma schema mismatch**: run `pnpm db:generate`, then restart `pnpm dev`. Prisma 7 does not regenerate the client automatically after migrating (`pnpm db:migrate` does it for you).
- **Containers won't start**: run `docker compose -f infra/compose.yaml ps`, then `docker compose -f infra/compose.yaml logs postgres`.
- **The `docker` command is missing after installing OrbStack**: quit OrbStack, eject the installer disk image, then launch OrbStack from `/Applications`.
