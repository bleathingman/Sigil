# Sigil — Architecture

> Status: **Phase 0 (design)**. Nothing below is implemented yet. Each section says what we plan to build and why.
> Sections are kept current as phases land, and the implementation status lives in [ROADMAP.md](ROADMAP.md).

Sigil is a multi-tenant SaaS for Luau script publishers. It handles licensing (keys, device binding, sessions), protected script delivery, monetized key flows, a REST API, a Luau SDK, a Discord bot, subscriptions and platform administration.

---

## 1. Phase 0 audit results

| Item | Finding | Consequence |
|---|---|---|
| Repository | Empty directory, not a git repository | Greenfield. There is no existing code to preserve and no technical debt. |
| Node.js | v20.19.4 via nvm (Node 20 reached end-of-life in April 2026) | Standardize on **Node 24 LTS**, pinned with `.nvmrc` and `engines`. |
| Package managers | npm 10, yarn 1. No pnpm. | Enable **pnpm through corepack** (ships with Node, no global install needed). |
| Containers | No Docker or OrbStack | Install **OrbStack** and run dependencies with Docker Compose (decision D11). |
| Postgres / Redis | Not installed | Run them in Compose. Nothing is installed on the host. |
| git | 2.15 (2017) | Works, but upgrading is recommended (`brew install git` after `brew update`). Initialize the repository at the start of Phase 1. |
| Homebrew | 3.6 (2022) | Not needed if we use OrbStack. Only needed for the optional git upgrade. |
| Platform | macOS on Apple Silicon (arm64) | Every image we use publishes arm64 builds. |

**Functional reference (JNKIE public docs).** JNKIE uses these concepts: portfolios, services, scripts, ordered key tiers, key providers (sources), ad-network integrations, a loader with heartbeats, HWID bans, Discord OAuth gating, Discord panels, shop webhooks, Cloudflare Turnstile and a "keyless" mode. Sigil covers the same jobs with its own model, naming and implementation. Its own docs say its generic ad-link integration "does not prove that the visitor watched an ad". Sigil states that same limitation in its UI for any provider that cannot verify completion (§12).

---

## 2. Scope, platform constraints and honest limits

### 2.1 What Sigil can and cannot guarantee

The Luau client runs on hardware the end user controls, so Sigil treats it as **fully untrusted**. The table below states which guarantees hold under that assumption.

| Claim | True? | Why |
|---|---|---|
| A script's source is never served without a valid, active session | **Yes** | Sources are encrypted at rest and only returned by the server after the validation pipeline passes (§11). |
| A leaked database does not leak usable keys, tokens or device IDs | **Yes** | They are stored as HMAC-SHA256 digests under a server-side pepper (§10.2). |
| A third party cannot replay or forge network traffic between SDK and server | **Yes** | TLS, plus timestamp/nonce replay protection, HMAC-signed session requests and Ed25519-signed responses (§10.6). |
| Revoking a key or terminating a session takes effect on the next heartbeat | **Yes** | Revocation state is checked server-side on every heartbeat (§10.7). |
| HWID binding stops casual key sharing | **Mostly** | It stops pasting a key onto another machine. The device identifier is **reported by the client**, so a determined attacker can spoof it. |
| Once delivered, source cannot be copied by a valid key holder | **No** | Any code that executes on a client can be dumped. Optional obfuscation through a third-party tool (§11.4) and leak attribution make this harder but do not prevent it. The UI never claims more than that. |
| The SDK's checks cannot be patched out | **No** | Code running on the client can be modified. That is why the server gates source delivery instead of trusting client-side checks. |

Any marketing copy or UI text that implies stronger guarantees than this table is a bug.

### 2.2 Runtime environments

- The SDK is written in **plain Luau**. It has an **injectable HTTP transport** and an **injectable device-identifier provider**. Its default transport uses Roblox `HttpService` (server-side, `HttpEnabled`).
- The SDK contains **no executor-specific code** and nothing that interacts with or circumvents Roblox's security systems. That is a requirement of this project.
- The loader pattern (fetch the protected source, then compile it at runtime) needs a host that permits runtime compilation. On Roblox, that means server-side with `ServerScriptService.LoadStringEnabled`. Where that is not allowed, the SDK runs in **license-check-only** mode.

### 2.3 Business risk to resolve before launch

Much of the existing demand for JNKIE-style tooling comes from scripts run through third-party executors, which Roblox's Terms of Use prohibit. Stripe, Discord and hosting providers enforce their own acceptable-use policies. Before taking payments, compare Stripe's restricted-business list against your intended customer base, and publish Terms of Service that make developers responsible for how their scripts are used. This affects the business, not the architecture. It is recorded here so it isn't discovered at payout time.

---

## 3. System overview

```mermaid
flowchart LR
  subgraph Clients
    B[Browser<br/>developer / admin]
    EU[End user browser<br/>key flow pages]
    L[Luau runtime<br/>Sigil SDK]
    DS[Discord]
    DEV[Developer backends<br/>API tokens]
  end

  subgraph Edge
    C[Caddy / load balancer<br/>TLS, HSTS]
  end

  subgraph Apps
    W[apps/web<br/>Next.js<br/>UI + server actions + SSE]
    A[apps/api<br/>Fastify<br/>REST v1, client protocol, webhooks]
    BOT[apps/bot<br/>discord.js]
    WK[apps/worker<br/>BullMQ jobs]
  end

  subgraph Core[packages]
    CORE[core<br/>domain services, RBAC,<br/>licensing engine, quotas, audit]
    INT[integrations<br/>monetization adapters]
    DB[(db<br/>Prisma)]
  end

  PG[(PostgreSQL)]
  R[(Redis<br/>cache, rate limits,<br/>nonces, queues, pub/sub)]
  S3[(S3-compatible storage<br/>encrypted script sources)]
  STRIPE[Stripe]
  ADS[Ad-link providers]
  MAIL[SMTP / email API]

  B --> C --> W
  EU --> C
  L --> C --> A
  DEV --> C
  DS <--> BOT
  BOT -->|internal API, service token| A
  W --> CORE
  A --> CORE
  WK --> CORE
  CORE --> DB --> PG
  CORE --> R
  CORE --> S3
  CORE --> INT --> ADS
  A <-->|webhooks| STRIPE
  WK --> MAIL
  W <-.->|SSE via Redis pub/sub| R
```

