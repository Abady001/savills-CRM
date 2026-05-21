# Repository Map — Property CRM

Quick navigation guide for the codebase.

## Project Root

```
/                           ← Next.js 16 project root (frontend)
├── package.json            ← Frontend scripts: dev, lint, db:* 
├── tailwind.config.ts      ← Tailwind CSS 4 config
├── tsconfig.json           ← TypeScript config
├── next.config.ts          ← Next.js config
├── CLAUDE.md               ← AI agent orientation
├── README.md               ← Project overview
├── worklog.md              ← Development history
└── docs/                   ← All documentation
```

## Frontend — `src/`

```
src/
├── app/
│   ├── layout.tsx                     ← Root layout (fonts, Toaster)
│   ├── page.tsx                       ← Root redirect (/ → /properties or /login)
│   ├── (auth)/login/
│   │   ├── page.tsx                   ← Login route entry
│   │   └── login-card.tsx             ← Login form component
│   └── (crm)/
│       ├── layout.tsx                 ← CRM root layout
│       ├── crm-layout.tsx             ← Sidebar nav, auth guard, user header
│       ├── dashboard/
│       │   ├── page.tsx               ← Route entry
│       │   └── dashboard-page.tsx      ← KPIs, occupancy, dues, approvals
│       ├── properties/
│       │   ├── page.tsx               ← Route entry
│       │   ├── properties-page.tsx          ← Property list with CRUD dialogs
│       │   └── [id]/property-detail-page.tsx ← Property detail with floors tab
│       ├── units/
│       │   ├── page.tsx               ← Route entry
│       │   └── units-page.tsx          ← Unit table with CRUD
│       ├── floor-plans/
│       │   ├── page.tsx               ← Route entry
│       │   ├── floor-plans-page.tsx   ← Plan list with filters
│       │   └── [id]/floor-plan-detail-page.tsx ← Plan viewer with overlays
│       ├── leads/
│       │   ├── page.tsx               ← Route entry
│       │   ├── leads-page.tsx          ← Lead table with CRUD
│       │   └── [id]/lead-detail-page.tsx ← Lead detail, interests, conversion
│       ├── reservations/
│       │   ├── page.tsx               ← Route entry
│       │   ├── reservations-page.tsx  ← Reservation list + plan-based selector
│       │   └── [id]/reservation-detail-page.tsx ← Cancel, convert to contract
│       ├── clients/
│       │   ├── page.tsx               ← Route entry
│       │   ├── clients-page.tsx       ← Client table with CRUD
│       │   └── [id]/client-detail-page.tsx ← Client detail, contracts tab
│       ├── contracts/
│       │   ├── page.tsx               ← Route entry
│       │   ├── contracts-page.tsx     ← 4-step wizard + plan-based selector
│       │   └── [id]/contract-detail-page.tsx ← Payment schedule, approvals, activate
│       └── approvals/
│           ├── page.tsx               ← Route entry
│           └── approvals-page.tsx     ← Pending approvals with actions
├── components/
│   ├── floor-plan-unit-selector.tsx   ← Reusable plan-based unit picker
│   └── ui/                            ← 50+ shadcn/ui components
├── lib/
│   ├── api-client.ts                  ← API fetch with sandbox gateway
│   └── db.ts                          ← Unused (leftover)
├── stores/
│   └── auth.ts                        ← Zustand auth store
├── hooks/
│   ├── use-toast.ts                   ← Unused (shadcn default)
│   └── use-mobile.ts                  ← Unused
└── types/
    └── index.ts                       ← All TypeScript types, enums, colors
```

## Backend — `mini-services/crm-api/`

```
mini-services/crm-api/
├── index.ts                   ← NestJS bootstrap (port 3001)
├── package.json               ← Scripts: dev, test, seed, prisma:*
├── .env                       ← CRM_DATABASE_URL, JWT_SECRET, PORT
├── src/
│   ├── app.module.ts          ← Module registration (14 modules)
│   ├── common/
│   │   ├── auth/
│   │   │   ├── auth.module.ts
│   │   │   ├── auth.controller.ts  ← Login, /me, /users endpoints
│   │   │   ├── auth.service.ts     ← JWT validation, login, profile
│   │   │   ├── jwt.strategy.ts     ← Passport JWT strategy
│   │   │   ├── jwt-auth.guard.ts   ← JWT guard
│   │   │   ├── roles.guard.ts      ← Role-based access guard
│   │   │   ├── roles.decorator.ts  ← @Roles() decorator
│   │   │   └── types.ts            ← Role type definition
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts ← Standardized error responses
│   │   ├── prisma/
│   │   │   ├── prisma.module.ts     ← @Global Prisma module
│   │   │   └── prisma.service.ts    ← PrismaService wrapper
│   │   └── upload/
│   │       └── upload.module.ts     ← Empty placeholder
│   └── modules/
│       ├── properties/               ← Property CRUD (5 endpoints)
│       ├── floors/              ← Floor CRUD (4 endpoints)
│       ├── units/               ← Unit CRUD, search (5 endpoints)
│       ├── leads/               ← Lead CRUD, interests, conversion (8 endpoints)
│       ├── reservations/        ← Reservation CRUD, cancel, conversion (6 endpoints)
│       ├── clients/             ← Client CRUD (5 endpoints)
│       ├── contracts/           ← Contract CRUD, pricing, submit, activate (10 endpoints)
│       ├── payment-schedules/   ← Generate, read, update (3 endpoints + 1 alias)
│       ├── approvals/           ← Sequential approval (5 endpoints)
│       ├── floor-plans/         ← Floor plan CRUD, mappings (8 endpoints)
│       ├── dashboard/           ← KPIs, occupancy, dues, approvals (4 endpoints)
│       └── pricing/             ← Pricing service (not imported in app.module)
├── prisma/
│   ├── schema.prisma            ← 15 models, all constraints
│   ├── seed.ts                  ← Seed data (users, properties, units, leads, etc.)
│   └── dev.db                   ← SQLite database file
└── tests/
    ├── api.integration.test.ts  ← Sprint 1 (66 tests)
    ├── sprint-1.5.test.ts       ← Sprint 1.5 (23 tests)
    ├── sprint-2.test.ts         ← Sprint 2 (61 tests)
    ├── sprint-3.test.ts         ← Sprint 3 (61 tests)
    ├── sprint-4.test.ts         ← Sprint 4 (48 tests)
    ├── sprint-5.test.ts         ← Sprint 5 (43 tests)
    └── helpers/
        └── reseed.ts            ← Direct Prisma reseed for test isolation
```

## Key Files Quick Reference

| What | Where |
|------|-------|
| API fetch helper | `src/lib/api-client.ts` |
| Auth state store | `src/stores/auth.ts` |
| All TypeScript types | `src/types/index.ts` |
| Floor plan unit selector | `src/components/floor-plan-unit-selector.tsx` |
| Database schema | `mini-services/crm-api/prisma/schema.prisma` |
| Seed data script | `mini-services/crm-api/prisma/seed.ts` |
| Test isolation helper | `mini-services/crm-api/tests/helpers/reseed.ts` |
| NestJS entry point | `mini-services/crm-api/index.ts` |
| Module registration | `mini-services/crm-api/src/app.module.ts` |
| Error filter | `mini-services/crm-api/src/common/filters/http-exception.filter.ts` |
| JWT configuration | `mini-services/crm-api/src/common/auth/auth.module.ts` |
