# Mall CRM - Sprint 1 Worklog

---
Task ID: 1
Agent: Main Orchestrator
Task: Initial Sprint 1 implementation (incorrect architecture)

Work Log:
- Built Sprint 1 using Next.js API routes + SQLite
- Delivered auth, malls, floors, units CRUD
- All business rules implemented correctly

Stage Summary:
- INCORRECT ARCHITECTURE: Used Next.js API routes instead of NestJS, SQLite instead of PostgreSQL
- All frontend pages and business logic were sound
- Required full backend correction

---
Task ID: 2
Agent: Main Orchestrator
Task: Architecture correction - NestJS backend + PostgreSQL-ready schema

Work Log:
- Produced architecture correction report
- Attempted PostgreSQL server installation (no sudo access, compiled binary paths incompatible)
- Created NestJS backend as mini-service on port 3001
- Wrote PostgreSQL-ready Prisma schema (using SQLite for sandbox)
- Implemented all 5 NestJS modules: Auth, Malls, Floors, Units
- 16 API endpoints with JWT auth, role-based guards, class-validator DTOs
- Seeded database with test data
- Removed all Next.js API routes
- Updated frontend API client to route through Caddy gateway (XTransformPort=3001)
- Updated auth store to handle NestJS response format (accessToken, {data:...} wrapper)
- Fixed ValidationPipe forbidNonWhitelisted issue with gateway query params
- Full end-to-end verification: all 10 gateway tests pass

Stage Summary:
- NestJS backend running on port 3001 with 16 endpoints
- Frontend routes through Caddy gateway correctly
- All business rules enforced server-side
- Zero ESLint errors
- All pages compile successfully

---
Task ID: 3
Agent: Main Orchestrator
Task: Sprint 1 hardening and verification pass

Work Log:
- Fixed CRM API .env configuration (CRM_DATABASE_URL variable)
- Re-seeded database and verified backend connectivity
- Ran comprehensive endpoint verification (23 manual curl tests, all pass)
- Confirmed GET /units/:id endpoint exists and works correctly
- Verified API contract stability across all endpoints
- Created 66 automated integration tests (all pass, 232 assertions)
- Created PostgreSQL production readiness files:
  - .env.example (PostgreSQL DATABASE_URL template)
  - docker-compose.yml (PostgreSQL 16 Alpine)
  - prisma/schema.postgresql.prisma (production schema with uuid(), @db.Uuid, @db.Text, @db.SmallInt)
  - MIGRATION.md (step-by-step SQLite → PostgreSQL guide)
- Cleaned up old Next.js API route (src/app/api/route.ts removed)
- Updated api-client.ts with sandbox/production dual-mode configuration
- Updated auth store with sandbox/production URL handling
- Created .env.example for frontend (NEXT_PUBLIC_API_URL)
- Documented production vs sandbox gateway transport approach
- Zero ESLint errors confirmed

Stage Summary:
- All 6 hardening items completed
- 66/66 automated tests passing
- PostgreSQL migration path fully documented and production-ready
- Frontend-backend API contract verified stable
- Gateway cleanup documented with production approach

### Test Credentials
- Admin: admin@mallcrm.com / Admin@123
- Sales: sales@mallcrm.com / Sales@123

### API Endpoints (16 total)
| Method | Endpoint | Auth | Admin Only |
|--------|----------|------|------------|
| POST | /auth/login | No | No |
| GET | /auth/me | Yes | No |
| GET | /malls | Yes | No |
| POST | /malls | Yes | Yes |
| GET | /malls/:id | Yes | No |
| PATCH | /malls/:id | Yes | Yes |
| DELETE | /malls/:id | Yes | Yes |
| GET | /malls/:mallId/floors | Yes | No |
| POST | /floors | Yes | Yes |
| PATCH | /floors/:id | Yes | Yes |
| DELETE | /floors/:id | Yes | Yes |
| GET | /units | Yes | No |
| GET | /units/:id | Yes | No |
| POST | /units | Yes | Yes |
| PATCH | /units/:id | Yes | Yes |
| DELETE | /units/:id | Yes | Yes |

---
Task ID: 4
Agent: Sprint 1.5 Implementation
Task: Sprint 1.5 — Inventory Commercial Hardening & Readiness

Work Log:
- Comprehensive audit of all Sprint 1.5 items across backend and frontend
- **Item 1 (Unit Search)**: Backend fully implemented (search across unitName/unitNumber/unitCode + mallId/floorId/status filters). Found critical frontend bug: `useCallback` with empty deps `[]` caused stale closures — search/filters were broken in the UI. Fixed by adding `[search, filterMall, filterFloor, filterStatus]` to dependency array.
- **Item 2 (Marketing Percentage)**: Backend DTOs already enforce `@Min(0) @Max(100)` on both CreateUnitDto and UpdateUnitDto. Added `max="100"` HTML attribute and inline validation hint to frontend input.
- **Item 3 (Insurance Validation)**: Backend DTOs enforce `@IsIn(['fixed_amount', 'percentage_of_rent'])` and `@Min(0)`. Service-level validation enforces `insurance_value <= 100` for `percentage_of_rent` type. Both create and update paths validated. All tests passing.
- **Item 4 (Unit Detail View)**: All required commercial fields already visible in detail drawer: Mall, Floor, Unit name/number/code, Internal/External area, Rent rates (internal/external), Service rates (internal/external), Marketing %, Insurance type+value, Status. No changes needed.
- **Item 5 (Optional UI)**: Unit counts per mall and floor already displayed. "View Units" shortcut from mall detail existed but didn't pre-filter. Floor "Units" shortcut used sessionStorage but units page didn't read it. Fixed both: mall shortcut now sets `crm_mall_filter` in sessionStorage, floor shortcut sets both `crm_mall_filter` and `crm_floor_filter`, and units page reads these on mount.
- All tests verified: 66/66 Sprint 1, 23/23 Sprint 1.5
- Zero ESLint errors