**Main rule: all business logic lives in `packages/core`.** The web app, API, worker and bot are thin adapters. They authenticate the caller, build an `ActorContext`, call a core service and serialize the result. Authorization, tenancy checks, quota enforcement and audit logging happen **inside** core services, so no entry point can skip them. This is how the dashboard, REST API and Discord bot share one permission system.

---

## 4. Repository layout

```
sigil/
├─ apps/
│  ├─ web/            Next.js App Router: landing, auth, dashboard, /admin, key-flow pages, docs, SSE endpoint
│  ├─ api/            Fastify: /api/v1 management API, /api/v1/client SDK protocol, webhooks, OpenAPI
│  ├─ worker/         BullMQ processors and schedulers
│  └─ bot/            discord.js bot (slash commands, embeds)
├─ packages/
│  ├─ core/           domain services, RBAC policies, licensing engine, crypto, storage, quotas, audit, errors
│  ├─ db/             Prisma schema, migrations, client factory (seed lives in core: it uses core plan schemas)
│  ├─ integrations/   monetization provider adapters + capability metadata
│  ├─ config/         zod-validated env loading (tsconfig.base.json and eslint.config.mjs live at the root)
│  └─ sdk-luau/       Luau SDK, examples, Lune-based tests
├─ infra/
│  ├─ compose.yaml    local dev: postgres, valkey (redis), mailpit; S3 server added in Phase 2
│  ├─ compose.prod.yaml + Caddyfile
│  └─ backup/         backup + restore scripts
├─ e2e/               Playwright tests
└─ docs/ README.md ARCHITECTURE.md ROADMAP.md CHANGELOG.md SECURITY.md API.md
```

Tooling: **pnpm workspaces + Turborepo** (cached `build`/`test`/`lint`/`typecheck` across packages), TypeScript `strict` everywhere, ESLint + Prettier, and Vitest.

---

## 5. Technology choices

| Concern | Choice | Why |
|---|---|---|
| Web UI | **Next.js (App Router) + React + TypeScript** | Server components read from core directly (no extra HTTP hop). Server actions have built-in Origin checks. One deployable for marketing, dashboard and admin. |
| Styling / components | **Tailwind CSS + shadcn/ui** (Radix primitives) | The components are copied into the repo so we own them, they're accessible by default, and the Sigil look is set by tokens instead of a library theme. |
| Data fetching (client) | TanStack Query (client components only) | Cache that SSE events can update in place. |
| Public API | **Fastify** (separate service) | The SDK hot path scales independently of the UI. Mature plugins for rate limiting, raw-body webhooks and OpenAPI. Low overhead. See D2. |
| Validation | **zod** (shared schemas) | One schema drives runtime validation, TS types and OpenAPI (`fastify-type-provider-zod`). |
| ORM / DB | **PostgreSQL + Prisma** | Typed queries, migration history, parameterized SQL (no injection surface). Raw SQL only for partitioning and analytics rollups. |
| Auth | **Better Auth** (Prisma adapter) | Maintained library covering email/password, verification, reset, DB sessions, Discord OAuth and TOTP 2FA. Less hand-written security code than building our own. See D3. |
| Password hashing | **argon2id** (`@node-rs/argon2`) passed into Better Auth | OWASP's first choice. Parameters: m=19 MiB, t=2, p=1, tuned in Phase 7. |
| Cache / rate limit / queues | **Redis protocol** (Valkey 8 locally, D16) + an atomic Lua fixed-window limiter + **BullMQ** | One dependency for nonce stores, rate limits, hot session state, pub/sub and jobs. The limiter is ~20 lines of Lua shared by Better Auth and core, so no limiter library is needed. |
| Object storage | **S3 API** (local S3-compatible server chosen in Phase 2, D17; Cloudflare R2 or AWS S3 in prod) behind a `Storage` interface | Private bucket. Sources are also encrypted by the app before upload (§11). |
| Real-time | **Server-Sent Events** over Redis pub/sub | The dashboard only needs server-to-browser updates. SSE works through proxies and uses the existing cookie session. See D7. |
| Email | SMTP (nodemailer) by default, Mailpit locally | Works with any provider. Templates are plain TypeScript functions producing escaped HTML and a text part (no template engine). |
| Payments | **Stripe** (Checkout, Customer Portal, webhooks) behind `BillingProvider` | Decision D10. |
| Discord | **discord.js** | Reference library with slash commands and embeds. |
| Logging | **pino** JSON logs, request IDs, secret redaction | Structured logs that ship to any aggregator. |
| Errors | Optional **Sentry** (enabled when a DSN is set) + `ErrorLog` table | The admin "Errors" view works with or without Sentry. |
| Tests | **Vitest** (unit and integration against real Postgres/Redis), **Playwright** (e2e), **Lune** (Luau SDK), **k6** (load) | See §19. |
| Runtime | **Node 24 LTS** | Node 20 is end-of-life. |

Exact package versions are the current stable releases at install time and are pinned in `pnpm-lock.yaml`. We add no dependency without a reason recorded in the PR or commit.

---

## 6. Domain model

All tenant-owned rows carry `workspaceId`. IDs are random, prefixed and non-sequential (`ws_…`, `svc_…`, `scr_…`, `key_…`, `ses_…`), so exposing them in URLs leaks no counts or ordering (D13).

### 6.1 Identity and tenancy

| Entity | Purpose / key fields |
|---|---|
| `User` | Platform account. Fields: email (unique, lowercased by Better Auth), emailVerified, name, image, `platformRole` (`SUPER_ADMIN`/`ADMIN`/`SUPPORT`/`NONE`), status (`ACTIVE`/`SUSPENDED`), twoFactorEnabled |
| `Account` | Better Auth credential/OAuth link (password hash, Discord account id) |
| `Session` | Browser session (Better Auth model): token, userId, ipAddress, userAgent, expiresAt, updatedAt. See D18 |
| `Verification` | Email verification / password reset / email change tokens (hashed, single-use, expiring) |
| `TwoFactor` | Encrypted TOTP secret, encrypted backup codes, verified flag, failed-attempt counter |
| `Workspace` | Tenant: name, slug, ownerId, status, `planId`, `limitOverrides` (JSON, enterprise) |
| `Membership` | userId, workspaceId, `role` (`OWNER`/`ADMIN`/`DEVELOPER`/`SUPPORT`/`VIEWER`) |
| `Invitation` | Hashed token, email, role, expiresAt |
| `ApiToken` | workspaceId, createdById, name, tokenHash, prefix, `scopes[]`, ipAllowlist, expiresAt, lastUsedAt, revokedAt |

