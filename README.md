# sserafy

A modern, web-based guitar learning platform designed to make instrument learning accessible, engaging, and effective for beginners to intermediate players. Built with performance, reliability, and user experience at its core.

## Mission

Empower guitarists of all skill levels with immediate utility through free tools like an in-browser tuner and tab uploads, while offering a compelling paid tier featuring real-time feedback, curated lessons, and advanced playback tools. Our goal is to create a platform where beginners can tune, upload, practice, and improve in 2 clicks or less.

## Features

### Free Tier
- **Guitar Tuner**: Real-time pitch detection using Web Audio API with visual sharp/flat/in-tune feedback
- **Tab Upload & Rendering**: Upload `.musicxml` and `.gp*` files with professional notation display
- **File Management**: Organize and access your uploaded tabs with cloud storage
- **Multi-Format Display**: Switch between tab notation, standard notation, or both
- **Responsive Design**: Optimized for desktop and mobile devices

### Paid Tier (Pro)
- **Tab Library Access**: Search and browse external tab libraries with cached results
- **Real-Time Performance Feedback**: AI-powered analysis of your playing with accuracy metrics
- **Curated Learning Paths**: Level-based lessons with progress tracking
- **Advanced Playback Tools**: 
  - Metronome with adjustable BPM
  - Backing tracks with tempo/key adjustment
  - Tab cursor synchronization with playback
- **Performance Analytics**: Track your improvement over time with detailed session summaries

### Cross-Platform Features
- **OAuth2 Authentication**: Secure login with Google, Apple, or traditional email/password
- **Account Linking**: Connect multiple authentication providers to one account
- **User Preferences**: Customizable display modes, themes, and notation preferences
- **Real-Time Collaboration**: Live cursor sharing and presence indicators
- **Mobile-Responsive**: Full functionality across all device types

## Tech Stack

### Frontend
- **React 18** + **TypeScript** for type-safe component development
- **Vite** for fast development and optimized builds
- **TailwindCSS** for utility-first styling
- **React Query** for server state management and caching
- **Zustand** for lightweight client state management
- **Tone.js** for audio playback and metronome functionality
- **CREPE/Essentia.js** for pitch detection and audio analysis
- **OpenSheetMusicDisplay** for music notation rendering
- **WebSocket** for real-time collaboration features

### Backend
- **Node.js** + **Express** + **TypeScript** for robust API development
- **Prisma** + **PostgreSQL** for type-safe database operations
- **Redis** for high-performance caching, rate limiting, and pub/sub
- **JWT** authentication with refresh token rotation
- **Passport.js** for OAuth2 integration (Google, Apple)
- **Stripe** for subscription and payment processing
- **AWS S3** for secure file storage
- **BullMQ** for background job processing

### Infrastructure & DevOps
- **pnpm** + **TurboRepo** for efficient monorepo management
- **GitHub Actions** for continuous integration and deployment
- **Sentry** for error monitoring and performance tracking
- **Playwright** for end-to-end testing
- **Docker** for containerized deployments
- **ElastiCache/Redis Cloud** for production Redis hosting

### Development Tools
- **ESLint** + **Prettier** for code quality and formatting
- **Husky** + **lint-staged** for pre-commit hooks
- **Commitlint** for conventional commit messages
- **Jest** + **Vitest** for unit and integration testing

## Architecture Overview

sserafy follows a modern, scalable architecture designed for high performance and reliability:

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   React Client  │────│   Express API    │────│   PostgreSQL    │
│   (Web Audio)   │    │   (Node.js/TS)   │    │   (Source of    │
│   WebSocket     │    │   Redis Cache    │    │   Truth)        │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                       │                       │
         │              ┌──────────────────┐              │
         └──────────────│   Redis Cluster  │──────────────┘
                        │   • Cache Layer  │
                        │   • Rate Limiting│
                        │   • Pub/Sub      │
                        │   • Job Queues   │
                        └──────────────────┘
                                 │
                        ┌──────────────────┐
                        │   Background     │
                        │   Workers        │
                        │   (BullMQ)       │
                        └──────────────────┘