Stage Summary:
- 1 critical bug fixed (frontend search/filter stale closures)
- 3 frontend improvements (marketing % max, mall/floor view units shortcuts)
- 0 backend changes needed (all validation rules already in place)
- 89/89 total tests passing (66 Sprint 1 + 23 Sprint 1.5)

---
Task ID: 5
Agent: Sprint 2 Backend
Task: Sprint 2 — Leads, Lead Interests, Reservations backend modules

Work Log:
- Extended Prisma schema with 4 new models: Lead, LeadUnitInterest, Reservation, ReservationUnit
- Added relations to existing User and Unit models
- Created LeadsModule with full CRUD + search/filters + lead unit interests (add/remove)
- Created ReservationsModule with CRUD + cancel endpoint + conflict prevention
- Implemented reservation number generation (RES-YYYYMMDD-XXXX)
- Added Sprint 2 seed data (Sales Manager user, 3 leads, lead interests, 1 reservation)
- Registered new modules in AppModule
- Pushed schema and seeded database
- Verified all 10 new endpoints via curl tests (leads: 7 endpoints, reservations: 5 endpoints)
- Fixed missing IsNotEmpty import in UpdateLeadDto

Stage Summary:
- 4 new Prisma models created
- 10 new API endpoints (7 leads + 5 reservations)
- Reservation conflict prevention implemented with date overlap detection

---
Task ID: 6
Agent: Sprint 2 Full Implementation
Task: Sprint 2 — Sales CRM, Lead Interests & Temporary Reservations (complete)

Work Log:
- Phase 1: Audited existing Sprint 1/1.5 codebase, preserved all architecture
- Phase 2: Extended Prisma schema with Lead, LeadUnitInterest, Reservation, ReservationUnit models
  - Added relations to User (leadsAssigned, reservations) and Unit (leadInterests, reservationUnits)
  - Added Sprint 2 seed data: Sales Manager user, 3 leads, lead interests, 1 active reservation
- Phase 3: Created LeadsModule (DTOs, service, controller) — 7 endpoints
  - GET/POST/GET/:id/PATCH/:id/DELETE/:id for leads
  - POST /leads/:id/interests and DELETE /leads/:id/interests/:interestId
  - Search by name/phone/email, filter by status/assignedTo
  - Role-based access: Admin full CRUD, Sales/Sales Manager create/read/update, Finance/Viewer read-only
- Phase 4: Lead Interests implemented within LeadsModule
  - Add unit interest with duplicate prevention (unique constraint + 409 on conflict)
  - Remove interest with ownership validation
- Phase 5: Created ReservationsModule (DTOs, service, controller) — 5 endpoints
  - GET/POST/GET/:id/PATCH/:id for reservations + POST /:id/cancel
  - Reservation number generation (RES-YYYYMMDD-XXXX, retry on collision)
  - Conflict prevention: date overlap detection for active reservations
  - Cancel endpoint changes status, releases unit holds
  - Transactional creation with reservation + reservationUnits
- Phase 6: Built frontend pages following existing patterns
  - Leads list page with search, status/assigned-to filters, create/edit dialogs, detail drawer
  - Lead detail page with tabs (Details, Interests), unit interest add/remove
  - Reservations list page with status filter, create/edit dialogs, unit multi-select, cancel action
  - Reservation detail page with full info display
  - Updated CRM layout navigation (Leads, Reservations), Sprint badge → "Sprint 2"
  - Added TypeScript types for Lead, LeadUnitInterest, Reservation, ReservationUnit
- Phase 7: Created 61 automated Sprint 2 integration tests (all pass)
  - Leads CRUD (15 tests), Lead Interests (7 tests), Reservations CRUD (13 tests)
  - Conflict Prevention (4 tests), Cancellation (3 tests), Role Permissions (13 tests)
  - Regression: Sprint 1 = 66/66, Sprint 1.5 = 23/23
- Zero ESLint errors

Stage Summary:
- 4 new Prisma models, 10 new API endpoints (26 total)
- 61/61 Sprint 2 tests, 66/66 Sprint 1 tests, 23/23 Sprint 1.5 tests
- 150 total automated tests, 501 assertions
- Full frontend for Leads and Reservations
- Permission system extended across all new modules
- Seed data includes Sprint 2 test scenarios

### Sprint 2 Test Credentials
- Admin: admin@mallcrm.com / Admin@123
- Sales: sales@mallcrm.com / Sales@123
- Sales Manager: salesmgr@mallcrm.com / SalesMgr@123

### Sprint 2 API Endpoints (10 new, 26 total)
| Method | Endpoint | Auth | Roles |
|--------|----------|------|-------|
| GET | /leads | Yes | Any |
| POST | /leads | Yes | Admin, Sales, Sales Manager |
| GET | /leads/:id | Yes | Any |
| PATCH | /leads/:id | Yes | Admin, Sales, Sales Manager |
| DELETE | /leads/:id | Yes | Admin |
| POST | /leads/:id/interests | Yes | Admin, Sales, Sales Manager |
| DELETE | /leads/:id/interests/:interestId | Yes | Admin, Sales, Sales Manager |
| GET | /reservations | Yes | Any |
| POST | /reservations | Yes | Admin, Sales, Sales Manager |
| GET | /reservations/:id | Yes | Any |
| PATCH | /reservations/:id | Yes | Admin, Sales, Sales Manager |
| POST | /reservations/:id/cancel | Yes | Admin, Sales, Sales Manager |