### 6.2 Products and licensing

| Entity | Purpose / key fields |
|---|---|
| `Service` | Product being licensed. Fields: name, `publicId` (used by SDK), status, minTierId, settings (key format, default validity, HWID policy, max devices, self-reset cooldown, Discord requirement, keyless mode) |
| `Tier` | Workspace-wide ordered tiers (`rank`). "Standard" and "Premium" are seeded. Access check is `key.tier.rank >= required.rank` |
| `Script` | serviceId, name, description, status (`ACTIVE`/`DISABLED`), minTierId, `currentVersionId`, `publicId` (loader id), distribution settings |
| `ScriptVersion` | version label, changelog, storageKey, `sha256`, size, wrappedDek, iv, authTag, obfuscation status, createdById |
| `LicenseKey` | serviceId, tierId, endUserId?, `keyHash` (unique), `displayPrefix`, `displaySuffix`, status (`ACTIVE`/`SUSPENDED`/`REVOKED`), expiry mode (`NEVER`/`FIXED`/`FROM_FIRST_USE`), expiresAt, durationSec, maxUses, useCount, maxDevices, source (`MANUAL`/`API`/`FLOW`/`DISCORD`/`PURCHASE`), note, firstUsedAt, lastValidatedAt, createdById |
| `DeviceBinding` | keyId, `deviceHash`, boundAt, lastSeenAt, releasedAt, releasedBy, release reason |
| `DeviceBan` | workspaceId, deviceHash, reason, createdById, expiresAt? |
| `EndUser` | Developer's customer/key holder: discordId?, label, note, firstSeenAt (the dashboard's "Users" page) |
| `ClientSession` | keyId, scriptId?, deviceHash, `tokenHash`, status (`ACTIVE`/`ENDED`/`TERMINATED`/`EXPIRED`), startedAt, lastHeartbeatAt, endedAt, terminatedById, ipPrefix, sdkVersion |
| `ExecutionEvent` | Append-only: workspaceId, serviceId, scriptId?, keyId?, outcome (`OK` or error code), deviceHash, ipPrefix, createdAt. Monthly partitions, retention per plan |
| `DailyMetric` | Rollup: workspaceId, date, dimension (service/script/provider), executions, uniqueDevices, failures by code, keysIssued, flowCompletions |

### 6.3 Monetization

| Entity | Purpose / key fields |
|---|---|
| `Integration` | workspaceId, provider (`LINKVERTISE`, `WORKINK`, …), name, `credentialsEnc` (AES-256-GCM), settings, status |
| `KeyFlow` | serviceId, tierId to issue, issued key validity, captcha on/off, Discord requirement, cooldown, status, `publicId` |
| `Checkpoint` | flowId, integrationId, `position`, min dwell seconds |
| `FlowRun` | One end user going through a flow: flowId, ipHash, fingerprintHash, discordId?, currentPosition, status, issued keyId, startedAt, completedAt |
| `CheckpointAttempt` | runId, checkpointId, `returnTokenHash`, createdAt, returnedAt, verification (`PROVIDER_VERIFIED`/`RETURN_TOKEN_ONLY`/`REJECTED`), reject reason, dwellMs |

### 6.4 Business and operations

| Entity | Purpose / key fields |
|---|---|
| `Plan` | code, name, public flag, sort order, `stripePriceIds` (monthly/yearly), `limits` (JSON validated by zod), `features[]` |
| `Subscription` | workspaceId, planId, provider ids, status, currentPeriodEnd, cancelAtPeriodEnd |
| `BillingEvent` | provider event id (unique, for idempotency), type, payload digest, processedAt |
| `UsageCounter` | workspaceId, metric, period (YYYY-MM), value. Flushed from Redis |
| `DiscordGuildLink` | guildId, workspaceId, defaultServiceId (`/setscript`), roleGates (JSON), logChannelId |
| `AuditLog` | workspaceId?, actorType (`USER`/`API_TOKEN`/`DISCORD`/`SYSTEM`/`STAFF`), actorId, action, targetType, targetId, metadata (redacted), ipPrefix, requestId, createdAt. Append-only |
| `ApiRequestLog` | tokenId, method, route template, status, latencyMs, createdAt (retained 30 days) |
| `ErrorLog` | fingerprint, message, stack (redacted), count, firstSeen, lastSeen, app |
| `PlatformSetting` | key, value JSON, updatedById |

---

## 7. Tenancy and authorization

### 7.1 Roles

The roles named in the brief map onto two separate axes:

| Brief role | Sigil implementation |
|---|---|
| Super Admin | `User.platformRole = SUPER_ADMIN`: everything, including managing staff, plans and platform settings |
| Admin | `platformRole = ADMIN`: manage users and workspaces, suspend accounts, plans, provider catalog, audit, errors. Cannot manage super admins |
| Support | `platformRole = SUPPORT`: read-only lookup of users, workspaces and audit. Can act on keys/HWID **only** in the context of a ticket, and every action is audited |
| Developer | Any account with a workspace `Membership` (OWNER/ADMIN/DEVELOPER/SUPPORT/VIEWER inside the workspace) |
| User | `EndUser`: a key holder with no dashboard account. Interacts through key flows, the SDK and the Discord bot |

**No staff role can read script sources.** No admin endpoint decrypts them.

### 7.2 Workspace permission matrix

