# API Overview — Property CRM

## Response Convention

All endpoints return:
- **Success:** `{ "data": <payload> }`
- **Error:** `{ "error": "message", "statusCode": 400, "details": "optional", "timestamp": "...", "path": "/..." }`

## Endpoint Groups

### Auth / Users

| Method | Route | Auth | Roles | Description |
|--------|-------|------|-------|-------------|
| POST | `/auth/login` | No | — | Login, returns `{ accessToken, user }` |
| GET | `/auth/me` | Yes | Any | Get current user profile |
| GET | `/users` | Yes | Any | List all users (id, name, email, role) |

### Properties

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | `/properties` | Any | List all properties |
| POST | `/properties` | Admin | Create property |
| GET | `/properties/:id` | Any | Get property detail |
| PATCH | `/properties/:id` | Admin | Update property |
| DELETE | `/properties/:id` | Admin | Delete property |

### Floors

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | `/properties/:propertyId/floors` | Any | List floors for property |
| POST | `/floors` | Admin | Create floor |
| PATCH | `/floors/:id` | Admin | Update floor |
| DELETE | `/floors/:id` | Admin | Delete floor |

### Units

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | `/units` | Any | List units (query: search, propertyId, floorId, status) |
| POST | `/units` | Admin | Create unit |
| GET | `/units/:id` | Any | Get unit detail |
| PATCH | `/units/:id` | Admin | Update unit |
| DELETE | `/units/:id` | Admin | Delete unit |

### Leads

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | `/leads` | Any | List leads (query: search, status, assignedTo) |
| POST | `/leads` | Admin, Sales, SM | Create lead |
| GET | `/leads/:id` | Any | Get lead detail |
| PATCH | `/leads/:id` | Admin, Sales, SM | Update lead |
| DELETE | `/leads/:id` | Admin | Delete lead |
| POST | `/leads/:id/interests` | Admin, Sales, SM | Add unit interest |
| DELETE | `/leads/:id/interests/:interestId` | Admin, Sales, SM | Remove interest |
| POST | `/leads/:id/convert-to-client` | Admin, Sales, SM | Convert lead to client |

### Reservations

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | `/reservations` | Any | List reservations (query: status) |
| POST | `/reservations` | Admin, Sales, SM | Create reservation |
| GET | `/reservations/:id` | Any | Get reservation detail |
| PATCH | `/reservations/:id` | Admin, Sales, SM | Update reservation |
| POST | `/reservations/:id/cancel` | Admin, Sales, SM | Cancel reservation |
| POST | `/reservations/:id/convert-to-contract` | Admin, Sales, SM | Convert to contract |

### Clients

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | `/clients` | Any | List clients (query: search, clientType) |
| POST | `/clients` | Admin, Sales, SM | Create client |
| GET | `/clients/:id` | Any | Get client detail |
| PATCH | `/clients/:id` | Admin, Sales, SM | Update client |
| DELETE | `/clients/:id` | Admin | Delete client |

### Contracts

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | `/contracts` | Any | List contracts (query: status, clientId) |
| POST | `/contracts/calculate` | Admin, Sales, SM | Preview pricing |
| POST | `/contracts` | Admin, Sales, SM | Create contract |
| GET | `/contracts/:id` | Any | Get contract detail |
| PATCH | `/contracts/:id` | Admin, Sales, SM | Update contract (draft→cancelled only) |
| POST | `/contracts/:id/submit-for-approval` | Admin, Sales, SM | Submit for approval |
| POST | `/contracts/:id/cancel` | Admin, Sales, SM | Cancel draft contract |
| POST | `/contracts/:id/activate` | Admin | Activate approved contract |
| DELETE | `/contracts/:id` | Admin | Delete draft contract |
| GET | `/contracts/:id/approvals` | Any | Get approval history |

### Payment Schedules

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | `/contracts/:id/payment-schedule` | Any | Get schedule for contract |
| POST | `/contracts/:id/payment-schedule/generate` | Admin, Sales, SM | Generate schedule |
| PATCH | `/payment-schedules/:id` | Admin, Finance | Update paid amount |

Note: `PATCH /contracts/payment-schedules/:id` also exists as a backward-compatible alias.

### Approvals

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | `/approvals/pending` | Admin, SM, Finance | Get pending approvals for user's role |
| GET | `/approvals/contract/:contractId` | Any | Get approvals for contract |
| POST | `/approvals/:id/approve` | Admin, SM, Finance | Approve at current stage |
| POST | `/approvals/:id/reject` | Admin, SM, Finance | Reject (cancels contract) |
| POST | `/approvals/:id/return-for-edit` | Admin, SM, Finance | Return contract to draft |

### Floor Plans

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | `/floor-plans` | Any | List plans (query: propertyId, floorId) |
| POST | `/floor-plans` | Admin | Create plan |
| GET | `/floor-plans/:id` | Any | Get plan with mappings |
| PATCH | `/floor-plans/:id` | Admin | Update plan |
| DELETE | `/floor-plans/:id` | Admin | Delete plan |
| POST | `/floor-plans/:id/unit-mappings` | Admin | Add unit mappings |
| PATCH | `/floor-plans/:id/unit-mappings/:mappingId` | Admin | Update mapping coordinates |
| DELETE | `/floor-plans/:id/unit-mappings/:mappingId` | Admin | Remove mapping |

### Dashboard

| Method | Route | Roles | Description |
|--------|-------|-------|-------------|
| GET | `/dashboard/summary` | Any | KPI summary counts |
| GET | `/dashboard/occupancy` | Any | Unit status distribution |
| GET | `/dashboard/upcoming-dues` | Any | Unpaid schedule rows (query: days) |
| GET | `/dashboard/pending-approvals` | Any | Pending approval contracts |

## Total Endpoints: 63 unique business API endpoints (65 total registered routes including 2 backward-compatible aliases from Sprint 4)

"SM" = Sales Manager in the Roles column.
