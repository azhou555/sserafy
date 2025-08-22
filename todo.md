
---

### **todo.md**

```markdown
# todo.md — Beginner-Friendly Guitar Learning Web App (with Redis)

_A thoroughly chunked checklist. Each phase builds on the last. Redis integrated for cache, rate limiting, jobs, Pub/Sub, and ephemeral analytics._

## Legend

- [ ] = todo  
- [x] = done  
- (opt) = optional / nice-to-have  
- (post-MVP) = after launch

---

## 0. Pre-flight

### 0.1 Decisions & Setup
- [X] Lock tech stack (React+TS+Vite, Express+TS, Prisma+Postgres, Stripe, S3, Tailwind, Tone.js, CREPE/Essentia.js, VexFlow/OSMD, Zustand/React Query, pnpm+TurboRepo, **Redis**).
- [ ] Choose Redis offering (ElastiCache / Redis Cloud / Upstash), region, and TLS/VPC access.
- [ ] Decide Redis persistence (cache-only vs AOF everysec) and eviction policy (`allkeys-lru` for pure cache).
- [ ] Reserve domains & product name.
- [X] Create GitHub org + mono-repo.
- [ ] Create environment diagram & secrets map.
- [ ] Draft security & privacy policy placeholders.

---

## 1. Milestone M1 — Monorepo & Foundations

### 1.1 Tooling & Repo
- [X] Initialize **pnpm** workspace.
- [X] Add **TurboRepo**.
- [X] Create folders: `apps/web`, `apps/api`, `packages/tsconfig`, `packages/config`.
- [X] Configure root `tsconfig.json` & per-project extends.
- [X] Add **ESLint**, **Prettier**, shared configs.
- [X] Add **Husky** + **lint-staged**.
- [X] Add **commitlint** & conventional commits.

### 1.2 CI/CD (skeleton)
- [ ] GitHub Actions workflow: typecheck, lint, test on PRs.
- [ ] Cache pnpm store in CI.

### 1.3 Minimal Apps
- [ ] **API**: Express + TypeScript + `GET /healthz` → `{ status: "ok" }`.
- [ ] **WEB**: React + Vite + Tailwind hello page.
- [ ] Root scripts: `dev`, `build`, `lint`, `test`.

### 1.4 Redis Bootstrap
- [ ] Install Redis client (`ioredis` or `@upstash/redis`).
- [ ] Add config/env wiring for Redis URL, TLS, and timeouts.
- [ ] Implement `redisHealthCheck()` and expose `/healthz/redis`.
- [ ] Create helper: `cacheAside(key, ttl, loader)` and JSON (de)serialization utils.

### 1.5 Acceptance
- [ ] `pnpm dev` runs both apps.
- [ ] `/healthz` and `/healthz/redis` return OK.
- [ ] CI green for lint/type/test.

---

## 2. Milestone M2 — Database, Prisma, Auth Backbone

### 2.1 Infra & ORM
- [ ] Add `docker-compose.yml` for local **Postgres**.
- [ ] Install **Prisma** & init schema (`User` with OAuth fields, `RefreshToken` if using DB refresh).
- [ ] Update User model: add `googleId?`, `appleId?`, `provider`, make `password?` optional.
- [ ] Run `prisma migrate dev`.

### 2.2 Auth Endpoints  
- [ ] **OAuth2 Implementation (Primary)**:
  - [ ] Install `passport`, `passport-google-oauth20`, `passport-apple`
  - [ ] Configure OAuth2 strategies with client IDs/secrets
  - [ ] `GET /auth/google` → redirect to Google OAuth
  - [ ] `GET /auth/google/callback` → handle callback, create/link user
  - [ ] `GET /auth/apple` → redirect to Apple OAuth  
  - [ ] `GET /auth/apple/callback` → handle callback, create/link user
  - [ ] `POST /auth/link` → link OAuth provider to existing account
- [ ] **Legacy Email/Password (Maintained)**:
  - [ ] `POST /auth/register` 
  - [ ] `POST /auth/login`
- [ ] **Common Auth Endpoints**:
  - [ ] `POST /auth/refresh`
  - [ ] `POST /auth/logout`
- [ ] Zod/Joi validation, bcrypt hashing (legacy), JWT (access/refresh).

### 2.3 Redis in Auth
- [ ] **Rate limit** `/auth/*` using Redis counter keys (`rate:{route}:{id}:{windowStart}`).
- [ ] **Session JTI allowlist**: store refresh JTI `session:rt:{jti}` with TTL (refresh lifetime).
- [ ] **Entitlement snapshot**: `entitlement:{userId}` cached 5–15m for fast gating.

### 2.4 Testing (API)
- [ ] Jest + Supertest for OAuth flow and legacy email/password auth.
- [ ] Tests for **rate limit** behavior (429) and JTI revocation.
- [ ] Tests for entitlement cache fallback to DB if key missing.
- [ ] Tests for account linking and OAuth user creation.

### 2.5 Acceptance
- [ ] OAuth and legacy auth flows validated by tests.
- [ ] Account linking works seamlessly.
- [ ] Rate limiting working under load.
- [ ] JTI revocation effective immediately.

---

## 3. Milestone M3 — UI Shell, Theming, Preferences

### 3.1 Tailwind & Theming
- [ ] Tailwind config with **mellow brown palette**.
- [ ] Implement **dark/light mode** (class-based).

### 3.2 Layout
- [ ] Global layout with header.
- [ ] Sticky/collapsible sidebar + nav tiles.
- [ ] Responsive design pass.

### 3.3 Preferences Model & API
- [ ] Extend Prisma for preferences JSON or table.
- [ ] Endpoints: `GET /me/preferences`, `PUT /me/preferences`.

### 3.4 Redis for Preferences
- [ ] Cache `u:pref:{userId}` for 10–30m; invalidate on update.
- [ ] FE loads preferences via API → prefers cached path on server.

### 3.5 Frontend Integration
- [ ] Settings page for toggles.
- [ ] OAuth login buttons (Google/Apple) with fallback to email/password.
- [ ] Account linking UI for users with existing accounts.
- [ ] Persist & restore preferences after login.
- [ ] ProtectedRoute + global auth state.

### 3.6 Acceptance
- [ ] Toggling dark/light persists.
- [ ] Preferences API tested; cache hit reduces DB reads.

---

## 4. Milestone M4 — Free Tuner

### 4.1 Mic & Audio Pipeline
- [ ] Mic permission UX and errors.
- [ ] Audio graph: mic → analyser → pitch detection.
- [ ] Integrate **CREPE/Essentia**; implement `detectPitch(samples): Hz`.

### 4.2 Pitch → Note Mapping
- [ ] Map Hz to closest EADGBE string; compute cents diff; ±5c in-tune.

### 4.3 UI
- [ ] Needle/traffic-light visual; demo mode if no mic.

### 4.4 Tests
- [ ] Unit tests for `hzToNote`, `centsDiff`.

### 4.5 Acceptance
- [ ] Accurate tuning feedback on real guitar.

---

## 5. Milestone M5 — Upload, Parse & Render (Free Tier)

### 5.1 Backend
- [x] S3 bucket + IAM policy.
- [x] `POST /files/upload-url` (validate type).
- [x] Prisma `File` model.
- [x] `GET /files` to list user files.
- [ ] (opt) Stub `.gp*` → MusicXML conversion.

### 5.2 Redis for Uploads & Files
- [ ] Store signed upload handshake `upload:signed:{fileId}` (TTL 10–15m).
- [ ] Cache file metadata `file:meta:{fileId}` for 60m; invalidate on update/delete.

### 5.3 Frontend
- [x] Upload UI, save DB record on success.
- [ ] Render MusicXML with OSMD; fallback for `.gp*`.

### 5.4 Display Options
- [ ] Scrolling modes: horizontal, vertical, page.
- [ ] Notation toggle: tab / standard / both.

### 5.5 Tests
- [ ] API integration for upload/list.
- [ ] Ensure signed URL TTL enforcement via Redis key.
- [ ] FE renderer smoke tests.

### 5.6 Acceptance
- [x] Upload → render end-to-end works.

---

## 6. Milestone M6 — Payments & Feature Gating (Stripe)

### 6.1 Backend
- [x] Stripe SDK + endpoints (`create-checkout-session`, `create-portal-session`, `webhook`).
- [x] Prisma: `stripeCustomerId`, `subscriptionStatus`, `plan`.

### 6.2 Redis Entitlements
- [ ] On webhook events, **update DB** then `DEL entitlement:{userId}`.
- [ ] Paid route middleware: check Redis → fallback to DB → **set** snapshot (TTL 5–15m).

### 6.3 Frontend
- [x] Billing page (Upgrade/Manage).
- [x] `PaidGate` HOC/component.

### 6.4 Tests
- [x] Webhook fixtures update DB & clear cache.
- [x] Paid gate succeeds after entitlement cache refresh.

### 6.5 Acceptance
- [x] Checkout → webhook → entitlement cache updated → access paid features.

---

## 7. Milestone M7 — External Tab Library (Paid)

### 7.1 Backend
- [ ] `/tabs/search` and `/tabs/{id}/detail` proxy.
- [ ] Apply **Redis cache** for results (10–30m search, 1–6h detail).
- [ ] Apply **Redis rate limiting** per user/IP to protect provider.
- [ ] Favorites model + endpoints.

### 7.2 Frontend
- [ ] Search UI + filters + pagination.
- [ ] Detail preview.
- [ ] Favorite/save actions.

### 7.3 Tests
- [ ] Mock provider responses.
- [ ] Validate cache hit/miss paths and rate limit 429.

### 7.4 Acceptance
- [ ] Smooth search, favorites persist, provider quota protected.

---

## 8. Milestone M8 — Real-Time Feedback Engine (Paid)

### 8.1 Detection Pipeline
- [ ] Mic capture during playback.
- [ ] Pitch/chord detection; timing alignment vs BPM.
- [ ] Compute accuracy %, timing category, mistake timestamps.

### 8.2 Data & API
- [ ] Prisma `PlaybackSession`.
- [ ] `POST /sessions` to save summary; `GET /sessions` to list.

### 8.3 Redis Real-time
- [ ] Use **Pub/Sub** channel `ws:broadcast:feedback:{sessionId}` to fan-out overlays across instances.
- [ ] Presence sets `presence:room:{fileId}` + heartbeat keys for online users.

### 8.4 UI
- [ ] Overlay mistakes on tab.
- [ ] Summary screen + history page.

### 8.5 Tests
- [ ] Unit tests for math/timing; API tests.
- [ ] Simulated Pub/Sub tests for multi-instance WS.

### 8.6 Acceptance
- [ ] Full run persists summary; overlay is real-time across instances.

---

## 9. Milestone M9 — Playback Tools (Metronome, Backing Tracks, Sync)

### 9.1 Audio Tools
- [ ] Tone.js metronome; backing track player; tempo/key adjust.

### 9.2 Sync
- [ ] Map playback time → tab cursor; visual cursor follows.

### 9.3 (opt) Redis Collaboration
- [ ] Share playhead position via Pub/Sub (`ws:cursor:{fileId}`) for collaborative practice.

### 9.4 Tests
- [ ] Unit tests for tempo/cursor.
- [ ] E2E for cursor follow.

### 9.5 Acceptance
- [ ] Accurate cursor sync across tempos; stable playback.

---

## 10. Milestone M10 — Curated Learning Path (Paid)

### 10.1 Models & API
- [ ] Prisma `Lesson` and `UserLessonProgress`.
- [ ] Endpoints: list by level, detail, update progress.

### 10.2 Redis Caches
- [ ] Cache lesson lists `lesson:list:{level}` (1–6h); invalidate on content change.

### 10.3 UI
- [ ] Learning Path page; lesson detail; progress indicators.

### 10.4 Tests
- [ ] API tests; FE progression tests; cache invalidation tests.

### 10.5 Acceptance
- [ ] Lessons render & track; next lesson works; caches effective.

---

## 11. Milestone M11 — Observability, Security, E2E

### 11.1 Observability
- [ ] **Sentry** FE/BE.
- [ ] (opt) Session replay tool.
- [ ] pino/winston logging with request IDs.

### 11.2 Security
- [ ] express-rate-limit (Redis store).
- [ ] helmet; strict CORS per env.
- [ ] Input validation everywhere.
- [ ] Disable dangerous Redis commands; enforce ACLs; rotate creds.

### 11.3 E2E
- [ ] **Playwright** journeys:
  - [ ] Free user: register → login → tuner → upload → render.
  - [ ] Paid user: upgrade → tab search (cache hit) → run feedback → summary.
  - [ ] Throttling: hit rate limit → 429.

### 11.4 CI/CD Hardening
- [ ] Add Playwright to CI; block merges on failures.
- [ ] Canary or blue/green deploy (opt).

### 11.5 Acceptance
- [ ] Sec headers present; rate limiting active.
- [ ] Playwright suite passes.
- [ ] Redis metrics (hit rate, evictions) monitored.

---

## 12. Deployment & DevOps

### 12.1 Hosting
- [ ] Frontend: Vercel/Netlify.
- [ ] Backend: AWS ECS/Fargate/Beanstalk/Lambda.
- [ ] File storage: S3.
- [ ] DB: RDS Postgres.
- [ ] **Redis**: ElastiCache/Redis Cloud/Upstash with TLS and private access.

### 12.2 Infra as Code (opt)
- [ ] Terraform/CDK for S3, RDS, IAM, ECS/Lambda, Redis, CloudFront, etc.
- [ ] Secrets in Parameter Store/Secrets Manager.

### 12.3 Monitoring
- [ ] CloudWatch dashboards.
- [ ] Alerts on error rate, latency, Redis evictions/blocked clients.

### 12.4 Acceptance
- [ ] One-click deploy from main branch.
- [ ] Rollback plan validated.

---

## 13. Post-MVP Roadmap

- [ ] Performance replay (audio + overlay).
- [ ] Alternate tunings.
- [ ] Social features.
- [ ] Mobile apps.
- [ ] Gamification.
- [ ] AI coach model.
- [ ] Offline-first PWA.
- [ ] Localization.

---

## 14. Operational Runbook (opt)

- [ ] Incident response doc (SEVs, on-call).
- [ ] Data backup & restore playbook.
- [ ] Billing reconciliation checklist.
- [ ] DPIA / GDPR checklist (if applicable).

---

## 15. Documentation

- [ ] CONTRIBUTING.md
- [ ] ARCHITECTURE.md
- [ ] API.md (OpenAPI)
- [ ] SECURITY.md
- [ ] RUNBOOK.md
- [ ] README updates per milestone