| Permission | OWNER | ADMIN | DEVELOPER | SUPPORT | VIEWER |
|---|:-:|:-:|:-:|:-:|:-:|
| workspace.delete / transfer, billing.manage | ✓ | | | | |
| members.manage, apiTokens.manage, integrations.manage (credentials), discord.manage | ✓ | ✓ | | | |
| services.write, scripts.write, flows.write, tiers.write | ✓ | ✓ | ✓ | | |
| keys.write (create, revoke, suspend), devices.ban | ✓ | ✓ | ✓ | | |
| keys.resetDevice, sessions.terminate, endUsers.write | ✓ | ✓ | ✓ | ✓ | |
| *.read, analytics.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| audit.read | ✓ | ✓ | | | |

Policies live in `packages/core/src/authz` as one function `can(actor, permission, resource)`. Every core service calls `authorize()` before touching data. A generated test suite runs every service against a role × tenant matrix, including attempts to access **another workspace's** resources.

### 7.3 Isolation layers

1. Core services always scope queries by `actor.workspaceId`. Repository helpers require it as an argument, and a lint rule forbids unscoped `prisma.<tenantModel>.find*` calls outside repositories.
2. Lookups by public ID re-check ownership and return `404` (not `403`) for other tenants' resources, so existence isn't revealed.
3. Defense in depth (Phase 7): PostgreSQL Row-Level Security on tenant tables, keyed on `app.workspace_id`, set per transaction.

### 7.4 API token permissions

When an API token is created, its scopes must be a subset of what its creator's role allows. At request time the effective permission is `token.scopes ∩ creatorCurrentRole`, so demoting or removing a member immediately narrows their tokens.

---

## 8. Authentication

- **Email + password**: argon2id. Password rules: length 10–128 characters, checked against a local top-100k common-password list, with no composition rules (follows NIST SP 800-63B).
- **Email verification** is required before creating a workspace. Tokens are single-use, hashed and expire after 24 h.
- **Password reset**: 30-minute single-use token. All sessions are revoked on reset. Responses are identical whether or not the account exists.
- **Sessions**: random token in the `sigil.session_token` cookie (`HttpOnly; SameSite=Lax; Path=/`, `__Secure-` prefix and `Secure` in production), signed with HMAC under `BETTER_AUTH_SECRET`. The token is stored as issued (D18). 30-day lifetime, extended at most once a day while in use. Users can list and revoke sessions in Settings.
- **CSRF**: cookies are `SameSite=Lax`, server actions check Origin, Better Auth checks Origin on its endpoints, and every non-GET route handler validates `Origin`/`Sec-Fetch-Site`. The REST API accepts **only** bearer tokens (never cookies), so CSRF does not apply there.
- **Discord OAuth** (optional): sign in with Discord or link it to an existing account. Linking requires an active session. Never auto-merge by email unless the Discord email is verified **and** the user confirms.
- **2FA**: TOTP (RFC 6238) plus 10 backup codes, both stored encrypted. **Required for all platform staff** (enforced with the admin console, Phase 6).
- **Re-authentication**: changing the password and enabling, disabling or regenerating 2FA require the current password. Deleting the account requires an emailed link. Unlinking Discord requires a sign-in within the last 15 minutes. A generic step-up check for destructive workspace actions and API-token creation is added in Phase 2.
- **Rate limits**: sign-in is limited to 5 attempts per minute per IP and 10 per 15 minutes per account. Other limits are listed in SECURITY.md. Windows expire on their own, with no permanent lockout, so attackers can't lock users out.
- **Account deletion** (D19): confirmed through an emailed link, then immediate. Deletion is blocked while the user is the only owner of a workspace that has other members (they must transfer ownership or delete it first). Workspaces where they are the only member are deleted with the account. Audit rows are kept, with the actor pseudonymized. From Phase 6, the Stripe subscription is cancelled as part of deletion.

---

## 9. Keys

### 9.1 Generation and format

- Randomness comes from `crypto.randomBytes` (CSPRNG) and is mapped onto the alphabet without modulo bias (rejection sampling).
- Default format: `SGL-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX` (Crockford Base32, 25 random characters, about 125 bits).
- **Custom formats**: a prefix (≤12 characters, `[A-Z0-9_]`), an alphabet (Crockford32, alphanumeric, hex), and group size and count. The server **rejects formats with fewer than 96 bits of entropy**, so short brute-forceable keys can't be created.
- Bulk generation: up to 1,000 keys per request (subject to plan limits). Takes an `Idempotency-Key` header and is delivered once as a CSV download or JSON response.

### 9.2 Storage

```
keyHash       = HMAC-SHA256(KEY_PEPPER, normalize(key))       -- unique index, used for lookup
displayPrefix = first 4 random chars, displaySuffix = last 4   -- for UI / search only
```

`normalize` trims whitespace, removes separators, and uppercases case-insensitive alphabets. A slow hash (argon2) is unnecessary because keys are 96+ bit random values. The pepper means a database-only leak can't be brute-forced offline. **Full keys are shown once** (at creation, to the end user at the end of a flow, and in ephemeral bot replies) (D5). The same scheme covers API tokens (`sgl_live_…`), session tokens and flow return tokens.

### 9.3 Lifecycle

```
          create ──► ACTIVE ◄──── reactivate ──── SUSPENDED
                       │  └──── suspend ────────────►┘
                       ├──── revoke ──► REVOKED (terminal)
     (derived) expired = expiresAt < now          exhausted = useCount >= maxUses
```

- "Permanent", "timed" and "one-time" are **UI presets** over two orthogonal settings: expiry mode and `maxUses`. One-time means `maxUses = 1`.
- `FROM_FIRST_USE` keys get `expiresAt = firstUsedAt + durationSec` on first redemption.
- Expiry is **evaluated at check time**, so it never relies on a cron job. A worker also marks expired keys for reporting and sends optional "expiring soon" notices.
- Every state change writes an `AuditLog` entry and invalidates the key's Redis cache entry. Together these make up the key's **history** view.

---

## 10. Licensing engine

### 10.1 Operations

| Operation | Caller | Effect |
|---|---|---|
| `validate` | Developer backend (`POST /api/v1/keys/validate`, API token) | Read-only status check. Consumes no use and creates no binding |
| `redeem` | Developer backend (`POST /api/v1/keys/redeem`) | Runs the full pipeline for a device. Binds it, counts a use, starts `FROM_FIRST_USE` timers. Creates no runtime session |
| `handshake` | SDK (`POST /api/v1/client/handshake`) | `redeem` plus creating a `ClientSession` and returning session credentials |
| `heartbeat` | SDK | Re-checks key and session state and returns `active` / `terminated` / `revoked` / `expired` |
| `fetchScript` | SDK | Returns the current script version for an active session |
| `end` | SDK | Graceful session end |

