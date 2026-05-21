# Business Workflow Audit Report — Property CRM

**Date:** 2026-05-20
**Auditor:** Senior Full-Stack SaaS Architect
**Scope:** All 13 business workflows per BUSINESS_WORKFLOWS.md
**Baseline:** 319 tests passing, lint clean, Sprint 1/1.5 accepted

---

## Compliance Matrix

| # | Workflow | Requirement | Backend Status | Frontend Status | Tests | Verdict | Notes |
|---|----------|-------------|----------------|-----------------|-------|---------|-------|
| 1 | Inventory Setup | Property code globally unique | PASS | PASS | PASS | **PASS** | `@@unique` on code, DTO + service validation |
| 1 | Inventory Setup | Floor number unique per property | PASS | PASS | PASS | **PASS** | `@@unique([propertyId, floorNumber])` |
| 1 | Inventory Setup | Unit code unique per property | PASS | PASS | PASS | **PASS** | `@@unique([propertyId, unitCode])` |
| 1 | Inventory Setup | Marketing % 0-100 | PASS | PASS | PASS | **PASS** | DTO `@Min(0) @Max(100)`, service validation |
| 1 | Inventory Setup | Insurance type/percentage validation | **FAIL** | PASS | PASS | **FAIL** | Schema default `"Fixed value"` vs code `'fixed_amount'` mismatch. **P0** |
| 2 | Lead Management | Name/phone required | PASS | PASS | PASS | **PASS** | DTO `@IsNotEmpty()` |
| 2 | Lead Management | Status lifecycle | PASS | PASS | PASS | **PASS** | All 6 statuses in DTO + UI |
| 2 | Lead Management | Unit interest uniqueness | PASS | PASS | PASS | **PASS** | `@@unique([leadId, unitId])`, 409 on dup |
| 3 | Lead → Client | One-to-one conversion | PASS | PASS | PASS | **PASS** | `@@unique([leadId])` on Client |
| 3 | Lead → Client | Duplicate conversion blocked 409 | PASS | PASS | PASS | **PASS** | ConflictException |
| 3 | Lead → Client | Lead status NOT changed on conversion | PASS | **FAIL** | PASS | **FAIL** | Backend correct. UI dialog says "status will change to Contracted" — misleading. **P1** |
| 4 | Reservations | Number format RES-YYYYMMDD-NNNN | PASS | PASS | PASS | **PASS** | Auto-generated correctly |
| 4 | Reservations | Active overlap conflict rules | PASS | PASS | PASS | **PASS** | Only `status: 'active'` checked |
| 4 | Reservations | Cancellation behavior | **FAIL** | PASS | PARTIAL | **FAIL** | Can cancel converted/expired reservations. Unit status not updated to Available. **P0** |
| 4 | Reservations | Already cancelled → 400 | PASS | PASS | PASS | **PASS** | Guard exists but incomplete |
| 5 | Direct Contract | Pricing preview endpoint | PASS | PASS | PASS | **PASS** | `POST /contracts/calculate` |
| 5 | Direct Contract | Number format CTR-YYYYMMDD-NNNN | PASS | PASS | PASS | **PASS** | Auto-generated correctly |
| 5 | Direct Contract | Snapshot immutability | PASS | N/A | PASS | **PASS** | ContractUnit has no update endpoint |
| 5 | Direct Contract | Pricing formula correct | **FAIL** | PASS | PASS | **FAIL** | Insurance type mismatch causes wrong pricing for default units. **P0** |
| 5 | Direct Contract | CreateContractDto status restriction | **FAIL** | PASS | PARTIAL | **FAIL** | DTO allows `'active'` and `'approved'` — bypasses approval workflow. **P0** |
| 6 | Res → Contract | Client resolution priority | PASS | PASS | PARTIAL | **PASS** | Explicit → inline → existing. Missing tests for inline/existing paths. |
| 6 | Res → Contract | Only active reservation can convert | PASS | PASS | PARTIAL | **PASS** | Backend checks cancelled/converted/expired. Missing expired test. |
| 6 | Res → Contract | Reservation marked converted | PASS | PASS | PASS | **PASS** | Status set to 'converted' |
| 7 | Payment Schedule | Draft-only generation | PASS | PASS | PARTIAL | **PASS** | Only draft contracts allowed |
| 7 | Payment Schedule | Plan types supported | PASS | PASS | PASS | **PASS** | All 5 types |
| 7 | Payment Schedule | Down payment validation | PASS | PASS | PASS | **PASS** | Cannot exceed grand total |
| 7 | Payment Schedule | Custom schedule total validation | PASS | PASS | PASS | **PASS** | Tolerance 0.01 |
| 7 | Payment Schedule | Rounding and last installment | PASS | N/A | PASS | **PASS** | `round2()`, last absorbs diff |
| 7 | Payment Schedule | No regeneration after submission | PASS | PASS | PASS | **PASS** | Only draft allowed |
| 8 | Approvals | Submit requires schedule | PASS | PASS | PASS | **PASS** | Checks scheduleCount > 0 |
| 8 | Approvals | SM → Finance → Admin sequence | PASS | PASS | PASS | **PASS** | Sequential 'waiting' → 'pending' flow |
| 8 | Approvals | Only pending stage can act | PASS | PASS | PASS | **PASS** | Status check before action |
| 8 | Approvals | Reject cancels contract | PASS | PASS | PASS | **PASS** | Contract status → 'cancelled' |
| 8 | Approvals | Return-for-edit reverts to draft | PASS | PASS | PASS | **PASS** | Contract status → 'draft' |
| 8 | Approvals | Resubmission creates new chain | PASS | PASS | PASS | **PASS** | Old approvals preserved |
| 8 | Approvals | Final approval → approved | PASS | PASS | PASS | **PASS** | All 3 stages → 'approved' |
| 8 | Approvals | Double-submit guard | PASS | N/A | PASS | **PASS** | 400 if already submitted |
| 9 | Activation | Admin only | PASS | PASS | PASS | **PASS** | `@Roles('Admin')` + UI gating |
| 9 | Activation | Approved-only activation | PASS | PASS | PASS | **PASS** | Status check |
| 9 | Activation | Units become Contracted | PASS | PASS | PASS | **PASS** | Bulk unit update |
| 9 | Activation | 403/400 rules | PASS | PASS | PASS | **PASS** | Non-admin 403, non-approved 400 |
| 10 | Payment Updates | Finance/Admin only | PASS | PASS | PARTIAL | **PASS** | Backend + UI gated. Missing Viewer/SM tests. |
| 10 | Payment Updates | paidAmount ≤ amount | PASS | PASS | PASS | **PASS** | Validation + 400 |
| 10 | Payment Updates | Status transitions | PASS | PASS | PASS | **PASS** | pending/partially_paid/paid |
| 10 | Payment Updates | paidAt timestamp | PASS | N/A | PASS | **PASS** | Set on full payment |
| 11 | Floor Plans | Versioning per context | PASS | PASS | PASS | **PASS** | Auto-increment |
| 11 | Floor Plans | One active per context | PASS | PASS | PASS | **PASS** | Deactivates previous |
| 11 | Floor Plans | Unit-to-plan mapping constraints | PASS | PASS | PASS | **PASS** | Same property, same floor |
| 11 | Floor Plans | Duplicate mappings blocked | PASS | PASS | PASS | **PASS** | `@@unique([floorPlanId, unitId])` |
| 12 | Plan-Based Selection | Floor plan tab in Res/Contract | N/A | PASS | PASS | **PASS** | Tab switcher with FloorPlanUnitSelector |
| 12 | Plan-Based Selection | Property → Floor → Plan cascade | N/A | PASS | PASS | **PASS** | Three cascading selectors |
| 12 | Plan-Based Selection | Click overlays to select | N/A | PASS | PASS | **PASS** | Toggle logic on overlays |
| 12 | Plan-Based Selection | Selected units populate list | N/A | PASS | PASS | **PASS** | Selected units list below plan |
| 13 | Dashboard | Summary metrics correct | PASS | PARTIAL | PASS | **PARTIAL** | Backend correct. Frontend missing leadCount and contractCount KPIs. **P2** |
| 13 | Dashboard | Occupancy calculation correct | PASS | PASS | PASS | **PASS** | All 5 statuses + rate |
| 13 | Dashboard | Upcoming dues filtering | PASS | PASS | PASS | **PASS** | pending/partially_paid, sorted by date |
| 13 | Dashboard | Pending approvals show stage | PASS | PASS | PASS | **PASS** | Current stage displayed |
| 13 | Dashboard | Property filter | PASS | PASS | PASS | **PASS** | URL-persisted propertyId filter |

