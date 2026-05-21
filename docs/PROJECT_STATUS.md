# Project Status — Property CRM MVP

## Roadmap

| Sprint | Name | Status | Tests |
|--------|------|--------|-------|
| 1 | Foundation, Auth & Core Inventory | Done | 66 |
| 1.5 | Inventory Commercial Hardening | Done | 23 |
| 2 | Sales CRM, Leads & Reservations | Done | 61 |
| 3 | Clients, Contracts & Pricing Engine | Done | 61 |
| 4 | Payment Plans & Approval Workflow | Done | 48 |
| 5 | Floor Plans & Dashboards | Done | 43 |
| QA | Product-Level QA & Bug Fixes | Done | 0 new (302 preserved) |
| **Total** | | **MVP Complete** | **302** |

## Current Recommendation
**MVP ready for UAT.**

## Verified Baseline
- **Automated tests:** 302/302 passing (1,121 assertions)
- **Lint:** Clean (0 errors, 0 warnings)
- **Frontend:** Next.js running on port 3000
- **Backend:** NestJS running on port 3001

## QA Bugs Fixed (Post-Sprint-5)

| ID | Severity | Bug | Fix |
|----|----------|-----|-----|
| P0-1 | Release Blocker | `GET /users` endpoint missing — Leads "Assigned To" filter empty | Added `UsersController` to auth module |
| P0-2 | Release Blocker | `POST /contracts/:id/cancel` missing — Cancel button always 404 | Added cancel route to ContractsController |
| P1-1 | Must Fix | Frontend sent `downPayment`, backend expects `downPaymentAmount` — down payment silently ignored | Fixed field name in contract-detail-page.tsx |
| P1-2 | Must Fix | Reservation→Contract inline client creation fields stripped by DTO — feature non-functional | Extended DTO and service for inline client creation |

## Known Remaining Items
See [KNOWN_ISSUES_AND_HARDENING.md](KNOWN_ISSUES_AND_HARDENING.md) for full P2/P3 list.

## What Happens Next
1. **UAT** — Business reviewers validate against [UAT_PLAYBOOK.md](UAT_PLAYBOOK.md)
2. **Feedback capture** — Record bugs, prioritize as Blocker / Important / Polish
3. **Pre-production hardening** — After UAT sign-off, address P2 security/perf items
4. **Production deployment** — Switch to PostgreSQL, configure secrets, set CORS
