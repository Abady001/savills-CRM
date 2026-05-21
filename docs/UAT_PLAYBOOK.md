# UAT Playbook — Property CRM MVP

## Objective
Validate that the Property CRM MVP functions as a coherent product across all implemented business workflows.

## Who Should Test
- Business stakeholders (property operations, leasing managers)
- Product owners
- QA reviewers
- Technical leads

## Test Accounts

| Role | Email | Password | Use For |
|------|-------|----------|---------|
| Admin | admin@propertycrm.com | Admin@123 | Full system access |
| Sales | sales@propertycrm.com | Sales@123 | Day-to-day CRM operations |
| Sales Manager | salesmgr@propertycrm.com | SalesMgr@123 | Sales oversight + approvals |
| Finance | finance@propertycrm.com | Finance@123 | Payment updates + finance approvals |
| Viewer | viewer@propertycrm.com | Viewer@123 | Read-only verification |

## UAT Checklist

### 1. Authentication
- [ ] Login with each of the 5 roles
- [ ] Verify correct role badge displayed
- [ ] Logout works
- [ ] Invalid credentials show error message

### 2. Dashboard (Login as any role)
- [ ] KPI cards display with numbers
- [ ] Occupancy section shows status breakdown
- [ ] Upcoming dues table shows data or "No upcoming dues" empty state
- [ ] Pending approvals shows data or empty state
- [ ] Refresh button reloads data

### 3. Inventory — Properties, Floors, Units (Login as Admin)
- [ ] View properties list
- [ ] Create a new property with required fields
- [ ] Open property detail → add a floor
- [ ] Add units with commercial fields (areas, prices, marketing %, insurance)
- [ ] Search units by code/name
- [ ] Filter units by property, floor, status
- [ ] Try to create duplicate property code → error
- [ ] Try to create unit with negative area → validation error

### 4. Inventory — Read-Only (Login as Viewer/Sales)
- [ ] Can view properties, floors, units
- [ ] Cannot see Create/Edit/Delete buttons

### 5. Leads (Login as Sales)
- [ ] View leads list with search
- [ ] Create a new lead
- [ ] Add unit interest to a lead
- [ ] Filter leads by status
- [ ] Open lead detail → view interests tab

### 6. Lead → Client (Login as Sales)
- [ ] Open a lead → click "Convert to Client"
- [ ] Fill client type → save
- [ ] Verify client appears in Clients list
- [ ] Try duplicate conversion → error

### 7. Reservations (Login as Sales)
- [ ] Create reservation with one unit
- [ ] Verify reservation number generated
- [ ] Try to reserve same unit with overlapping dates → conflict error
- [ ] Cancel reservation → status changes to cancelled
- [ ] Re-reserve the same unit → success

### 8. Contracts — Direct Creation (Login as Sales)
- [ ] Open Contracts → click "New Contract"
- [ ] Step 1: Select client
- [ ] Step 2: Select units → click "Calculate Pricing"
- [ ] Step 3: Set dates → verify duration
- [ ] Step 4: Review and create
- [ ] Open contract detail → verify pricing, units, snapshots

### 9. Reservation → Contract (Login as Sales)
- [ ] Open an active reservation → click "Convert to Contract"
- [ ] Select existing client or create inline → submit
- [ ] Verify reservation status changes to "converted"
- [ ] Verify new contract created with correct units
- [ ] Try converting cancelled reservation → error

### 10. Payment Schedules (Login as Sales → then Finance)
- [ ] Open contract detail → generate monthly schedule
- [ ] Verify schedule rows appear
- [ ] Login as Finance → update paid amount on a row
- [ ] Verify status transitions (pending → partially_paid → paid)
- [ ] Try to overpay → error
- [ ] Login as Sales → try to update payment → 403 error

### 11. Approval Workflow (Multi-Role)
- [ ] Submit draft contract for approval (Sales)
- [ ] Login as Sales Manager → approve sales_manager stage
- [ ] Login as Finance → approve finance stage
- [ ] Login as Admin → approve management_admin stage
- [ ] Verify contract status = "approved"
- [ ] Test rejection flow → contract cancelled
- [ ] Test return-for-edit → contract back to draft, can resubmit

### 12. Contract Activation (Login as Admin)
- [ ] Activate approved contract → status = "active"
- [ ] Verify linked units become "Contracted"
- [ ] Try activating non-approved contract → error
- [ ] Login as Sales → try activate → 403 error

### 13. Floor Plans (Login as Admin)
- [ ] Create a floor plan for a property
- [ ] Create another version → verify version increments
- [ ] Toggle active → verify only one active per context
- [ ] Map units to plan
- [ ] Try mapping unit from different property → error
- [ ] View plan detail with overlays

### 14. Plan-Based Unit Selection (Login as Sales)
- [ ] In reservation creation → switch to "Floor Plan" tab
- [ ] Select active plan → click unit overlay → confirm
- [ ] In contract creation → same flow
- [ ] Verify selected units populate the form

### 15. Permissions Verification
- [ ] Viewer cannot see create/edit/delete buttons anywhere
- [ ] Finance can read leads but cannot create
- [ ] Sales Manager can approve at SM stage only
- [ ] Finance can approve at Finance stage only

## Bug Reporting Format

| Field | Value |
|-------|-------|
| **ID** | UAT-001 |
| **Severity** | Blocker / Important / Polish |
| **Module** | e.g., Contracts, Floor Plans |
| **Steps to Reproduce** | 1. Login as... 2. Navigate to... 3. Click... |
| **Expected** | What should happen |
| **Actual** | What happened |
| **Environment** | Browser, role, data state |

## Sign-Off

| Role | Name | Date | Status |
|------|------|------|--------|
| Product Owner | | | ☐ Pass / ☐ Fail |
| Business Stakeholder | | | ☐ Pass / ☐ Fail |
| QA Lead | | | ☐ Pass / ☐ Fail |
| Technical Lead | | | ☐ Pass / ☐ Fail |
