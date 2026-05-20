---
Task ID: sprint-4-backend
Agent: Sprint 4 Backend Implementation Lead
Task: Create PaymentSchedules module, Approvals module, and extend Contracts module with submit-for-approval and activate workflows

Work Log:

### Module 1: PaymentSchedules
- Created `src/modules/payment-schedules/dto/generate-schedule.dto.ts` — supports monthly, quarterly, semi_annual, annual, and custom plan types with nested validation
- Created `src/modules/payment-schedules/dto/update-payment-schedule.dto.ts` — paidAmount field with Min(0) validation
- Created `src/modules/payment-schedules/payment-schedules.service.ts`:
  - `getSchedules()` — returns all schedules ordered by installment_number with summary (totalScheduled, totalPaid, totalRemaining)
  - `generateSchedule()` — validates contract status=draft, handles safe replacement of old schedules, supports all 5 plan types with proper rounding (round2), validates custom installment totals within 0.01 tolerance, creates down_payment row (installmentNumber=0) and installment rows
  - `updatePaidAmount()` — validates contract is approved/active, auto-updates status (pending/partially_paid/paid), sets paidAt on full payment
- Created `src/modules/payment-schedules/payment-schedules.controller.ts`:
  - `GET /contracts/:id/payment-schedule` — any authenticated role
  - `POST /contracts/:id/payment-schedule/generate` — Admin, Sales, Sales Manager
  - `PATCH /contracts/payment-schedules/:id` — Admin, Finance only
- Created `src/modules/payment-schedules/payment-schedules.module.ts`

### Module 2: Contract Submit for Approval
- Added `POST /contracts/:id/submit-for-approval` endpoint to contracts.controller.ts (Admin, Sales, Sales Manager)
- Added `submitForApproval()` to contracts.service.ts:
  - Validates contract is draft, has payment schedules, schedule total matches grandTotal (0.01 tolerance)
  - Deletes old approvals for resubmission support
  - Sets contract.status = pending_approval
  - Creates 3 approval stages: sales_manager (pending), finance (waiting), management_admin (waiting)
  - All in a transaction

### Module 3: Approvals
- Created `src/modules/approvals/dto/approval-action.dto.ts` — optional comment field
- Created `src/modules/approvals/approvals.service.ts`:
  - `createApprovalChain()` — helper for creating 3-stage approval chain
  - `getPendingApprovals(userRole)` — role-filtered pending approvals with contract and client info
  - `getContractApprovals(contractId)` — all approvals for a contract ordered by createdAt asc
  - `approve()` — validates pending status + role match, sequential stage activation in transaction
  - `reject()` — validates pending + role match, sets contract to cancelled
  - `returnForEdit()` — validates pending + role match, sets contract back to draft
- Created `src/modules/approvals/approvals.controller.ts`:
  - `GET /approvals/pending` — Admin, Sales Manager, Finance (uses req.user.role for filtering)
  - `GET /approvals/contracts/:id/approvals` — any authenticated role
  - `POST /approvals/:id/approve` — stage-specific role only
  - `POST /approvals/:id/reject` — stage-specific role only
  - `POST /approvals/:id/return-for-edit` — stage-specific role only
- Created `src/modules/approvals/approvals.module.ts`

### Module 4: Contract Activation
- Added `POST /contracts/:id/activate` endpoint to contracts.controller.ts (Admin only)
- Added `activate()` to contracts.service.ts:
  - Validates contract is approved, has payment schedules
  - Transaction: sets contract.status = active, updates all linked units to "Contracted"

### Updates to existing files:
- `create-contract.dto.ts` — status @IsIn updated to include pending_approval, approved, active
- `update-contract.dto.ts` — status @IsIn updated to include pending_approval, approved, active
- `contracts.service.ts` — update() method enforces status transition rules (draft→cancelled only via PATCH)
- `contracts.service.ts` — constructor now injects ApprovalsService
- `contracts.module.ts` — imports ApprovalsModule
- `app.module.ts` — imports PaymentSchedulesModule and ApprovalsModule

### Verification:
- Ran `bun run prisma:push` — schema in sync
- Ran `bun --hot index.ts` — all modules initialized successfully, all routes mapped:
  - 10 new routes registered (3 payment-schedule, 5 approvals, 2 contract workflow)
  - Pre-existing TS errors (unrelated to this sprint) confirmed

Stage Summary:
- All 4 modules implemented successfully
- 10 new API endpoints added
- All responses follow `{ data: T }` pattern
- All errors use NestJS exceptions (NotFoundException, BadRequestException, ForbiddenException)
- All monetary calculations use `Math.round(x * 100) / 100`
- Role-based access control enforced at controller and service levels
- Transactions used for data consistency (submit-for-approval, activate, approve, reject, return-for-edit)