### 10.2 Device identification strategy

1. The SDK gets a raw identifier from a **device provider function**. The built-in Roblox provider for licensed experiences uses `game.GameId` together with `game.CreatorId`/`CreatorType`, which binds a license to an experience and its owner. Developers can supply their own provider for other environments.
2. The raw identifier only travels over TLS. The server stores `deviceHash = HMAC-SHA256(DEVICE_PEPPER, workspaceId ‖ raw)`. Including the workspace means the same device can't be linked across tenants, and the raw value is never persisted.
3. Server-side signals stored next to the binding: IP prefix (/24 or /48), ASN and SDK version. They feed **risk scoring and analytics** (for example, one key used from many ASNs within an hour) and are never used as a hard binding, because IPs change legitimately.
4. Binding policy per service: `maxDevices` (default 1). When a device mismatches, the request is rejected with `DEVICE_MISMATCH`.
5. **Resets**: developers can reset at any time (audited, with a reason). End users can self-reset through the Discord bot or key portal, subject to a cooldown configured per service (default every 7 days). Every reset closes the old binding row (`releasedAt`, `releasedBy`) instead of deleting it, so binding history is complete.

### 10.3 Validation pipeline

Checks run in order and stop at the first failure. Each failure returns a **stable error code** (documented in API.md) and records an `ExecutionEvent`.

1. Envelope: schema valid, `|now − ts| ≤ 60 s`, nonce unseen (`SET NX` in Redis, 120 s TTL) → `INVALID_REQUEST`, `CLOCK_SKEW`, `REPLAY_DETECTED`
2. Rate limits: per IP, per device, per key, per service → `RATE_LIMITED`
3. Service exists and is active; workspace is active and within quota → `SERVICE_NOT_FOUND`, `SERVICE_DISABLED`, `WORKSPACE_UNAVAILABLE`
4. Script (if given) exists, belongs to the service and is active → `SCRIPT_NOT_FOUND`, `SCRIPT_DISABLED`
5. Device not banned → `DEVICE_BANNED`
6. Key lookup by hash, belongs to the service → `KEY_INVALID`
7. Status → `KEY_REVOKED`, `KEY_SUSPENDED`
8. Expiry → `KEY_EXPIRED`
9. Tier ≥ max(service.minTier, script.minTier) → `TIER_INSUFFICIENT`
10. Device binding: bind if a slot is free, otherwise compare → `DEVICE_MISMATCH`
11. Use limit: atomic `UPDATE … SET useCount = useCount + 1 WHERE id = $1 AND (maxUses IS NULL OR useCount < maxUses)` → `KEY_EXHAUSTED`
12. Concurrent session limit → `SESSION_LIMIT`

Steps 10–12 run in **one serializable transaction** (with retry on serialization failure). This prevents two simultaneous first-redemptions from binding two devices, or from going over `maxUses`.

### 10.4 Performance on the hot path

- Key and service records are cached in Redis by `keyHash` with a 60 s TTL and **explicit invalidation** on every mutation (pub/sub). Revocation is therefore effective immediately and never waits for the TTL.
- `ExecutionEvent` rows are written **asynchronously** (BullMQ batched inserts), so the hot path writes only the bound/use-count changes.
- Heartbeats update Redis (`sess:{id}` hash). Postgres `lastHeartbeatAt` is written at most once every 5 minutes per session.
- Target: p95 handshake latency under 50 ms server-side, excluding network. A k6 load test in Phase 7 checks it.

### 10.5 Sessions

- After a successful handshake the server creates a `ClientSession` and returns `{ sessionId, token, secret, heartbeatInterval: 60 }`. The token and secret are 256-bit random values, and only their hashes are stored.
- A **reaper** job marks sessions `EXPIRED` after missing 3 heartbeats.
- **Termination** (dashboard, API or bot): the DB status changes to `TERMINATED`, a Redis tombstone is written, and an SSE event is published. The next heartbeat or script fetch is answered with `terminated`, and the SDK calls the developer's `onTerminated` callback. The terminated session's credentials are rejected from then on.
- Revoking or suspending a key terminates all of its active sessions.

### 10.6 Client protocol security

```mermaid
sequenceDiagram
  participant SDK as Sigil SDK (Luau)
  participant API as apps/api
  participant R as Redis
  participant DB as Postgres
  SDK->>API: POST /client/handshake {service, script, key, device, ts, nonce, sdk}
  API->>R: SET NX nonce (120s) + rate limits
  API->>R: cached key/service lookup
  API->>DB: tx: bind device / increment use / create session
  API-->>SDK: {result, session{id, token, secret, interval}} + Ed25519 sig over (nonce ‖ body)
  SDK->>SDK: verify signature with embedded public key
  loop every interval
    SDK->>API: POST /client/heartbeat + X-Sigil-{Session,Ts,Nonce,Signature}
    Note right of SDK: signature = HMAC-SHA256(secret, METHOD\nPATH\nts\nnonce\nsha256(body))
    API->>R: nonce + session state + revocation tombstone
    API-->>SDK: {status} + Ed25519 sig
  end
```

What each control does:

- **Replay protection**: the timestamp window plus one-time nonces stop a captured request from being re-sent.
- **Session request signing**: the session secret is delivered only over TLS, so a third party who sees one request can't forge the next one.
- **Ed25519 response signatures** (the platform signing key lives server-side, the public key ships in the SDK, and the request nonce is included in the signed payload): a DNS/hosts-file redirect or a local proxy can't fake a `valid` response or replay an old one.
- **Limit**: as §2.1 says, none of this stops someone with full control of the client from patching the SDK itself. What does stop them is that the protected source is only served after these checks pass.
- Signing keys carry a `kid` so they can be rotated. The SDK accepts the current key and the next one.

---

## 11. Script storage and distribution

### 11.1 Upload

