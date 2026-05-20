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
- Recounted all API endpoints: 42 public endpoints (16 Sprint 1 + 13 Sprint 2 + 13 Sprint 3)
- Ran full regression: all 4 suites pass with 0 failures

Stage Summary:
- Sprint 1: 66/66 pass
- Sprint 1.5: 23/23 pass
- Sprint 2: 61/61 pass (up from 52/61)
- Sprint 3: 60/60 pass
- Lead conversion does NOT set lead to 'contracted' — status stays unchanged
- Reservation→contract requires explicit clientId or existing lead client; no auto-creation
- Reservation→contract is one-to-one enforced by schema unique constraint and service logic
- 42 total public API endpoints after Sprint 3 (13 new Sprint 3 endpoints)
