# RBAC and Permissions — Property CRM

## Roles

| Role | Description |
|------|-------------|
| **Admin** | Full access to all features. Inventory management, floor plans, contract activation. |
| **Sales** | Create and manage leads, reservations, clients, contracts. Cannot approve, activate, or manage inventory. |
| **Sales Manager** | Same as Sales + can approve contracts at the Sales Manager approval stage. Cannot activate or manage inventory. |
| **Finance** | Read-only access to most data + can update payment amounts and approve contracts at the Finance approval stage. |
| **Viewer** | Read-only access to all data. Cannot create, update, or delete anything. |

## Permission Matrix

| Action | Admin | Sales | Sales Manager | Finance | Viewer |
|--------|-------|-------|---------------|---------|--------|
| **Read all data** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Dashboard** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Create leads** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Edit leads** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Delete leads** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Add lead interests** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Create reservations** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Edit reservations** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Cancel reservations** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Create clients** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Edit clients** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Delete clients** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Create contracts** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Edit contracts** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Cancel contracts** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Delete draft contracts** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Submit for approval** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Activate contracts** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Approve (SM stage)** | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Approve (Finance stage)** | ✅ | ❌ | ❌ | ✅ | ❌ |
| **Approve (Admin stage)** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Reject / Return-for-edit** | ✅ | ❌ | ✅ | ✅ | ❌ |
| **Update payment amounts** | ✅ | ❌ | ❌ | ✅ | ❌ |
| **Create properties/floors/units** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Edit properties/floors/units** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Delete properties/floors/units** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Create floor plans** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Edit floor plans** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Delete floor plans** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Add unit mappings** | ✅ | ❌ | ❌ | ❌ | ❌ |

## Implementation Notes

### Backend
- Guards are per-controller: `@UseGuards(JwtAuthGuard, RolesGuard)`
- `@Roles()` decorator specifies allowed roles
- If no `@Roles()` is set, all authenticated users have access (used for read endpoints)
- Unauthorized mutations return HTTP 403

### Frontend
- `isAdmin` check (role === 'Admin'): Controls admin-only buttons (delete, activate, inventory CRUD)
- `canManage` check (Admin || Sales || SM): Controls create/edit on leads, reservations, clients, contracts
- `canFinance` check (Admin || Finance): Controls payment amount editing
- Approvals page shows "No Access" message for Viewer and Sales roles

### Approval Stage Permissions
Each approval stage is restricted to specific roles:
- `sales_manager` stage → Sales Manager + Admin
- `finance` stage → Finance + Admin
- `management_admin` stage → Admin only

Users can only approve when their stage has status `pending`.
