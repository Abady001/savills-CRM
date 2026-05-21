# Business Workflows — Property CRM

## 1. Inventory Setup (Admin)
1. Create Property (name, code, address, hasFloors)
2. Add Floors (name, floorNumber) — requires property to have `hasFloors: true`
3. Add Units (name, number, code, areas, prices, marketing %, insurance, status)
4. Units belong to a Property (required) and optionally a Floor

**Rules:**
- Property code must be unique globally
- Floor number must be unique within a property
- Unit code must be unique within a property
- Marketing %: 0–100 (validation at DTO level)
- Insurance: `fixed_amount` or `percentage_of_rent`; percentage max 100

## 2. Lead Management (Sales, Sales Manager)
1. Create Lead (name required, phone required, email optional)
2. Assign to user (optional)
3. Set status: `new`, `follow_up`, `quotation`, `preliminary_reservation`, `contracted`, `rejected`
4. Add Unit Interests (unitId + optional note)
5. Lead interest is unique per (leadId, unitId) pair

## 3. Lead → Client Conversion
1. Select a Lead
2. Choose `clientType`: `individual` or `company` (required)
3. Provide optional fields: nationalId, commercialRegister, address
4. Client is created with lead's name and phone
5. Lead is linked to client via `leadId` (one-to-one)
6. Duplicate conversion blocked (409)

**Important:** Converting a lead to a client does NOT change the lead status. The lead status transitions to `contracted` only through contract activation.

## 4. Reservations (Sales, Sales Manager)
1. Create reservation with unitIds, startDate, holdUntil, status
2. Reservation number auto-generated: `RES-YYYYMMDD-NNNN`
3. Conflict prevention: Only `active` reservations block re-reservation of the same unit with overlapping date ranges
4. Cancel reservation: Status changes to `cancelled`, unit becomes available again
5. Cancellation of already-cancelled reservation returns 400

## 5. Direct Contract Creation
1. Select a Client
2. Select one or more Units
3. Preview pricing via `POST /contracts/calculate` (unitIds)
4. Create Draft Contract with dates and duration
5. Contract number auto-generated: `CTR-YYYYMMDD-NNNN`
6. **Pricing snapshots** captured at creation (areas, prices, marketing, insurance per unit)
7. Snapshots are immutable — editing unit prices later does not affect existing contracts

**Pricing Formula (per unit):**
```
unitTotal = (internalArea × rentPriceInternal)
          + (externalArea × rentPriceExternal)
          + (internalArea × servicePriceInternal)
          + (externalArea × servicePriceExternal)
          + (totalRent × marketingPercentage / 100)
          + insuranceValue (or totalRent × insuranceValue / 100 for percentage type)

grandTotal = Σ unitTotals across all contract units
```

## 6. Reservation → Contract Conversion
1. From an `active` reservation, select "Convert to Contract"
2. Client resolution (in priority order):
   - Explicit `clientId` provided
   - Inline client creation: `clientType` + reservation's lead data → creates Client from Lead
   - Existing client linked to reservation's lead
3. Provide startDate, endDate, durationMonths
4. Reservation status changes to `converted`
5. Contract is created with reservation's units
6. Cannot convert `cancelled`, `converted`, or `expired` reservations

## 7. Payment Schedule Generation
1. Generate from Contract detail page (contract must be `draft`)
2. Plan types: `monthly`, `quarterly`, `semi_annual`, `annual`, `custom`
3. Optional down payment (installment #0, due on contract start)
4. Down payment cannot exceed grand total
5. For `custom`: provide array of `{ amount, dueDate }` — must total to `grandTotal - downPayment`
6. **Rounding:** 2 decimal places, last installment absorbs any rounding difference
7. Total scheduled exactly equals contract grand total
8. Cannot regenerate after contract is submitted for approval

## 8. Approval Workflow (Sequential)
1. Submit draft contract (requires payment schedule to exist)
2. Three-stage sequential approval:
   - **Stage 1:** Sales Manager (`sales_manager`)
   - **Stage 2:** Finance (`finance`)
   - **Stage 3:** Management Admin (`management_admin`)
3. Actions per stage: `approve`, `reject`, `return-for-edit`
4. Reject → Contract status becomes `cancelled`
5. Return-for-edit → Contract reverts to `draft`, approval history preserved
6. Resubmit → New approval chain created alongside existing history
7. Each role can only act when their stage is `pending`
8. Finance cannot approve until Sales Manager stage is approved
9. After all 3 stages approved → Contract status becomes `approved`

## 9. Contract Activation (Admin only)
1. Contract must have `approved` status
2. Admin activates → status becomes `active`
3. All linked units' status changes to `Contracted`
4. Non-admin users get 403
5. Non-approved contracts get 400

## 10. Payment Updates (Finance, Admin)
1. Update `paidAmount` on individual schedule rows
2. `paidAmount` cannot exceed `amount`
3. Status transitions:
   - `paidAmount = 0` → `pending`
   - `0 < paidAmount < amount` → `partially_paid`
   - `paidAmount = amount` → `paid` (paidAt set to now)
4. Sales/Viewer/SM cannot update (403)

## 11. Floor Plans (Admin)
1. Create floor plan (propertyId, optional floorId, fileUrl)
2. Version auto-increments per property/floor context
3. Only one active plan per context — activating a new plan deactivates the previous
4. Map units to plan (shapeCoordinates as JSON)
5. Mappings: unit must belong to same property; floor-specific plans require units on same floor
6. Duplicate (planId, unitId) mapping blocked

## 12. Plan-Based Unit Selection
1. In Reservation or Contract creation, switch to "Floor Plan" tab
2. Select Property → Floor (optional) → Active Floor Plan
3. Click on mapped unit overlays to select/deselect
4. Selected units populate the unit selection list
5. All unit selection rules still apply (conflict prevention, validation)

## 13. Dashboard
- **Summary:** Property count, unit count, lead count, client count, contract count, active contracts, pending approvals, total contract value
- **Occupancy:** Unit count by status (Available, Negotiation, Hold, Contracted, Unrentable) + occupancy rate
- **Upcoming Dues:** Payment schedule rows that are `pending` or `partially_paid`, sorted by due date ascending
- **Pending Approvals:** Contracts with `pending_approval` status + their current approval stage
