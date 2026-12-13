# Security

## Reporting a vulnerability

Report suspected vulnerabilities privately to the maintainers. **Do not open a public issue.** Include reproduction steps and the affected component. The security contact address will be published here before the first public deployment.

## Security model summary

The full design is in [ARCHITECTURE.md](ARCHITECTURE.md): §2.1 covers the threat model and §20 the controls matrix. In short:

- **The client is untrusted.** Sigil never relies on client-side checks for security. Protected script sources will be served only after server-side validation of the key, device, tier and session.
- **Tenancy**: every core service enforces workspace scoping and role permissions server-side. Another workspace's resources return `404`, exactly like resources that do not exist.
- **Transport**: HTTPS only in production. The SDK protocol (Phase 3) adds timestamp and nonce replay protection, HMAC-signed session requests and Ed25519-signed responses.
- **Staff access**: platform staff can't read script sources. Staff actions are audited, and staff accounts will require 2FA (enforced with the admin console, Phase 6).

## What Sigil does *not* claim

- Device binding uses a client-reported identifier. It deters casual key sharing but can be spoofed by a determined attacker.
- Code delivered to a client can be extracted by a valid key holder. Optional obfuscation (through a third-party provider's API) and leak attribution make this harder but do not prevent it.
- Monetization checkpoints are marked "provider-verified" only when the provider offers a server-side verification API. All other checkpoints are labelled "return-link only".

## Implemented controls (Phase 1)

| Area | Control |
|---|---|
| Passwords | argon2id (m=19 MiB, t=2, p=1). 10–128 characters, no composition rules. Rejected if found in a 9,183-entry common-password list (SecLists NCSC top 100k, entries of 10+ characters), on sign-up, reset and change. |
| Account enumeration | Sign-up and password-reset responses are identical whether or not the email is registered. |
| Email verification | Required before signing in. Single-use token, 24 h, stored as a SHA-256 hash. |
| Password reset | Single-use token, 30 min, stored as a hash. Resetting revokes every session. |
| Sessions | Random token in an `HttpOnly`, `SameSite=Lax` cookie, signed (HMAC) with `BETTER_AUTH_SECRET`, `__Secure-` prefixed in production. 30-day lifetime, extended at most once a day. Users can list and revoke their sessions. Suspended accounts cannot create sessions. |
| 2FA | TOTP (RFC 6238). The secret and the 10 backup codes are stored **encrypted** (keyed from `BETTER_AUTH_SECRET`). Enabling, disabling and regenerating codes require the password. |
| Re-authentication | Changing the password and managing 2FA require the current password. Deleting the account requires a link sent by email. Unlinking Discord requires a sign-in within the last 15 minutes. |
| OAuth linking | Discord can be linked only from a signed-in session. Accounts are never merged automatically on a matching email. |
| Rate limiting | Atomic fixed-window counters in Redis (Lua script). Per IP: sign-in 5/min, sign-up 10/h, reset and verification emails 5/h, 2FA verification 5/min, account deletion 5/h, other auth routes 100/min. Per account: 10 sign-in attempts per 15 min. App level: 10 workspaces per user per day, 50 invitations per workspace per day. Always on in production. |
| Authorization | One permission matrix (`packages/core/src/authz.ts`), checked in every core service. The full role × permission matrix is unit-tested. Last-owner protection and invitation acceptance run in `SERIALIZABLE` transactions and are tested under concurrency. |
| Invitations | 256-bit token, stored as a SHA-256 hash, 7-day expiry, single use, bound to the invited email address. |
| Audit log | Every workspace and member mutation is recorded in the same transaction. IPs are truncated (/24 for IPv4, /48 for IPv6). Secret-looking metadata keys are redacted. Deleted users are pseudonymized. |
| Input validation | zod on every server action and core service. Prisma parameterized queries only. |
| Headers | Per-request nonce CSP (`script-src 'nonce-…' 'strict-dynamic'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`), HSTS (2 years, preload), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`. |
| Configuration | The environment is validated at boot. In production the app refuses to start with plain-HTTP origins, the example secret, or rate limiting disabled. |
| Logging | pino JSON logs with redaction of credentials, tokens and cookies. Unexpected errors return a generic message plus a request ID. |

### Known trade-offs

- **`style-src 'unsafe-inline'`**: Radix UI and Sonner set inline `style` attributes for positioning, which nonces cannot cover. Scripts remain nonce-only, so this does not allow script injection.
- **Session tokens are stored as issued** in the `sessions` table (Better Auth design). Because cookies are signed with `BETTER_AUTH_SECRET`, a database-only leak is not enough to forge a cookie. A leak of both the database and the secret is. Hashing tokens at rest is tracked for Phase 7.
- **Destructive workspace actions** (deleting a workspace, removing members) require typing the workspace URL but no recent re-authentication. Step-up re-authentication lands in Phase 2, before API tokens exist.

## Deployment requirements

- **Reverse proxy and client IP**: run the app behind a proxy that **replaces** `X-Forwarded-For` with the real client address (Caddy does this by default). Sigil trusts the header only when it holds exactly one address. If no address can be determined, rate limits fall back to one shared bucket per route. That is safe, but it means users throttle each other.
- **Secrets**: generate `BETTER_AUTH_SECRET` with `openssl rand -base64 48` and keep it in a secret manager. Rotating it signs every user out and makes stored 2FA secrets unreadable, so users would have to enrol again.
- **`APP_URL`** must be the exact public `https://` origin. It is used for CSRF origin checks and email links.

## Maintenance

- **Common-password list**: `apps/web/src/server/common-passwords.data.ts` is generated from the SecLists file `Passwords/Common-Credentials/100k-most-used-passwords-NCSC.txt`. To refresh it, keep entries of 10+ characters, lowercase them, deduplicate, and regenerate the module.
- **Dependencies**: `pnpm-workspace.yaml` sets `minimumReleaseAge` to 7 days, so a freshly published (possibly compromised) version is never installed automatically.
