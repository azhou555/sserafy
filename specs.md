# guitar_learning_app_spec.md — Product & System Spec (with Redis)

## 1. Purpose & Scope

Deliver a web-based learning platform for beginner-to-intermediate guitarists focused on:
- Immediate utility (free tuner, upload and view tabs)
- A compelling paid tier (tab library integration, real-time feedback, curated lessons, playback tools)
- Friendly UX, low latency, and progressive enhancement

**Redis** augments the system for cache, rate limiting, background jobs, pub/sub, and ephemeral analytics. **Postgres** remains the source of truth.

---

## 2. Personas & Use Cases

### Personas
- **Beginner Bella**: Needs an easy tuner and simple exercises.
- **Improver Ian**: Wants library access, metronome/backing tracks, and feedback to improve timing.
- **Instructor Iris** (post-MVP): Shares curated exercises and tracks student progress.

### Core Use Cases
1. **Tune Guitar** (free): Grant mic, see sharp/flat/in-tune in real time.
2. **Upload & View Tabs** (free): Upload `.musicxml`/`.gp*` and render with notation options.
3. **Browse Tab Library** (paid): Search and preview external tabs (cached & rate-limited).
4. **Practice with Feedback** (paid): Play along; app marks errors and provides a summary.
5. **Follow Learning Path** (paid): Progress through lessons; track status and improvements.
6. **Playback Tools** (paid): Use metronome/backing tracks with synced cursor.

---

## 3. Functional Requirements

### Authentication & Accounts
- **OAuth2 (Primary)**: Google and Apple login with JWT access & refresh tokens.
- **Email/Password (Legacy)**: Maintained for backward compatibility and users who prefer traditional auth.
- **Account Linking**: Users can link multiple providers to one account.
- Store refresh JTI in Redis (TTL=refresh lifetime).
- Entitlement snapshot in Redis for feature-gating (5–15m TTL).
- OAuth state validation and PKCE for enhanced security.

### Tuner
- Mic input with pitch detection (CREPE/Essentia).
- Visual indicator with ±5 cents threshold.

### Uploads & Rendering
- Signed S3 uploads; `.musicxml` renders via OSMD.
- Optional `.gp*` server conversion (BullMQ job).

- Display modes: horizontal/vertical/page; notation toggles.

### Tab Library (Paid)
- Search and detail via backend proxy to provider(s).
- Cache search (10–30m) and detail (1–6h) in Redis.
- Rate limit proxy via Redis counters.

### Real-Time Feedback (Paid)
- On-device inference computes notes/chords and timing vs BPM.
- Overlay mistakes and produce a summary.
- Save summary (PlaybackSession) in Postgres.
- Pub/Sub channels to fan-out WS updates across instances.

### Learning Path (Paid)
- Lessons & progress tracking; cache lesson lists in Redis (1–6h).

### Playback Tools (Paid)
- Metronome & backing tracks with tempo/key adjustment.
- Cursor sync with playback time.
- (opt) Collaborative cursor via Pub/Sub.

---

## 4. Non-Functional Requirements

- **Performance**: p95 API < 300ms for cached reads; cache hit ratio > 70% on library endpoints.
- **Reliability**: 99.9% uptime target for app API; graceful Redis degradation fallback to DB/provider.
- **Security**: TLS everywhere, strict CORS, helmet, Redis ACLs, no PII in Redis.
- **Scalability**: Scale API horizontally; Redis as shared state for rate limit & Pub/Sub.
- **Observability**: Sentry FE/BE, structured logs with request IDs, Redis metrics dashboards.
- **Testability**: Unit, integration, and E2E coverage for core flows and Redis paths.

---

## 5. System Architecture (Textual)

**Client (Web):** React+TS app using Web Audio, Tone.js, OSMD/VexFlow; WebSocket client for real-time overlays.

**API (Node/Express):** Auth, files, tabs proxy, sessions, lessons, billing; Prisma→Postgres; Redis client for cache, rate limiting, entitlements, Pub/Sub, BullMQ.

**Workers (BullMQ):** Convert `.gp*` → MusicXML, pre-render previews, nightly rollups, billing syncs.

**Data Stores:** Postgres (system of record); S3 (file blobs); Redis (cache, queue state, Pub/Sub, counters).

**Integrations:** Stripe (billing), MuseScore/Songsterr (tabs).

---

## 6. Data Contracts (Representative)

