# Known Issues and Hardening — Property CRM

This document tracks non-blocking items identified during the MVP QA audit. None of these are release blockers for UAT.

## P2 — Fix if Low Effort

| ID | Issue | Area | Description |
|----|-------|------|-------------|
| P2-1 | No Next.js route boundaries | Frontend | No `loading.tsx`, `error.tsx`, or `not-found.tsx` pages. Default Next.js pages shown instead of branded ones. |
| P2-2 | No input debounce | Frontend | Search inputs on Leads, Reservations, Units, Clients fire API call on every keystroke. |
| P2-3 | No pagination | Backend + Frontend | All list endpoints return all records. No `page`/`limit` parameters. |
| P2-4 | Stale "Sprint 5" badge | UI | CRM layout header shows "Sprint 5" badge. Should be removed for production. |
| P2-5 | Unused files | Code cleanup | `src/lib/db.ts`, `src/hooks/use-toast.ts`, `src/hooks/use-mobile.ts` are unused dead code. |
| P2-6 | Client contracts deep links | UX | Client detail Contracts tab shows count but no direct links to individual contracts. |
| P2-7 | Approvals silent error | Error handling | Approvals page catches fetch errors silently with no user feedback. |
| P2-8 | Hardcoded JWT secret fallback | Security | `JWT_SECRET` falls back to `'crm-super-secret-jwt-key-change-in-production'` if env var missing. |
| P2-9 | No login rate limiting | Security | No brute-force protection on `/auth/login`. |
| P2-10 | Dead PricingModule | Code cleanup | `src/modules/pricing/pricing.module.ts` exists but is not imported in `app.module.ts`. The `PricingService` is imported directly by `ContractsModule`. |
| P2-11 | UploadModule empty | Code cleanup | `common/upload/upload.module.ts` is registered in `app.module.ts` but has no controller or service. |

## P3 — Future Enhancements

| ID | Issue | Description |
|----|-------|-------------|
| P3-1 | Global APP_GUARD | Add global JWT guard so unauthenticated endpoints fail by default instead of requiring per-controller guards. |
| P3-2 | Swagger/OpenAPI | Add `@nestjs/swagger` for auto-generated API documentation. |
| P3-3 | Breadcrumb navigation | Add breadcrumb trails on detail pages (e.g., "Properties > Central Plaza > Details"). |
| P3-4 | Dark mode toggle | Add UI toggle for dark mode (classes exist but no toggle). |
| P3-5 | Prisma role enum | Change `User.role` from raw `String` to a Prisma enum for database-level constraint. |
| P3-6 | Production CORS | Restrict CORS origin from `*` to specific domains. |
| P3-7 | API pagination | Add `page`, `limit`, `skip` parameters to all list endpoints. |
| P3-8 | Search debounce | Add 300ms debounce to search inputs using `useDebouncedValue` or similar. |

## Pre-Production Hardening Candidates

After UAT sign-off, these items should be addressed before production deployment:

1. **P2-8**: Remove JWT secret fallback — require `JWT_SECRET` env var
2. **P2-9**: Add rate limiting on login (e.g., `@nestjs/throttler`)
3. **P3-6**: Configure CORS for production domains
4. **Switch to PostgreSQL**: Change Prisma provider, update ID generation
5. **P3-1**: Add global APP_GUARD for defense-in-depth auth
6. **P2-1**: Add `loading.tsx` and `error.tsx` route boundaries
7. **P2-5/P2-10/P2-11**: Remove dead code and empty modules