---

## Gap Classification

### P0 — Workflow Broken / Unsafe (4 issues)

| ID | Issue | Location | Impact |
|----|-------|----------|--------|
| P0-1 | Insurance type mismatch: schema default `"Fixed value"` vs code `'fixed_amount'` | `schema.prisma:82`, `pricing.service.ts:69`, `reservations.service.ts:468` | **Wrong pricing** for all units created with default insuranceType. Affects contracts, reservations, pricing preview. |
| P0-2 | CreateContractDto allows `'active'` and `'approved'` status | `create-contract.dto.ts:24` | **Bypasses entire approval workflow**. Any user with contract creation access can create active/approved contracts directly. |
| P0-3 | Can cancel converted/expired reservations | `reservations.service.ts:328-359` | **Data integrity risk**. A converted reservation (already linked to a contract) can be cancelled, creating inconsistent state. |
| P0-4 | Unit status not updated on reservation cancel | `reservations.service.ts:337-339` | **Units remain in old status** after reservation cancelled. Business rule says "unit becomes available again" — not implemented. |

### P1 — Partially Implemented / Inaccessible (1 issue)

| ID | Issue | Location | Impact |
|----|-------|----------|--------|
| P1-1 | Lead conversion dialog says "status will change to Contracted" | `lead-detail-page.tsx:535` | **Misleading UI copy**. Users expect lead status to change, but it doesn't per business rules. |

### P2 — Quality/Testing/Documentation Gaps (3 issues)

| ID | Issue | Impact |
|----|-------|--------|
| P2-1 | Dashboard missing leadCount and contractCount KPIs | Dashboard shows activeLeadCount but not total leadCount; activeContractCount as sub-label but not standalone contractCount |
| P2-2 | Missing tests: inline client creation in res→contract conversion | Core business logic path untested |
| P2-3 | Missing tests: Finance/Admin reject and return-for-edit in approvals | Only SM reject/return tested |
