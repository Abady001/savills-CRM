# Testing Guide — Property CRM

## Current Validated Baseline

| Suite | File | Tests | Sprint |
|-------|------|-------|--------|
| Sprint 1 | `tests/api.integration.test.ts` | 66 | Foundation, Auth, Properties, Floors, Units |
| Sprint 1.5 | `tests/sprint-1.5.test.ts` | 23 | Unit Search, Marketing %, Insurance |
| Sprint 2 | `tests/sprint-2.test.ts` | 61 | Leads, Interests, Reservations, RBAC |
| Sprint 3 | `tests/sprint-3.test.ts` | 61 | Clients, Contracts, Pricing, Snapshots, Conversion |
| Sprint 4 | `tests/sprint-4.test.ts` | 48 | Payment Schedules, Approvals, Activation |
| Sprint 5 | `tests/sprint-5.test.ts` | 43 | Floor Plans, Dashboard, Plan-Based Selection |
| **Total** | **6 files** | **302** | **1,121 assertions** |

## Running Tests

All tests run from the backend directory:

```bash
cd mini-services/crm-api

# Run all 302 tests
bun test

# Run a specific suite
bun test tests/sprint-4.test.ts
bun test tests/sprint-5.test.ts

# Run with verbose output
bun test --verbose
```

## Prerequisites

The NestJS backend **must be running** on port 3001 before executing tests. Tests connect to the live API via HTTP (not direct Prisma).

```bash
cd mini-services/crm-api
bun run dev &
sleep 3
bun test
```

## Test Architecture

### Test Isolation
- **Sprint 1–4 tests:** Call `reseedDatabase()` from `tests/helpers/reseed.ts` in `beforeAll()`. This connects directly to the SQLite database via Prisma and recreates all seed data. Tests then run against a clean, predictable dataset.
- **Sprint 5 tests:** Do NOT reseed. They only CREATE floor plans (cleaned up in `afterAll()`) and READ existing seed data. If seed data is corrupted, re-run Sprint 1–4 tests first.

### Helper: `tests/helpers/reseed.ts`
Direct Prisma connection utility that:
1. Creates a new PrismaClient with the CRM_DATABASE_URL
2. Deletes all data (respecting FK order)
3. Runs the full seed script (users, properties, floors, units, leads, reservations, clients, contracts)
4. Disconnects

### Suite Structure
Each test file follows this pattern:
1. `beforeAll` — Login all 5 users, discover seed data IDs
2. Describe blocks for each feature area
3. `afterAll` — Cleanup any created test data

### Assertions
All tests use `expect()` from `bun:test`. Currently 1,121 total assertions across all suites.

## Test Conventions

- HTTP assertions check status codes first, then response data
- Positive-path tests assert specific field values
- Negative-path tests assert error status (400, 403, 404, 409)
- RBAC tests verify both allowed (200/201) and denied (403) outcomes
- Business rule tests verify data state after mutations

## Identifying Regressions

Run the full suite and check the summary line:

```
Ran 302 tests across 6 files. [5.65s]
```

- If count changes: A test was added, removed, or renamed
- If failures appear: Compare the failing test name against the sprint it belongs to
- If a test becomes flaky: Check if seed data assumptions were violated by a previous test

## Rules

1. **Do NOT weaken tests** to force them green. If a test fails, investigate the root cause.
2. **Do NOT remove tests** without understanding what they verify.
3. **Do NOT change seed data** structure — Sprint 1–4 tests depend on specific seed IDs and values.
4. **Do NOT skip tests** — All 302 must pass for any commit.
5. New bugs found during QA should get new tests that assert the correct behavior.

## Minimum Verification Checklist Before Committing

- [ ] `bun test` passes with 302/302 (0 failures)
- [ ] `bun run lint` passes (from project root)
- [ ] Backend starts without errors
- [ ] Frontend starts without errors
- [ ] Login works with at least Admin role
- [ ] Dashboard loads (requires auth)
- [ ] No new `console.error` or unhandled rejection in dev logs