- Accepted inputs: `.lua`, `.luau` or `.txt` files, or pasted text. Must be valid UTF-8 with no NUL bytes. Size limit comes from the plan (default 2 MB).
- The server never executes or interprets script content. Content is stored opaquely and its SHA-256 is recorded.
- Each upload creates a new immutable `ScriptVersion`. "Publish" moves `currentVersionId`, which also enables rollback.

### 11.2 Envelope encryption at rest

```
DEK  = random 32 bytes (per version)
blob = AES-256-GCM(DEK, source, aad = scriptId ‖ versionId)
wrappedDek = AES-256-GCM(KEK[kid], DEK)          -- KEK from env (SCRIPT_KEK_<kid>) or a cloud KMS
object key = scripts/{workspaceId}/{scriptId}/{versionId}.bin    (private bucket, SSE also on)
```

The database stores `wrappedDek`, `iv`, `authTag` and `kid`. A storage-only leak or a database-only leak doesn't reveal any source. Rotating the KEK means re-wrapping DEKs, not re-encrypting blobs.

### 11.3 Distribution

- **Loader**: Sigil generates a small public loader for each script. It contains the service and script public IDs and an SDK bootstrap. Developers distribute only this loader.
- `GET /api/v1/client/script` requires an active, signed session. The server decrypts in memory, streams the source with `Cache-Control: no-store`, and records an execution.
- **Leak attribution (optional, per script)**: an identifier derived from the session is embedded in the delivered copy, so a leaked copy can be traced to a key. The UI labels this "deters casual leaks; removable by a determined attacker".

### 11.4 Obfuscation (optional external integration)

Supported only through a provider's **documented API**, such as Luraph's, using the developer's own API key. It runs as an async worker job per version. Sigil builds no obfuscator of its own and never claims protection beyond what the external tool provides.

---

## 12. Monetization engine

### 12.1 Provider adapter interface

```ts
interface MonetizationProvider {
  id: ProviderId;
  displayName: string;
  capabilities: {
    linkCreation: 'api' | 'template';                     // create per-run links via API, or fill a URL template
    completionProof: 'provider_api' | 'signed_callback' | 'none';
  };
  credentialsSchema: z.ZodType;                           // validated before encryption
  createLink(ctx: ProviderCtx, input: { returnUrl: string }): Promise<{ url: string }>;
  verifyReturn(ctx: ProviderCtx, input: { query: URLSearchParams; attempt: AttemptInfo }):
    Promise<{ outcome: 'PROVIDER_VERIFIED' | 'RETURN_TOKEN_ONLY' | 'REJECTED'; reason?: string }>;
}
```

### 12.2 Capability matrix (initial; each row is re-verified against official docs in Phase 4)

| Provider | Completion proof | Basis | Status |
|---|---|---|---|
| Linkvertise | Anti-bypass `hash` query parameter, verified server-to-server with the publisher token. Single-use, ~10 s lifetime | Publisher anti-bypass docs | Implement |
| Work.ink | Key System token, verified via `GET /_api/v2/token/isValid/{token}?deleteToken=1` | Work.ink developer docs and blog | Implement |
| Lockr | Hash verification (described in third-party docs) | Need Lockr's official docs | Implement if confirmed, otherwise stub |
| LootLabs | Unknown | Need official API docs | Research |
| Cuty.io, ShrtFly, ShrinkEarn | **None**. These are link shorteners with link-creation APIs only | Provider API docs | Implement as `RETURN_TOKEN_ONLY` |
| LinkUnlocker | Unknown | No public docs found yet | Adapter stub, marked "unsupported" |
| Custom | None. The developer configures an HTTP endpoint that returns a link | User-supplied | Implement as `RETURN_TOKEN_ONLY` |

The UI shows a **"Provider-verified"** badge only when `completionProof !== 'none'` and the provider's API confirmed the visit. All other checkpoints are labelled **"Return-link only (completion not verified by provider)"**. Sigil never marks a visit verified when the provider didn't confirm it.

### 12.3 Flow

1. End user opens `/f/{flowPublicId}` → optional Cloudflare Turnstile (server-verified) → optional Discord OAuth (and guild membership check) → a `FlowRun` is created.
2. For each checkpoint in `position` order, the server creates a `CheckpointAttempt` with a one-time `returnToken` (hashed, 20-minute TTL, tied to run + checkpoint), builds `returnUrl`, and calls `provider.createLink`.
3. The visitor completes the provider step and returns to `/f/r/{returnToken}?…`. The server consumes the token atomically, enforces the minimum dwell time and run ordering, calls `verifyReturn`, and advances the run.
4. After the last checkpoint, a key is issued (tier and validity come from the flow). Revisiting during the key's validity shows the **same** key instead of minting a new one, which prevents farming.

### 12.4 Fraud prevention

Single-use return tokens. Server-enforced step order. Minimum dwell time per checkpoint. Turnstile. Per-IP and per-fingerprint rate limits on run creation and key issuance. A cooldown between issued keys. Optional Discord identity requirement. Provider-side verification where it exists. Anomaly signals (dwell-time distribution, returns per IP) appear in per-provider analytics. Provider credentials are encrypted at rest and never returned to the browser after they're saved (shown masked).

---

## 13. REST API design

The full contract is in [API.md](API.md). Once implemented, the OpenAPI document generated from code is the source of truth.

- Base URL `https://api.<domain>/api/v1`. Breaking changes require `/api/v2`. Additive changes don't.
- **Auth**: `Authorization: Bearer sgl_live_<random>` (workspace-scoped, scoped permissions, optional IP allowlist and expiry). Client protocol routes use the envelope described in §10.6.
- **Envelope**: `{"ok":true,"data":…,"meta":{…}}` or `{"ok":false,"error":{"code":"KEY_EXPIRED","message":"…","requestId":"req_…","details":…}}`.
- Cursor pagination (`?limit=&cursor=`), filtering via documented query parameters, `Idempotency-Key` on creating POSTs, `RateLimit-Limit/Remaining/Reset` headers, and `X-Request-Id` on every response.
- Per-token and per-workspace rate limits come from the plan. Every request is logged to `ApiRequestLog` (route template, status, latency; no bodies).
- OpenAPI 3.1 is served at `/api/v1/openapi.json` and rendered in the web docs.

