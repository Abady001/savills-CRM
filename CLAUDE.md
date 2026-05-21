# CLAUDE.md — Property CRM Project Orientation

## What This Is
Property CRM Contract Management System — a full-stack web application for managing retail property space inventory, sales leads, reservations, contracts, payment schedules, approval workflows, and floor plan visualization.

## Current Status
- **Phase:** MVP complete, ready for UAT
- **Tests:** 302/302 passing (verified baseline)
- **Lint:** Clean (eslint, 0 errors)
- **No new features** should be added without explicit approval

## Before Making Changes, Read These Docs in Order
1. `README.md` — Project overview
2. `docs/PROJECT_STATUS.md` — Sprint history and current state
3. `docs/ARCHITECTURE.md` — Technical architecture
4. `docs/BUSINESS_WORKFLOWS.md` — Domain logic and rules
5. `docs/LOCAL_UBUNTU_SETUP.md` — How to run locally
6. `docs/TESTING_GUIDE.md` — How to run and maintain tests

## Architecture Summary
- **Frontend:** Next.js 16 App Router at project root (`src/app/`)
- **Backend:** NestJS REST API at `mini-services/crm-api/` (port 3001)
- **Database:** Prisma with SQLite for dev, PostgreSQL target for production
- **Communication:** JSON over HTTP, all responses wrapped in `{ data: ... }` envelope
- **Auth:** JWT Bearer token, 5 roles

## Repository Layout
```
/                          ← Next.js project root (frontend)
├── src/
│   ├── app/               ← App Router pages
│   │   ├── (auth)/login/  ← Login page
│   │   └── (crm)/         ← All CRM pages (protected)
│   │       ├── dashboard/
│   │       ├── properties/     ← + [id] detail
│   │       ├── units/
│   │       ├── floor-plans/ ← + [id] detail
│   │       ├── leads/     ← + [id] detail
│   │       ├── reservations/ ← + [id] detail
│   │       ├── clients/   ← + [id] detail
│   │       ├── contracts/ ← + [id] detail
│   │       └── approvals/
│   ├── components/        ← Shared components
│   │   ├── floor-plan-unit-selector.tsx  ← Reusable plan-based unit picker
│   │   └── ui/            ← shadcn/ui components
│   ├── lib/
│   │   └── api-client.ts  ← API fetch helper with sandbox gateway support
│   ├── stores/
│   │   └── auth.ts        ← Zustand auth store
│   └── types/
│       └── index.ts       ← All TypeScript type definitions
├── mini-services/
│   └── crm-api/           ← NestJS backend service
│       ├── index.ts       ← Entry point (port 3001)
│       ├── src/
│       │   ├── app.module.ts
│       │   ├── common/auth/    ← JWT strategy, guards, controller, users endpoint
│       │   ├── modules/        ← 12 feature modules
│       │   ├── prisma/         ← PrismaModule (@Global)
│       │   └── common/filters/ ← HttpExceptionFilter
│       ├── prisma/
│       │   ├── schema.prisma   ← 14 models
│       │   ├── dev.db          ← SQLite database
│       │   └── seed.ts         ← Seed data script
│       ├── tests/              ← Integration tests (6 files, 302 tests)
│       │   └── helpers/reseed.ts  ← Test isolation helper
│       └── .env
├── docs/                  ← All project documentation
└── worklog.md             ← Development history log
```

## Important Implementation Decisions
1. **No global auth guard** — Guards are per-controller. Every controller has `@UseGuards(JwtAuthGuard, RolesGuard)`. If adding a new controller, always add both guards.
2. **API response envelope** — All backend endpoints return `{ data: T }`. Frontend `apiFetch()` unwraps this automatically.
3. **Sandbox gateway** — In sandbox, frontend routes through Caddy gateway with `?XTransformPort=3001`. In production, set `NEXT_PUBLIC_API_URL`.
4. **No pagination** — All list endpoints return all records. P2 future item.
5. **Pricing snapshots** — ContractUnit records capture unit pricing at contract creation time. Snapshots are immutable.
6. **Approval flow is sequential** — Sales Manager → Finance → Admin. Cannot skip stages.
7. **Test isolation** — Sprint 5+ tests don't reseed. Sprint 1-4 use `tests/helpers/reseed.ts` (direct Prisma connection).

## Important Business Rules
- Only ONE active floor plan per property/floor context
- Reservation→Contract is one-to-one (enforced by `@@unique([reservationId])`)
- Lead→Client is one-to-one (enforced by `@@unique([leadId])`)
- Contract snapshots are immutable after creation
- Payment schedule totals must exactly equal contract grand total
- Only active reservations block unit re-reservation
- Contract activation changes all linked units to "Contracted" status

## How to Run Tests
```bash
cd mini-services/crm-api
bun test              # Run all 302 tests
bun test tests/sprint-1.test.ts   # Run specific suite
```

## What Should NOT Be Changed Casually
- `prisma/schema.prisma` — Model changes affect all modules
- `src/common/auth/` — Auth implementation affects all endpoints
- `src/common/filters/http-exception.filter.ts` — Error response format is a contract
- `tests/helpers/reseed.ts` — Test isolation depends on it
- `src/stores/auth.ts` — Auth flow shared by all frontend pages
- `src/lib/api-client.ts` — API communication pattern shared by all pages

## Current Next Phase
**UAT / Stabilization** — not new feature development.
