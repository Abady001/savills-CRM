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
