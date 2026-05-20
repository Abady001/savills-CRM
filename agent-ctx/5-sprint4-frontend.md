---
Task ID: 5-sprint4-frontend
Agent: Sprint 4 Frontend Lead
Task: Build Sprint 4 frontend — payment schedules, approval workflow, approvals page

Work Log:
- Updated ContractStatus to include 5 statuses: draft, pending_approval, approved, active, cancelled
- Updated CONTRACT_STATUS_COLORS with all 5 statuses
- Added Sprint 4 types: PaymentSchedule, PaymentScheduleSummary, PaymentScheduleResponse, Approval, PlanType, etc.
- Added PAYMENT_SCHEDULE_STATUS_COLORS, APPROVAL_STATUS_COLORS, APPROVAL_STAGE_LABELS
- Rewrote contract-detail-page.tsx with new sections: Payment Schedule, Approval History
- Added Generate Schedule Dialog with plan type selector, down payment, custom installments
- Added Update Payment Dialog for Finance/Admin users
- Added Submit for Approval button (visible when draft + has schedule + canManage)
- Added Activate Contract button (visible when approved + Admin)
- Updated header action buttons: Cancel only when draft, Delete only when draft + Admin
- Created Approvals page: page.tsx + approvals-page.tsx
- Approvals page shows pending approvals with Approve/Reject/Return for Edit actions
- Role-based visibility on approvals page (Admin sees all, SalesMgr sees sales_manager, Finance sees finance)
- Added Approvals to sidebar navigation with ClipboardCheck icon
- Updated Sprint badge from "Sprint 3" to "Sprint 4"
- Contracts list page filter auto-updates via CONTRACT_STATUSES (now 5 statuses)
- Lint passes with 0 errors
- Dev server running with no issues

Files Changed:
1. src/types/index.ts — Added Sprint 4 types and updated ContractStatus
2. src/app/(crm)/contracts/[id]/contract-detail-page.tsx — Full rewrite with payment schedules + approvals
3. src/app/(crm)/approvals/page.tsx — New file (page wrapper)
4. src/app/(crm)/approvals/approvals-page.tsx — New file (approvals list + actions)
5. src/app/(crm)/crm-layout.tsx — Added Approvals nav item + Sprint 4 badge
