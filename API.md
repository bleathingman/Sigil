# Sigil REST API — v1

> **Status: draft contract (Phase 0).** Nothing is implemented yet. Phase 3 finalizes this document, and from then on the generated OpenAPI spec at `/api/v1/openapi.json` is the source of truth.

## Conventions

| Topic | Rule |
|---|---|
| Base URL | `https://api.<domain>/api/v1` |
| Transport | HTTPS only. JSON bodies (`Content-Type: application/json`) |
| Auth (management) | `Authorization: Bearer sgl_live_…`. Tokens are workspace-scoped and carry scopes |
| Auth (client protocol) | Service public ID + replay-protected envelope, and a signed session after the handshake (see below) |
| Request ID | Every response carries `X-Request-Id` |
| Pagination | `?limit=1..100&cursor=…` → `meta.nextCursor` |
| Idempotency | `Idempotency-Key` header on creating POSTs. Stored for 24 h, and a replay returns the original response |
| Rate limits | `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`. Exceeding them returns `429 RATE_LIMITED` |
| Timestamps | RFC 3339 UTC |

### Envelope

```json
{ "ok": true, "data": { }, "meta": { "nextCursor": null } }
```
```json
{ "ok": false, "error": { "code": "KEY_EXPIRED", "message": "This key expired on 2026-12-01.", "requestId": "req_…" } }
```

### Scopes

`keys:read` `keys:write` `keys:validate` `scripts:read` `scripts:write` `sessions:read` `sessions:write` `analytics:read`

## Management endpoints

| Method & path | Scope | Purpose |
|---|---|---|
| `POST /keys` | keys:write | Create 1–1000 keys `{serviceId, tierId?, count, expiry{mode, expiresAt?, durationSec?}, maxUses?, maxDevices?, endUserId?, note?}`. Full key values are returned **only in this response** |
| `GET /keys` | keys:read | List/search: `serviceId, status, tierId, endUserId, q (prefix/suffix/note), expiresBefore` |
| `GET /keys/:id` | keys:read | Key detail with bindings and recent history |
| `POST /keys/validate` | keys:validate | Read-only check `{serviceId, key, device?}` → status and license info. No side effects |
| `POST /keys/redeem` | keys:validate | Full pipeline for a device `{serviceId, key, device, scriptId?}`. Binds and consumes a use |
| `POST /keys/revoke` | keys:write | `{keyId \| key, reason?}`. Also terminates the key's sessions |
| `POST /keys/reset-hwid` | keys:write | `{keyId \| key, reason}`. Releases bindings (audited) |
| `GET /scripts` | scripts:read | List scripts |
| `POST /scripts` | scripts:write | Create a script (metadata; source uploaded via the versions endpoint) |
| `GET /scripts/:id` | scripts:read | Script detail (metadata and versions; **never source**) |
| `GET /sessions` | sessions:read | `status, keyId, scriptId, since` filters |
| `POST /sessions/:id/terminate` | sessions:write | Terminate and invalidate session credentials |
| `GET /analytics` | analytics:read | `from, to, granularity(day\|hour), serviceId?, scriptId?` → time series |

`POST /keys/revoke` and `POST /keys/reset-hwid` take a key **value** as an alternative to an ID, because developers integrating from their own backends often have only the value.

## Client protocol (used by the Luau SDK)

| Method & path | Auth | Purpose |
|---|---|---|
| `POST /client/handshake` | envelope (`ts`, `nonce`) | Validate, bind, count a use, open a session |
| `POST /client/heartbeat` | signed session | Session status: `active \| terminated \| revoked \| expired` |
| `GET /client/script` | signed session | Protected source for the session's script (`no-store`) |
| `POST /client/end` | signed session | Graceful end |

Signed session headers: `X-Sigil-Session`, `X-Sigil-Ts`, `X-Sigil-Nonce`, and
`X-Sigil-Signature = hex(HMAC-SHA256(secret, METHOD + "\n" + PATH + "\n" + ts + "\n" + nonce + "\n" + hex(SHA256(body))))`.
Responses carry `X-Sigil-Kid` and `X-Sigil-Sig` (an Ed25519 signature over `nonce + "\n" + body`).

## Error codes

| Code | HTTP | Meaning |
|---|---|---|
| `INVALID_REQUEST` | 400 | Schema validation failed (`details` lists fields) |
| `UNAUTHENTICATED` | 401 | Missing, invalid or expired token |
| `FORBIDDEN` | 403 | Token lacks the required scope or role |
| `NOT_FOUND` | 404 | Resource doesn't exist **or belongs to another workspace** |
| `CONFLICT` | 409 | Idempotency or state conflict |
| `RATE_LIMITED` | 429 | Too many requests |
| `QUOTA_EXCEEDED` | 402 | Plan limit reached |
| `CLOCK_SKEW` | 400 | Client timestamp outside ±60 s |
| `REPLAY_DETECTED` | 400 | Nonce already used |
| `SERVICE_NOT_FOUND` / `SERVICE_DISABLED` | 404 / 403 | |
| `WORKSPACE_UNAVAILABLE` | 403 | Workspace suspended |
| `SCRIPT_NOT_FOUND` / `SCRIPT_DISABLED` | 404 / 403 | |
| `DEVICE_BANNED` | 403 | |
| `KEY_INVALID` | 403 | Unknown key for this service |
| `KEY_REVOKED` / `KEY_SUSPENDED` / `KEY_EXPIRED` / `KEY_EXHAUSTED` | 403 | |
| `TIER_INSUFFICIENT` | 403 | Key tier below the service/script minimum |
| `DEVICE_MISMATCH` | 403 | Key bound to a different device |
| `SESSION_LIMIT` | 403 | Too many concurrent sessions |
| `SESSION_INVALID` | 401 | Unknown, ended or terminated session |
| `INTERNAL` | 500 | Unexpected error (logged with `requestId`) |
