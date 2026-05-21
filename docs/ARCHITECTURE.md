# Architecture — Property CRM

## Overview

Two-service architecture behind a Caddy reverse proxy:

```
Browser → Caddy (port 80/443) → Next.js (port 3000)
                                   ↓ API requests (sandbox: ?XTransformPort=3001)
                                   → NestJS API (port 3001) → SQLite / PostgreSQL
```

## Frontend — Next.js 16 App Router

**Location:** Project root (`/`)
**Port:** 3000
**Entry:** `src/app/layout.tsx`

### Route Groups
- `(auth)/login/` — Public login page
- `(crm)/` — Protected CRM application (9 module pages)
- `/` — Root redirect (→ `/properties` if auth, → `/login` if not)

### State Management
- `src/stores/auth.ts` — Zustand store for auth (JWT token in localStorage)
- `src/lib/api-client.ts` — Centralized API fetch with envelope unwrapping
- `src/types/index.ts` — All TypeScript types, enums, status color maps

### UI Components
- shadcn/ui (New York style) in `src/components/ui/`
- Reusable: `src/components/floor-plan-unit-selector.tsx`

### Styling
- Tailwind CSS 4
- Lucide React icons
- Sonner toast notifications
- Framer Motion animations

## Backend — NestJS REST API

**Location:** `mini-services/crm-api/`
**Port:** 3001
**Entry:** `index.ts` (non-standard NestJS entry — not `src/main.ts`)

### Global Configuration (index.ts)
- `ValidationPipe` with `whitelist: true`, `transform: true`
- `HttpExceptionFilter` — standardized error responses
- CORS: `origin: '*'` (dev), should restrict in production
- Static file serving at `/uploads`

### Authentication
- JWT Strategy (`src/common/auth/jwt.strategy.ts`)
- `JwtAuthGuard` — Per-controller (not global APP_GUARD)
- `RolesGuard` — Reads `@Roles()` decorator, allows all authenticated if no roles set
- No `@Public()` decorator — unprotected endpoints simply have no guards

### API Response Convention
**Success:**
```json
{ "data": <payload> }
```

**Error:**
```json
{ "error": "message", "statusCode": 400, "details": "optional", "timestamp": "...", "path": "/..." }
```

## Database — Prisma

**Schema:** `mini-services/crm-api/prisma/schema.prisma`
**Dev:** SQLite (`file:./prisma/dev.db`)
**Production:** PostgreSQL (switch `provider` and add `@default(uuid())` to IDs)

### 14 Models
User, Property, Floor, Unit, Lead, LeadUnitInterest, Reservation, ReservationUnit, Client, Contract, ContractUnit, ContractPaymentSchedule, Approval, FloorPlan, FloorPlanUnit

### Key Constraints
- `@@unique([propertyId, unitCode])` — Unit code unique per property
- `@@unique([propertyId, floorNumber])` — Floor number unique per property
- `@@unique([leadId])` — One client per lead
- `@@unique([reservationId])` — One contract per reservation
- `@@unique([leadId, unitId])` — No duplicate interests
- `@@unique([floorPlanId, unitId])` — No duplicate mappings

## Backend Modules

| Module | Path | Description |
|--------|------|-------------|
| AuthModule | `common/auth/` | Login, profile, user list |
| UploadModule | `common/upload/` | Empty placeholder |
| PropertiesModule | `modules/properties/` | Property CRUD |
| FloorsModule | `modules/floors/` | Floor CRUD |
| UnitsModule | `modules/units/` | Unit CRUD, search, filters |
| LeadsModule | `modules/leads/` | Lead CRUD, interests, lead→client conversion |
| ReservationsModule | `modules/reservations/` | Reservation CRUD, cancel, res→contract conversion |
| ClientsModule | `modules/clients/` | Client CRUD |
| ContractsModule | `modules/contracts/` | Contract CRUD, pricing, submit, activate, cancel |
| PaymentSchedulesModule | `modules/payment-schedules/` | Generate, read, update paid amounts |
| ApprovalsModule | `modules/approvals/` | Sequential approval workflow |
| FloorPlansModule | `modules/floor-plans/` | Floor plan CRUD, unit mappings |
| DashboardModule | `modules/dashboard/` | Summary KPIs, occupancy, dues, approvals |
| PricingModule | `modules/pricing/` | Pricing service (imported by ContractsModule, not in app.module) |

### Module Dependencies
- All modules depend on `PrismaModule` (@Global)
- `ContractsModule` imports `PricingModule` directly
- `ReservationsModule` depends on `ContractsModule` for conversion
- `PaymentSchedulesModule` depends on `ContractsModule` for grand total
- `ApprovalsModule` depends on `ContractsModule` for contract status
- `DashboardModule` depends on multiple modules for aggregated queries

## Frontend ↔ Backend Communication

1. Frontend calls `apiFetch(path, options)` from `src/lib/api-client.ts`
2. In sandbox: URL becomes `${path}?XTransformPort=3001`
3. In production: URL becomes `${NEXT_PUBLIC_API_URL}${path}`
4. Auth: `Authorization: Bearer <token>` header from localStorage
5. Response: `apiFetch` unwraps `{ data: T }` automatically
6. Errors: Throws `Error` with backend error message string
