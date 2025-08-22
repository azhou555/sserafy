# info.md — Build Blueprint & Phases (with Redis)

## Project Name
**Beginner-Friendly Guitar Learning Web App**

---

## 1. Overview

A responsive, web-based platform for beginner → intermediate guitarists. It offers an in-browser tuner, user-uploaded tab rendering, curated lesson paths, real-time mic-based performance feedback, and playback tools (metronome, backing tracks). Free features focus on tuner + uploads; paid tier unlocks the tab library, guided paths, feedback, and playback tooling.

**New:** We incorporate **Redis** as a complementary layer to PostgreSQL/S3 for:
- Low-latency **caching** (API results, preferences, lesson catalogs)
- **Session/entitlement snapshots** for fast authz checks
- **Rate limiting** and abuse prevention
- **Background jobs** (BullMQ) for parsing/conversions & housekeeping
- **Pub/Sub** for multi-instance WebSocket fan-out (real-time feedback overlays, presence)
- **Ephemeral analytics** (counters, HLL uniques) with periodic flush to Postgres

Postgres remains the **system of record**. Redis stores **ephemeral or derivative** data only.

---

## 2. Core Features

### Free Tier
- **Home Dashboard** with navigation tiles.
- **Guitar Tuner** (standard EADGBE) using mic input with visual sharp/flat/in-tune feedback.
- **User File Upload** (`.gp*`, `.musicxml`) with on-screen rendering.

### Paid Tier
- **Tab Library** via external API (e.g., MuseScore, Songsterr) + internal curated list.
- **Real-Time Feedback**: detects note/chord/rhythm accuracy; provides post-play summaries (accuracy %, timing, mistake overlays).
- **Curated Learning Path**: level-based lessons with progress tracking.
- **Playback Tools**: metronome, backing tracks, adjustable tempo/key, tab cursor sync.

### Cross-cutting
- **User Accounts**: OAuth2 (Google/Apple) + legacy email/password, account linking, preferences, history.
- **Tab Display Options**: tab/standard/both; horizontal/vertical/page scroll modes.
- **Minimalist Design** with mellow brown tones, dark/light mode.

---

## 3. Architecture

### Frontend
- **React + TypeScript + Vite**
- **TailwindCSS** for styling
- **React Query** for data fetching & caching
- **Zustand** (or similar) for simple global state
- **Tone.js** for metronome/backing playback
- **CREPE (TF.js) / Essentia.js** for pitch & timing analysis
- **OpenSheetMusicDisplay / VexFlow** for notation rendering
- **WebSocket** client for real-time overlays (Pub/Sub via server)

### Backend
- **Node.js + Express (TypeScript)**
- **Prisma + PostgreSQL** (user, files, sessions, lessons)
- **JWT**-based auth (access + refresh) with OAuth2 providers
- **Passport.js** for OAuth2 Google/Apple integration
- **Stripe** for billing & subscription management
- **S3** for file storage
- **External API proxy** (MuseScore/Songsterr)
- **Redis** for:
  - Cache-aside (tab details, searches, preferences snapshots)
  - Rate limiting store
  - Session/entitlement snapshots
  - Pub/Sub fan-out for WebSockets
  - Job broker state (BullMQ)
  - Ephemeral analytics counters

### DevOps & Tooling
- **pnpm + TurboRepo** monorepo
- **GitHub Actions** CI/CD
- **Sentry** for monitoring (FE/BE)
- **Playwright** for E2E testing
- **Redis deployment**: ElastiCache/Redis Cloud/Upstash (TLS, VPC-only)

---

## 4. Data Models (Postgres, Simplified)

```ts
User {
  id: UUID,
  email: string,
  passwordHash?: string, // null for OAuth-only users
  googleId?: string,
  appleId?: string,
  provider: 'email' | 'google' | 'apple',
  preferences: {
    darkMode: boolean,
    defaultNotation: 'tab' | 'standard' | 'both'
  },
  stripeCustomerId?: string,
  subscriptionStatus?: 'inactive' | 'active' | 'past_due' | 'canceled',
  plan?: 'free' | 'pro',
  createdAt: Date
}

UploadedFile {
  id: UUID,
  userId: UUID,
  fileName: string,
  fileType: 'gp5' | 'musicxml',
  s3Url: string,
  createdAt: Date
}

PlaybackSession {
  id: UUID,
  userId: UUID,
  fileId: UUID,
  accuracy: number,
  timing: 'ahead' | 'on' | 'behind',
  mistakeTimestamps: number[],
  createdAt: Date
}

Lesson {
  id: UUID,
  title: string,
  level: 'beginner' | 'intermediate',
  tabFileId: UUID,
  videoUrl?: string
}

UserLessonProgress {
  id: UUID,
  userId: UUID,
  lessonId: UUID,
  status: 'not_started' | 'in_progress' | 'completed',
  bestAccuracy?: number,
  lastPlayedAt?: Date
}