---

## 14. Luau SDK

```lua
local Sigil = require(path.to.Sigil)
local client = Sigil.new({
  service = "svc_pub_…",
  script  = "scr_pub_…",                 -- optional
  -- transport = function(req) … end,    -- optional; defaults to HttpService
  -- deviceId  = function() … end,       -- optional; defaults to experience binding
  onTerminated = function(reason) … end,
})
local ok, result = client:handshake(key)  -- returns (false, { code = "KEY_EXPIRED", message = … }) on failure
```

- Typed Luau (`--!strict`), with no global state and no executor-specific APIs.
- Pure-Luau SHA-256/HMAC and Ed25519 verification. Either vendored from a permissively licensed library (license file kept) or written in-house. Both are tested against RFC 4231 and RFC 8032 test vectors.
- Every network call is `pcall`-guarded, with retries and backoff on transport errors and none on licensing errors. Error codes match the API exactly.
- Ships with `examples/` (license check only, loader, heartbeat with `onTerminated`) and Lune tests against a local API.

---

## 15. Discord bot

- **Guild linking**: from the dashboard, an OWNER/ADMIN installs the bot through OAuth with `guild_id`. This creates `DiscordGuildLink`.
- **Actor resolution**: Discord user → linked Sigil `User` (Discord OAuth link) → `Membership` in the guild's workspace. Commands run as that user through the **same core RBAC**.
- Optional Discord-role gates add restrictions per command but **never grant** permissions beyond the user's Sigil role.
- **Transport**: the bot calls `apps/api` internal routes (`/internal/discord/*`). These are authenticated with a service token plus the gateway-provided Discord user and guild ID, and are reachable only on the private network.
- Commands: `/setscript`, `/createscript`, `/generatekey`, `/reset-hwid`, `/revokekey`, `/checkkey`, `/users`, `/stats`, `/sessions`, `/terminate`. Replies that contain secrets (keys) are **ephemeral**. Every mutating command is audited and mirrored to the configured log channel as an embed.

---

## 16. Plans, quotas and billing

- `Plan.limits` (validated by zod) contains: `maxServices`, `maxScripts`, `maxIntegrations`, `maxFlows`, `maxMembers`, `maxActiveKeys`, `maxScriptBytes`, `apiRequestsPerMonth`, `apiRatePerMinute`, `clientRatePerMinute`, `analyticsRetentionDays`, `advancedAnalytics`, `discordBot`, `obfuscationIntegration`.
- **Effective limits** = `deepMerge(plan.limits, workspace.limitOverrides)`. Overrides are for enterprise customers.
- FREE, PRO and ENTERPRISE are **seed data**, editable in the admin panel. No price or quota appears in application code.
- `quota.assert(workspace, metric)` is called inside the core create services. API usage is counted in Redis and flushed to `UsageCounter` every minute.
- **Over-quota behavior**: management writes are blocked. Client validations continue for a 72-hour grace period while the owner is notified, so end users aren't locked out the moment a counter rolls over.
- **Stripe**: Checkout (subscription mode), Customer Portal and webhooks (`checkout.session.completed`, `customer.subscription.*`, `invoice.payment_failed`). Signatures are verified on the raw body, and handling is idempotent via the `BillingEvent` unique id. Behind the `BillingProvider` interface (D10).

---

## 17. Real-time updates

Core publishes events (`session.started|ended|terminated`, `key.redeemed|updated`, `flow.completed`, `execution`) to Redis channel `ws:{workspaceId}`. The web route `/api/realtime` (SSE) authenticates the cookie session, checks membership, subscribes, and forwards events filtered by the member's read permissions. The client patches the TanStack Query cache. Heartbeats run every 25 s, and the client reconnects with `Last-Event-ID`.

## 18. Background jobs (apps/worker)

| Job | Schedule |
|---|---|
| Email delivery (verification, reset, invites, quota notices) | queue |
| Execution event batch insert | queue (batched) |
| Session reaper | every 30 s |
| Key expiry marking + expiring-soon notices | every 5 min |
| Usage counter flush | every 1 min |
| Metric rollups (hourly → daily) | hourly |
| Retention purge (events, request logs, IP data) | daily |
| Stripe event processing | queue |
| Discord audit log mirroring | queue |
| Obfuscation jobs | queue |

All jobs are idempotent and retry with exponential backoff. Jobs that exhaust their retries go to a failed set that the admin panel can inspect.

---

## 19. Testing strategy

| Layer | What | Tool |
|---|---|---|
| Unit | Key generation/entropy/normalization, crypto (HMAC, envelope encryption, Ed25519), pipeline decisions, RBAC matrix, quota merging, provider adapters (recorded HTTP fixtures) | Vitest |
| Integration | Core services + API routes against real Postgres/Redis (Compose `test` profile). Each test file gets its own schema. Concurrency tests for first-bind and `maxUses` races | Vitest + Fastify `inject` |
| Authorization | Generated matrix: every service and route × every role × own/other tenant | Vitest |
| E2E | Sign up → verify email (Mailpit API) → create service/script → upload → generate key → SDK handshake → terminate session in UI → heartbeat returns terminated | Playwright |
| SDK | Protocol, signing, error mapping, crypto vectors | Lune |
| Load | Handshake + heartbeat throughput and latency | k6 (Phase 7) |

CI (GitHub Actions) runs typecheck, lint, unit, integration and e2e on every push, with Postgres and Redis service containers.

---

## 20. Security controls