### Auth
- **POST /auth/login** → `{ accessToken, refreshToken }` (email/password)
- **GET /auth/google** → redirect to Google OAuth
- **GET /auth/google/callback** → `{ accessToken, refreshToken }`
- **GET /auth/apple** → redirect to Apple OAuth  
- **GET /auth/apple/callback** → `{ accessToken, refreshToken }`
- **POST /auth/refresh** → `{ accessToken, refreshToken }`
- **POST /auth/logout** → `{ ok: true }`
- **POST /auth/link** → link OAuth provider to existing account

### Files
- **POST /files/signed-url** → `{ url, fields, fileId }` (S3 form)
- **GET /files** → `UploadedFile[]`

### Tabs Proxy (Paid)
- **POST /tabs/search** → `{ items: TabSummary[], next?: Cursor }`
- **POST /tabs/{id}/detail** → `TabDetail`

### Sessions
- **POST /sessions** → `{ id }`
- **GET /sessions** → `PlaybackSession[]`

### Lessons
- **GET /lessons?level=** → `Lesson[]`
- **GET /lessons/:id** → `Lesson`
- **POST /lessons/:id/progress** → `{ status }`

---

## 7. Redis Design Details

### Cache-aside Policy
- On read: `GET` → miss → load source → `SETEX`.
- On write: update source → `DEL` affected keys.

### Keys & TTLs
- `tab:detail:{provider}:{id}` — 1–6h
- `tab:search:{provider}:{q}:{page}` — 10–30m
- `u:pref:{userId}` — 10–30m
- `lesson:list:{level}` — 1–6h
- `file:meta:{fileId}` — 60m
- `session:rt:{jti}` — refresh lifetime
- `entitlement:{userId}` — 5–15m
- `rate:{route}:{id}:{window}` — window TTL
- `upload:signed:{fileId}` — 10–15m
- `presence:room:{fileId}` (SET); `presence:heartbeat:{userId}` — 45s
- `metrics:play:{fileId}:{yyyyMMdd}` — INCR; `metrics:unique:{date}` — HLL

### Rate Limiting
- Fixed window: `INCR` + `EXPIRE`, or sliding window (Lua).
- Use per-IP for auth; per-user for provider proxy.

### Pub/Sub
- Channels per session/file for real-time overlays/cursors.
- Each API instance subscribes and relays to connected WS clients.

### Jobs (BullMQ)
- Queues: `gp-convert`, `render-preview`, `billing-sync`.
- Backoff, retries, DLQ; results expire quickly in Redis.

---

## 8. Security & Privacy

- Redis behind VPC or private networking; TLS in-transit, AUTH/ACLs.
- Rotate credentials; least-privilege IAM for S3/Stripe.
- Avoid PII in Redis; only ephemeral or derived data.
- Validate all inputs; sanitize outputs (XSS/HTML).

---

## 9. Testing Strategy (Redis Emphasis)

- **Unit**: cache helpers, rate limiter, entitlement snapshot.
- **Integration**: webhook triggers entitlement invalidation; tab proxy cache hit/miss; job queue success & DLQ.
- **E2E**: throttling under load; cached library reads faster; real-time overlay via Pub/Sub.

---

## 10. Ops & Monitoring

- Track Redis: memory, hits/misses, evictions, blocked clients, replication lag (if used).
- Alerts on high evictions, connection saturation, error rate spikes.
- Backups not required for cache-only; if AOF, test recovery.

---

## 11. Acceptance Criteria (MVP with Redis)

- Cache hit > 50% for tab detail after warm-up.
- Rate-limited routes return 429 and recover after window.
- Entitlement changes visible within 1 min of Stripe webhook.
- Real-time overlays function across ≥2 API instances via Pub/Sub.
- Upload signed URL handshake expires as intended.

---

## 12. Open Questions

- Choose provider(s) for tabs; confirm API quotas/terms.
- Do we need Redis Streams vs Pub/Sub for ordered replay? (likely no for MVP).
- Edge/serverless constraints (consider Upstash if going serverless).

---

## 13. Appendices

### Helper: Cache-aside (TypeScript)
```ts
async function cacheAside<T>(key: string, ttlSec: number, loader: () => Promise<T>): Promise<T> {
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached) as T;
  const fresh = await loader();
  await redis.set(key, JSON.stringify(fresh), 'EX', ttlSec);
  return fresh;
}
