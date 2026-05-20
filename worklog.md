---
Task ID: 3-correction
Agent: Sprint 3 Correction & Verification Lead
Task: Focused Sprint 3 correction and verification pass — fix regression, correct reports, verify business rules

Work Log:
- Added POST /auth/reseed endpoint (Admin only) to auth.controller.ts and auth.service.ts
- Added Viewer user (viewer@mallcrm.com / Viewer@123) to seed data
- Fixed seed.ts to avoid duplicate variable declaration (salesMgrPassword)
- Updated all 4 test suites (Sprint 1, 1.5, 2, 3) with top-level beforeAll that calls POST /auth/reseed for test isolation
- Updated Sprint 2 and Sprint 3 test suites to expect viewer login status 200 (viewer is now always seeded)
- Added viewer login test to Sprint 3 test suite
- Verified lead conversion does NOT change lead status (Issue #4)
- Verified reservation→contract requires explicit clientId or existing lead client, no silent auto-creation (Issue #5)
- Verified reservation↔contract is one-to-one via @@unique([reservationId]) on Contract + converted status check (Issue #6)

Work Log (Verification Pass):
- Re-ran all 4 test suites from clean state after server restart
- Confirmed all tests pass with 0 failures in every suite
- Recounted all API endpoints by exhaustive audit of 8 controller files
- Corrected endpoint count: 16 Sprint 1 + 12 Sprint 2 + 13 Sprint 3 + 1 test infra = 42 total
- Previous report's "10 new → 26 total" was incorrect; correct is "13 new Sprint 3 → 41 total (42 with reseed)"
- Previous worklog's "13 Sprint 2" was incorrect; correct Sprint 2 count is 12

Stage Summary:
- Sprint 1: 66/66 pass
- Sprint 1.5: 23/23 pass
- Sprint 2: 61/61 pass
- Sprint 3: 61/61 pass
- Grand total: 211 tests, 0 failures across all sprints

Business Rule Verifications:
- Lead conversion does NOT change lead status — status stays unchanged
- Reservation→contract requires explicit clientId or existing lead client; no auto-creation
- Reservation→contract is one-to-one enforced by @@unique([reservationId]) on Contract model + service-level converted status check
- clientType is a required field in convert-to-client DTO; no silent defaults

Endpoint Counts (corrected):
- Sprint 1: 16 endpoints (auth login+me, malls CRUD 5, floors CRUD 4, units CRUD 5)
- Sprint 2: 12 endpoints (leads CRUD 7, reservations CRUD 5)
- Sprint 3: 13 new endpoints (clients CRUD 5, lead convert 1, contracts CRUD+calculate 6, reservation convert 1)
- Test infrastructure: 1 endpoint (auth reseed)
- Total: 42 endpoints