| Risk (OWASP Top 10, 2021 categories) | Control |
|---|---|
| A01 Broken access control | Core-level `authorize()`, tenant-scoped repositories, 404 for other tenants' resources, authz matrix tests, RLS (Phase 7) |
| A02 Cryptographic failures | TLS only (HSTS preload), argon2id, HMAC-peppered tokens, AES-256-GCM envelope encryption, Ed25519 signatures, versioned keys (`kid`) for rotation |
| A03 Injection | Prisma parameterized queries, zod validation on every input, no `dangerouslySetInnerHTML` with user data, nonce-based script CSP (`style-src` allows inline styles for Radix positioning) |
| A04 Insecure design | Explicit threat model (§2.1), server-gated delivery, single-use tokens, server-side step ordering |
| A05 Misconfiguration | Env validated at boot (fail closed), security headers (CSP, HSTS, `frame-ancestors 'none'`, `nosniff`, Referrer-Policy, Permissions-Policy), no stack traces in responses |
| A06 Vulnerable components | Lockfile, `pnpm audit` + Dependabot/Renovate in CI, minimal dependencies |
| A07 Identification & authentication failures | Better Auth, rate limits, 2FA (required for staff), step-up auth, session revocation |
| A08 Software/data integrity | Stripe/provider webhook signature verification, idempotency keys, immutable script versions with SHA-256 |
| A09 Logging & monitoring failures | Append-only audit log, pino with redaction, ErrorLog/Sentry, auth anomaly alerts |
| A10 SSRF | The Custom provider and webhook targets are HTTPS only, DNS is resolved and private/link-local/metadata IP ranges are rejected, 10 s timeout, 128 KiB response cap |

Secrets: `KEY_PEPPER`, `DEVICE_PEPPER`, `APP_ENCRYPTION_KEY_<kid>`, `SCRIPT_KEK_<kid>` and `SIGNING_KEY_<kid>` (Ed25519) come from the environment (a secret manager in production) and are never logged. Provider credentials and TOTP secrets are encrypted with `APP_ENCRYPTION_KEY`.

---

## 21. Deployment, operations and backups

- **Images**: multi-stage Dockerfiles per app (Next.js `standalone` output), running as a non-root user with a read-only filesystem where possible.
- **Default topology**: a VPS or container host running Compose with Caddy (automatic TLS), `web`/`api` (stateless, horizontally scalable), `worker` and `bot` (single instance, or leader-elected). We recommend **managed Postgres with point-in-time recovery** and managed Redis. The topology is finalized in Phase 7.
- **Migrations**: `prisma migrate deploy` runs as a release step before new app containers start. Migrations must be backward compatible (expand/contract).
- **Health**: `/healthz` (liveness) and `/readyz` (DB + Redis) on each app, plus graceful shutdown that drains SSE and in-flight jobs.
- **Backups**: managed PITR (or WAL-G to S3 if self-hosted) plus a nightly encrypted `pg_dump` to a separate bucket. Object storage has versioning and a lifecycle policy. Targets: **RPO ≤ 15 min, RTO ≤ 1 h**. A documented restore drill (`infra/backup/restore.sh`) is tested in Phase 7. KEKs and peppers are backed up **separately** from the data, because without them backups can't be decrypted.

---

## 22. Decision log

| ID | Decision | Alternatives considered | Rationale |
|---|---|---|---|
| D1 | pnpm workspaces + Turborepo monorepo | Single Next.js app; Nx | Core is shared by web, API, worker and bot. Turborepo is simpler than Nx and adds caching |
| D2 | Separate Fastify API next to Next.js | All APIs as Next.js route handlers; NestJS | The SDK hot path scales and deploys on its own, with mature rate-limit and OpenAPI plugins. NestJS's DI framework adds weight that a shared core package already makes unnecessary |
| D3 | Better Auth for user auth | Auth.js; fully custom | Covers verification, reset, OAuth, TOTP and DB sessions with less custom security code. Auth.js is weaker for credentials and 2FA |
| D4 | PostgreSQL + Prisma | Drizzle | The brief prefers Prisma. Its migration workflow is mature, and raw SQL is used where needed |
| D5 | HMAC-peppered key hashes, keys shown once | Encrypted reveal | **Chosen by the product owner.** A database leak exposes no keys. Trade-off: developers can't re-display a key after creation |
| D6 | Ed25519 response signatures + HMAC session signing | Shared-secret HMAC only | A shared secret in client code is extractable, so it could be used to forge responses. A public key can't be |
| D7 | SSE for real-time | WebSockets (Socket.IO) | Updates only flow server-to-client. Works with cookie auth and through proxies, with fewer moving parts |
| D8 | BullMQ on Redis | pg-boss | Redis is already required. BullMQ has mature scheduling and rate-limited queues |
| D9 | Envelope encryption for script sources | Bucket SSE only | Protects against storage-credential leaks and allows key rotation |
| D10 | Stripe behind `BillingProvider` | Paddle, Lemon Squeezy | **Chosen by the product owner.** Best API. EU VAT handled through Stripe Tax |
| D11 | OrbStack + Docker Compose locally | Docker Desktop; Homebrew services | **Chosen by the product owner.** Light on Apple Silicon and the same containers as production |
| D12 | Node 24 LTS | Node 20 (installed) | Node 20 is end-of-life |
| D13 | Prefixed random public IDs | Autoincrement, UUIDv4 | No enumeration or count leaks. Easy to read in logs and support |
| D14 | Multi-member workspaces from day one | Single-owner accounts | Adding tenancy later is expensive. Teams and enterprise permissions need it |
| D15 | Plain-Luau SDK with injectable transport and device provider | Executor-specific SDK | Stays within the project's platform-security constraint and stays portable |
| D16 | Valkey 8 as the local Redis | Redis 8 | Redis 8 is AGPL/SSPL-licensed; Valkey is the BSD-licensed Linux Foundation fork with the same protocol. Production may use any Redis-protocol service |
| D17 | Defer the local S3 server to Phase 2 | MinIO | MinIO's community images are no longer distributed. Nothing stores objects before Phase 2 |
| D18 | Keep Better Auth's session storage (token stored as issued, signed cookie) | Custom hashed-token session table | Replacing Better Auth's session layer means maintaining security-critical code ourselves. The signed cookie means a DB-only leak can't forge sessions. Hashing at rest is revisited in Phase 7 |
| D19 | Immediate, email-confirmed account deletion | 7-day grace period with a worker | No worker exists until Phase 3, and a half-deleted account state adds risk. The emailed link already stops accidental or session-hijack deletion |
| D20 | All business logic in `packages/core`; the web app only calls it | Logic in server actions | The API, worker and bot reuse the same authorization and validation. Core services accept `unknown` input and validate it themselves |
| D21 | Run e2e tests against the production `standalone` build | `next dev` | Tests what ships (headers, CSP, secure-cookie rules) and verifies the build in the same run |