```

### Data Flow
1. **Client Layer**: React app handles UI, Web Audio API for pitch detection, WebSocket for real-time features
2. **API Layer**: Express server manages authentication, business logic, and external integrations
3. **Cache Layer**: Redis provides sub-100ms response times for frequently accessed data
4. **Data Layer**: PostgreSQL stores authoritative data with ACID guarantees
5. **Background Processing**: BullMQ handles file conversions and batch operations

## Redis Architecture

Redis serves as a high-performance complement to PostgreSQL, handling:

| Use Case | Key Pattern | TTL | Purpose |
|----------|-------------|-----|---------|
| **API Caching** | `tab:detail:{provider}:{id}` | 1-6h | Cache external tab API responses |
| **Search Results** | `tab:search:{provider}:{query}:{page}` | 10-30m | Cache search results |
| **User Preferences** | `u:pref:{userId}` | 10-30m | Fast preference lookups |
| **Entitlements** | `entitlement:{userId}` | 5-15m | Subscription status cache |
| **Rate Limiting** | `rate:{route}:{id}:{window}` | window | API abuse prevention |
| **Session Management** | `session:rt:{jti}` | 30d | Refresh token allowlist |
| **File Uploads** | `upload:signed:{fileId}` | 15m | S3 signed URL handshake |
| **Real-time Presence** | `presence:room:{fileId}` | 45s | Live collaboration |
| **Background Jobs** | BullMQ queues | varies | Async processing |

### Performance Targets
- **P95 API Response**: < 300ms for cached reads
- **Cache Hit Ratio**: > 70% on library endpoints
- **Uptime**: 99.9% availability target
- **UI Performance**: ≥ 60 FPS during audio playback

## Project Structure

```
sserafy/
├── apps/
│   ├── web/          # React frontend (Vite + TypeScript)
│   │   ├── src/
│   │   │   ├── components/    # Reusable UI components
│   │   │   ├── pages/         # Route-level components
│   │   │   ├── hooks/         # Custom React hooks
│   │   │   ├── services/      # API client & WebSocket
│   │   │   ├── stores/        # Zustand state management
│   │   │   ├── lib/           # Utilities & configurations
│   │   │   └── types/         # TypeScript type definitions
│   │   └── public/            # Static assets
│   └── api/          # Express backend (Node.js + TypeScript)
│       ├── src/
│       │   ├── controllers/   # Route handlers
│       │   ├── middleware/    # Express middleware
│       │   ├── services/      # Business logic
│       │   ├── routes/        # API route definitions
│       │   ├── lib/           # Redis, DB, external APIs
│       │   ├── schemas/       # Validation schemas
│       │   └── utils/         # Helper functions
│       └── prisma/            # Database schema & migrations
├── packages/
│   ├── config/       # Shared ESLint/Prettier configs
│   ├── tsconfig/     # Shared TypeScript configs
│   └── redis/        # Shared Redis utilities
├── scripts/          # Development & deployment scripts
├── .github/
│   └── workflows/    # GitHub Actions CI/CD
└── docs/             # Project documentation
```

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm 8+

### Installation

1. Install dependencies:
   ```bash
   pnpm install
   ```

2. Setup git hooks:
   ```bash
   pnpm prepare
   ```

### Development

Run both frontend and backend in development mode:

```bash
pnpm dev
```

This will start:
- Web app at https://localhost:3000
- API server at https://localhost:3001

### Individual App Commands

Run frontend only:
```bash
pnpm --filter @sserafy/web dev
```

Run backend only:
```bash
pnpm --filter @sserafy/api dev
```

### Building

Build all apps:
```bash
pnpm build
```

### Testing & Linting

Run type checking:
```bash
pnpm typecheck
```

Run linting:
```bash
pnpm lint
```

Run tests:
```bash
pnpm test
```

Format code:
```bash
pnpm format
```

## API Endpoints

### Authentication
- `POST /auth/login` - Email/password authentication
- `GET /auth/google` - Google OAuth2 redirect
- `GET /auth/google/callback` - Google OAuth2 callback
- `GET /auth/apple` - Apple OAuth2 redirect  
- `GET /auth/apple/callback` - Apple OAuth2 callback
- `POST /auth/refresh` - Refresh access token
- `POST /auth/logout` - Invalidate session
- `POST /auth/link` - Link OAuth provider to existing account

### Files & Tabs
- `POST /files/signed-url` - Get S3 upload URL
- `GET /files` - List user's uploaded files
- `POST /tabs/search` - Search external tab libraries (Pro)
- `GET /tabs/{id}/detail` - Get tab details (Pro)

### Learning & Sessions
- `GET /lessons` - List available lessons (Pro)
- `GET /lessons/{id}` - Get lesson details (Pro)
- `POST /lessons/{id}/progress` - Update lesson progress (Pro)
- `POST /sessions` - Create practice session
- `GET /sessions` - List user's practice sessions

### System
- `GET /` - API info
- `GET /healthz` - Health check (returns `{ status: "ok" }`)

## Development Workflow

1. Create a feature branch
2. Make your changes
3. Commit using conventional commits (enforced by commitlint)
4. Push your branch
5. Create a pull request

### Commit Message Format

This project uses [conventional commits](https://www.conventionalcommits.org/):

```
feat: add new guitar tuner feature
fix: resolve chord recognition bug
docs: update API documentation
```

## CI/CD

GitHub Actions automatically runs on pull requests:
- Type checking
- Linting
- Testing
- Building

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feat/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feat/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License.