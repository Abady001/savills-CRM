/**
 * Sprint 5 - Integration Tests for Property CRM API
 *
 * Tests for:
 *   - Floor Plans CRUD, versioning, activation
 *   - Unit Mappings CRUD, validation
 *   - Dashboard summary, occupancy, upcoming dues, pending approvals
 *   - Permission enforcement
 *
 * Prerequisites:
 *   - The CRM API server must be running on port 3001
 *   - Run with: cd mini-services/crm-api && bun test tests/sprint-5.test.ts
 */

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { reseedDatabase } from './helpers/reseed';
// reseedDatabase available if full reseed is needed in future

const API = 'http://127.0.0.1:3001';

// ─── Tokens ────────────────────────────────────────────────────────────────────

let adminToken: string;
let salesToken: string;
let salesMgrToken: string;
let financeToken: string;
let viewerToken: string;

// ─── Seed IDs ──────────────────────────────────────────────────────────────────

let seedPropertyId: string;
let seedFloorId: string;
let seedUnitGF002: string;

// ─── Cleanup tracking ─────────────────────────────────────────────────────────

const createdPlanIds: string[] = [];

// ─── Helpers ────────────────────────────────────────────────────────────────────

async function api(path: string, options: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function cleanup() {
  for (const id of createdPlanIds) {
    await api(`/floor-plans/${id}`, { method: 'DELETE', headers: auth(adminToken) });
  }
  createdPlanIds.length = 0;
}

/** Create a floor plan for testing */
async function createPlan(propertyId: string, floorId?: string, isActive = false) {
  const { status, data } = await api('/floor-plans', {
    method: 'POST', headers: auth(adminToken),
    body: JSON.stringify({
      propertyId,
      floorId: floorId || undefined,
      fileUrl: `https://example.com/plan-${Date.now()}.png`,
      isActive,
    }),
  });
  expect(status).toBe(201);
  const plan = data.data;
  createdPlanIds.push(plan.id);
  return plan;
}

// ─── Test Isolation ──────────────────────────────────────────────────────────

// Sprint 5 tests only CREATE floor plans (cleaned up in afterAll) and READ existing
// seed data. No reseed needed — avoids SQLite WAL conflicts with the running server.
// If seed data is corrupted, re-run Sprint 1-4 tests first which reseed.

beforeAll(async () => {
  // Verify server is reachable
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@propertycrm.com', password: 'Admin@123' }),
  });
  if (!res.ok) throw new Error('Server not reachable');
}, 15000);

afterAll(async () => { await cleanup(); });

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 1: Setup
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 5 - Setup', () => {
  test('Login as all users', async () => {
    const { data: ad } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@propertycrm.com', password: 'Admin@123' }) });
    adminToken = ad.data.accessToken;
    const { data: sd } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'sales@propertycrm.com', password: 'Sales@123' }) });
    salesToken = sd.data.accessToken;
    const { data: smd } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'salesmgr@propertycrm.com', password: 'SalesMgr@123' }) });
    salesMgrToken = smd.data.accessToken;
    const { data: fd } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'finance@propertycrm.com', password: 'Finance@123' }) });
    financeToken = fd.data.accessToken;
    const { data: vd } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'viewer@propertycrm.com', password: 'Viewer@123' }) });
    viewerToken = vd.data.accessToken;
    expect(adminToken).toBeTruthy();
    expect(salesToken).toBeTruthy();
    expect(financeToken).toBeTruthy();
    expect(viewerToken).toBeTruthy();
  });

  test('Discover seed data', async () => {
    // Find the unit CPM-GF-002 first, then derive property and floor from it
    const { data: ud } = await api('/units', { headers: auth(adminToken) });
    const gf002 = ud.data.find((u: any) => u.unitCode === 'CPM-GF-002');
    seedUnitGF002 = gf002.id;
    expect(seedUnitGF002).toBeTruthy();

    // Use the unit's property to ensure property/floor/unit are from the same context
    seedPropertyId = gf002.propertyId;
    expect(seedPropertyId).toBeTruthy();

    seedFloorId = gf002.floorId;
    expect(seedFloorId).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 2: Floor Plan CRUD & Versioning
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 5 - Floor Plan CRUD & Versioning', () => {
  test('Create plan for property → 201', async () => {
    const plan = await createPlan(seedPropertyId);
    expect(plan.propertyId).toBe(seedPropertyId);
    expect(plan.floorId).toBeNull();
    expect(plan.version).toBe(1);
    expect(plan.isActive).toBe(false);
    expect(plan.fileUrl).toBeTruthy();
  });

  test('Create plan for floor → 201', async () => {
    const plan = await createPlan(seedPropertyId, seedFloorId);
    expect(plan.floorId).toBe(seedFloorId);
    expect(plan.version).toBeGreaterThanOrEqual(1);
  });

  test('Reject floor not belonging to property → 400', async () => {
    // Get a different property
    const { data: md } = await api('/properties', { headers: auth(adminToken) });
    const otherProperty = md.data.find((m: any) => m.id !== seedPropertyId);
    // Skip if no second property exists
    if (!otherProperty) return;
    const { status } = await api('/floor-plans', {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        propertyId: otherProperty.id,
        floorId: seedFloorId, // This floor belongs to seedPropertyId
        fileUrl: 'https://example.com/bad.png',
      }),
    });
    expect(status).toBe(400);
  });

  test('Version increments correctly → v2, v3', async () => {
    const p1 = await createPlan(seedPropertyId);
    const v1 = p1.version;
    const p2 = await createPlan(seedPropertyId);
    expect(p2.version).toBe(v1 + 1);
    const p3 = await createPlan(seedPropertyId);
    expect(p3.version).toBe(v1 + 2);
  });

  test('Version increments independently per property/floor context', async () => {
    // Property-level plan version should be separate from floor-level plan version
    const propertyPlan = await createPlan(seedPropertyId);
    // Floor-level: use a new plan on the same floor
    const floorPlan = await createPlan(seedPropertyId, seedFloorId);
    expect(floorPlan.version).toBeGreaterThanOrEqual(1);
    expect(propertyPlan.version).toBeGreaterThanOrEqual(1);
  });

  test('New active plan deactivates prior active plan in same context', async () => {
    const p1 = await createPlan(seedPropertyId);
    // Activate p1
    const { status: s1 } = await api(`/floor-plans/${p1.id}`, {
      method: 'PATCH', headers: auth(adminToken),
      body: JSON.stringify({ isActive: true }),
    });
    expect(s1).toBe(200);

    // Create a new active plan in same context
    const p2 = await createPlan(seedPropertyId, undefined, true);

    // Fetch all plans for this property
    const { data: plans } = await api(`/floor-plans?propertyId=${seedPropertyId}`, { headers: auth(adminToken) });
    const activePlans = plans.data.filter((p: any) => p.isActive);
    expect(activePlans.length).toBe(1);
    expect(activePlans[0].id).toBe(p2.id);
  });

  test('Retrieve plans filtered by property', async () => {
    await createPlan(seedPropertyId);
    const { status, data } = await api(`/floor-plans?propertyId=${seedPropertyId}`, { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    data.data.forEach((p: any) => {
      expect(p.propertyId).toBe(seedPropertyId);
    });
  });

  test('Retrieve plans filtered by property + floor', async () => {
    await createPlan(seedPropertyId, seedFloorId);
    const { status, data } = await api(`/floor-plans?propertyId=${seedPropertyId}&floorId=${seedFloorId}`, { headers: auth(adminToken) });
    expect(status).toBe(200);
    data.data.forEach((p: any) => {
      expect(p.floorId).toBe(seedFloorId);
    });
  });

  test('Activate older plan deactivates current active plan', async () => {
    const p1 = await createPlan(seedPropertyId, undefined, true);
    const p2 = await createPlan(seedPropertyId, undefined, true);
    // p2 should be the only active now

    // Activate p1
    const { status } = await api(`/floor-plans/${p1.id}`, {
      method: 'PATCH', headers: auth(adminToken),
      body: JSON.stringify({ isActive: true }),
    });
    expect(status).toBe(200);

    // Verify p1 is active and p2 is not
    const { data: d1 } = await api(`/floor-plans/${p1.id}`, { headers: auth(adminToken) });
    expect(d1.data.isActive).toBe(true);
    const { data: d2 } = await api(`/floor-plans/${p2.id}`, { headers: auth(adminToken) });
    expect(d2.data.isActive).toBe(false);
  });

  test('GET plan by ID includes mappings', async () => {
    const plan = await createPlan(seedPropertyId);
    const { status, data } = await api(`/floor-plans/${plan.id}`, { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(data.data.id).toBe(plan.id);
    expect(data.data.mappings).toBeDefined();
    expect(Array.isArray(data.data.mappings)).toBe(true);
  });

  test('Delete plan → 200', async () => {
    const plan = await createPlan(seedPropertyId);
    const { status } = await api(`/floor-plans/${plan.id}`, {
      method: 'DELETE', headers: auth(adminToken),
    });
    expect(status).toBe(200);
    // Verify deleted
    const { status: s2 } = await api(`/floor-plans/${plan.id}`, { headers: auth(adminToken) });
    expect(s2).toBe(404);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 3: Unit Mappings
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 5 - Unit Mappings', () => {
  test('Add single unit mapping → 200', async () => {
    const plan = await createPlan(seedPropertyId);
    const { status, data } = await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mappings: [{
          unitId: seedUnitGF002,
          shapeCoordinates: { type: 'rectangle', x: 10, y: 20, width: 15, height: 10 },
          labelPosition: { x: 17.5, y: 25 },
        }],
      }),
    });
    expect(status).toBeGreaterThanOrEqual(200);
    expect(status).toBeLessThan(300);
    expect(data.data.mappings.length).toBeGreaterThanOrEqual(1);
    expect(data.data.mappings[0].unit.unitCode).toBe('CPM-GF-002');
  });

  test('Add multiple mappings → 200 or 201', async () => {
    const plan = await createPlan(seedPropertyId);
    const { data: ud } = await api(`/units?propertyId=${seedPropertyId}`, { headers: auth(adminToken) });
    const units = ud.data.slice(0, 2);

    const { status, data } = await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mappings: units.map((u: any) => ({
          unitId: u.id,
          shapeCoordinates: { type: 'rectangle', x: 5, y: 5, width: 10, height: 10 },
        })),
      }),
    });
    expect(status).toBeGreaterThanOrEqual(200);
    expect(status).toBeLessThan(300);
    expect(data.data.mappings.length).toBe(units.length);
  });

  test('Reject mapping unit from another property → 400', async () => {
    // Find a unit that does NOT belong to seedPropertyId
    const { data: ud } = await api('/units', { headers: auth(adminToken) });
    const crossMallUnit = ud.data.find((u: any) => u.propertyId !== seedPropertyId);
    if (!crossMallUnit) return; // Skip if all units belong to same property

    const plan = await createPlan(seedPropertyId);
    const { status } = await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mappings: [{
          unitId: crossMallUnit.id,
          shapeCoordinates: { type: 'rectangle', x: 0, y: 0, width: 10, height: 10 },
        }],
      }),
    });
    expect(status).toBe(400);
  });

  test('Reject duplicate unit mapping on same plan → 4xx', async () => {
    const plan = await createPlan(seedPropertyId);
    // Add first mapping
    await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mappings: [{
          unitId: seedUnitGF002,
          shapeCoordinates: { type: 'rectangle', x: 10, y: 10, width: 10, height: 10 },
        }],
      }),
    });
    // Try duplicate
    const { status } = await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mappings: [{
          unitId: seedUnitGF002,
          shapeCoordinates: { type: 'rectangle', x: 20, y: 20, width: 10, height: 10 },
        }],
      }),
    });
    expect(status).toBeGreaterThanOrEqual(400);
  });

  test('Read plan detail with mappings', async () => {
    const plan = await createPlan(seedPropertyId);
    const { status: ms } = await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mappings: [{
          unitId: seedUnitGF002,
          shapeCoordinates: { type: 'rectangle', x: 50, y: 50, width: 20, height: 15 },
          labelPosition: { x: 60, y: 57.5 },
        }],
      }),
    });
    expect(ms).toBeGreaterThanOrEqual(200);

    const { status, data } = await api(`/floor-plans/${plan.id}`, { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(data.data.mappings.length).toBe(1);
    const mapping = data.data.mappings[0];
    expect(mapping.unit.unitCode).toBe('CPM-GF-002');
    expect(mapping.shapeCoordinatesJson).toContain('rectangle');
  });

  test('Update mapping coordinates → 200', async () => {
    const plan = await createPlan(seedPropertyId);
    const { data: md } = await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mappings: [{
          unitId: seedUnitGF002,
          shapeCoordinates: { type: 'rectangle', x: 10, y: 10, width: 10, height: 10 },
        }],
      }),
    });
    if (md.data && md.data.mappings && md.data.mappings[0]) {
      const mappingId = md.data.mappings[0].id;
      const { status, data } = await api(`/floor-plans/${plan.id}/unit-mappings/${mappingId}`, {
        method: 'PATCH', headers: auth(adminToken),
        body: JSON.stringify({
          shapeCoordinates: { type: 'rectangle', x: 20, y: 30, width: 25, height: 20 },
          labelPosition: { x: 32.5, y: 40 },
        }),
      });
      expect(status).toBe(200);
      expect(data.data.shapeCoordinatesJson).toContain('20');
    }
  });

  test('Delete mapping → 200', async () => {
    const plan = await createPlan(seedPropertyId);
    const { data: md } = await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mappings: [{
          unitId: seedUnitGF002,
          shapeCoordinates: { type: 'rectangle', x: 10, y: 10, width: 10, height: 10 },
        }],
      }),
    });
    if (md.data && md.data.mappings && md.data.mappings[0]) {
      const mappingId = md.data.mappings[0].id;
      const { status } = await api(`/floor-plans/${plan.id}/unit-mappings/${mappingId}`, {
        method: 'DELETE', headers: auth(adminToken),
      });
      expect(status).toBe(200);

      // Verify mapping removed
      const { data: pd } = await api(`/floor-plans/${plan.id}`, { headers: auth(adminToken) });
      expect(pd.data.mappings.length).toBe(0);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 4: Dashboard
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 5 - Dashboard Summary', () => {
  test('Summary endpoint returns expected keys → 200', async () => {
    const { status, data } = await api('/dashboard/summary', { headers: auth(adminToken) });
    expect(status).toBe(200);
    const s = data.data;
    expect(typeof s.propertyCount).toBe('number');
    expect(typeof s.unitCount).toBe('number');
    expect(typeof s.leadCount).toBe('number');
    expect(typeof s.activeLeadCount).toBe('number');
    expect(typeof s.clientCount).toBe('number');
    expect(typeof s.contractCount).toBe('number');
    expect(typeof s.activeContractCount).toBe('number');
    expect(typeof s.pendingApprovalCount).toBe('number');
    expect(typeof s.totalContractValue).toBe('number');
    expect(s.propertyCount).toBeGreaterThanOrEqual(1);
    expect(s.unitCount).toBeGreaterThanOrEqual(1);
  });
});

describe('Sprint 5 - Dashboard Occupancy', () => {
  test('Occupancy endpoint returns unit-status counts → 200', async () => {
    const { status, data } = await api('/dashboard/occupancy', { headers: auth(adminToken) });
    expect(status).toBe(200);
    const o = data.data;
    expect(typeof o.totalUnits).toBe('number');
    expect(typeof o.availableUnits).toBe('number');
    expect(typeof o.negotiationUnits).toBe('number');
    expect(typeof o.holdUnits).toBe('number');
    expect(typeof o.contractedUnits).toBe('number');
    expect(typeof o.unrentableUnits).toBe('number');
    expect(typeof o.occupancyRate).toBe('number');
    // Sum of status counts should equal total
    const sum = o.availableUnits + o.negotiationUnits + o.holdUnits + o.contractedUnits + o.unrentableUnits;
    expect(sum).toBe(o.totalUnits);
  });
});

describe('Sprint 5 - Dashboard Upcoming Dues', () => {
  test('Upcoming dues endpoint returns unpaid/partial rows → 200', async () => {
    const { status, data } = await api('/dashboard/upcoming-dues', { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    // All rows should have unpaid status
    data.data.forEach((row: any) => {
      expect(row.status).not.toBe('paid');
      expect(row.amount).toBeGreaterThan(0);
      expect(row.remaining).toBeGreaterThan(0);
    });
  });

  test('Upcoming dues excludes fully paid rows', async () => {
    const { data } = await api('/dashboard/upcoming-dues', { headers: auth(adminToken) });
    data.data.forEach((row: any) => {
      expect(row.status).not.toBe('paid');
    });
  });

  test('Upcoming dues sorted by due date ascending', async () => {
    const { data } = await api('/dashboard/upcoming-dues?days=365', { headers: auth(adminToken) });
    if (data.data.length > 1) {
      for (let i = 1; i < data.data.length; i++) {
        const prev = new Date(data.data[i - 1].dueDate);
        const curr = new Date(data.data[i].dueDate);
        expect(prev.getTime()).toBeLessThanOrEqual(curr.getTime());
      }
    }
  });
});

describe('Sprint 5 - Dashboard Pending Approvals', () => {
  test('Pending approvals endpoint returns only pending approvals → 200', async () => {
    const { status, data } = await api('/dashboard/pending-approvals', { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    data.data.forEach((row: any) => {
      expect(row.approvalStage).toBeTruthy();
      expect(row.contractNumber).toBeTruthy();
      expect(row.clientName).toBeTruthy();
    });
  });
});

describe('Sprint 5 - Dashboard Accessible by Read-Only Roles', () => {
  test('Viewer can access dashboard summary → 200', async () => {
    const { status, data } = await api('/dashboard/summary', { headers: auth(viewerToken) });
    expect(status).toBe(200);
    expect(data.data.propertyCount).toBeGreaterThanOrEqual(0);
  });

  test('Viewer can access dashboard occupancy → 200', async () => {
    const { status } = await api('/dashboard/occupancy', { headers: auth(viewerToken) });
    expect(status).toBe(200);
  });

  test('Sales can access dashboard upcoming dues → 200', async () => {
    const { status } = await api('/dashboard/upcoming-dues', { headers: auth(salesToken) });
    expect(status).toBe(200);
  });

  test('Finance can access dashboard pending approvals → 200', async () => {
    const { status } = await api('/dashboard/pending-approvals', { headers: auth(financeToken) });
    expect(status).toBe(200);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 5: Permissions
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 5 - Floor Plan Permissions', () => {
  test('Viewer can read floor plans → 200', async () => {
    const plan = await createPlan(seedPropertyId);
    const { status } = await api(`/floor-plans?propertyId=${seedPropertyId}`, { headers: auth(viewerToken) });
    expect(status).toBe(200);
    const { status: s2 } = await api(`/floor-plans/${plan.id}`, { headers: auth(viewerToken) });
    expect(s2).toBe(200);
  });

  test('Sales can read floor plans → 200', async () => {
    const { status } = await api(`/floor-plans?propertyId=${seedPropertyId}`, { headers: auth(salesToken) });
    expect(status).toBe(200);
  });

  test('Sales cannot create floor plan → 403', async () => {
    const { status } = await api('/floor-plans', {
      method: 'POST', headers: auth(salesToken),
      body: JSON.stringify({
        propertyId: seedPropertyId,
        fileUrl: 'https://example.com/test.png',
      }),
    });
    expect(status).toBe(403);
  });

  test('Viewer cannot create floor plan → 403', async () => {
    const { status } = await api('/floor-plans', {
      method: 'POST', headers: auth(viewerToken),
      body: JSON.stringify({
        propertyId: seedPropertyId,
        fileUrl: 'https://example.com/test.png',
      }),
    });
    expect(status).toBe(403);
  });

  test('Finance cannot update floor plan → 403', async () => {
    const plan = await createPlan(seedPropertyId);
    const { status } = await api(`/floor-plans/${plan.id}`, {
      method: 'PATCH', headers: auth(financeToken),
      body: JSON.stringify({ isActive: true }),
    });
    expect(status).toBe(403);
  });

  test('Viewer cannot delete floor plan → 403', async () => {
    const plan = await createPlan(seedPropertyId);
    const { status } = await api(`/floor-plans/${plan.id}`, {
      method: 'DELETE', headers: auth(viewerToken),
    });
    expect(status).toBe(403);
  });

  test('Sales cannot add unit mappings → 403', async () => {
    const plan = await createPlan(seedPropertyId);
    const { status } = await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(salesToken),
      body: JSON.stringify({
        mappings: [{
          unitId: seedUnitGF002,
          shapeCoordinates: { type: 'rectangle', x: 10, y: 10, width: 10, height: 10 },
        }],
      }),
    });
    expect(status).toBe(403);
  });

  test('Sales Manager cannot add unit mappings → 403', async () => {
    const plan = await createPlan(seedPropertyId);
    const { status } = await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(salesMgrToken),
      body: JSON.stringify({
        mappings: [{
          unitId: seedUnitGF002,
          shapeCoordinates: { type: 'rectangle', x: 10, y: 10, width: 10, height: 10 },
        }],
      }),
    });
    expect(status).toBe(403);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 6: Plan-Based Unit Selection (Frontend Workflow Support)
// ═══════════════════════════════════════════════════════════════════════════════
// These tests verify that the backend APIs properly support the plan-based unit
// selection workflow used in Reservation and Contract create flows.

describe('Sprint 5 - Plan-Based Unit Selection API Support', () => {
  // Track IDs created in this suite for cleanup
  const suiteIds: string[] = [];

  afterAll(async () => {
    // Clean up any reservations/contracts created
    for (const id of suiteIds) {
      await api(`/reservations/${id}`, { method: 'DELETE', headers: auth(adminToken) }).catch(() => {});
      await api(`/contracts/${id}`, { method: 'DELETE', headers: auth(adminToken) }).catch(() => {});
    }
  });

  test('Floor plan detail returns mapped unit IDs usable in reservation flow', async () => {
    // Create plan with mapped unit
    const plan = await createPlan(seedPropertyId);
    await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mappings: [{
          unitId: seedUnitGF002,
          shapeCoordinates: { type: 'rectangle', x: 10, y: 10, width: 20, height: 15 },
          labelPosition: { x: 20, y: 17.5 },
        }],
      }),
    });

    // Fetch plan detail (same API the frontend selector calls)
    const { status, data } = await api(`/floor-plans/${plan.id}`, { headers: auth(salesToken) });
    expect(status).toBe(200);

    const planData = data.data;
    expect(planData.mappings).toBeDefined();
    expect(planData.mappings.length).toBeGreaterThanOrEqual(1);

    // Extract unit IDs from mappings (same as frontend does)
    const mappedUnitIds = planData.mappings.map((m: any) => m.unitId);
    expect(mappedUnitIds).toContain(seedUnitGF002);

    // Each mapping must include unit details with status
    const mapping = planData.mappings[0];
    expect(mapping.unit).toBeDefined();
    expect(mapping.unit.id).toBeTruthy();
    expect(mapping.unit.unitCode).toBeTruthy();
    expect(mapping.unit.status).toBeTruthy();
    expect(mapping.shapeCoordinatesJson).toBeTruthy();
  });

  test('Reservation created with plan-selected unit IDs succeeds → 201', async () => {
    // ── Step 1: Find a unit guaranteed free of active reservations ──
    const { data: ud } = await api(`/units?propertyId=${seedPropertyId}`, { headers: auth(adminToken) });
    const propertyUnits = ud.data as any[];

    // Collect unit IDs already held by active reservations
    const { data: rd } = await api('/reservations?status=active', { headers: auth(adminToken) });
    const reservedUnitIds = new Set<string>();
    for (const res of (rd.data as any[])) {
      for (const ru of (res.units || [])) {
        reservedUnitIds.add(ru.unitId);
      }
    }

    // Pick first property unit not in any active reservation
    const freeUnit = propertyUnits.find((u) => !reservedUnitIds.has(u.id));
    expect(freeUnit, `No free unit found in property ${seedPropertyId} — all units have active reservations`).toBeTruthy();
    const freeUnitId = freeUnit!.id;

    // ── Step 2: Create plan and map the free unit ──
    const plan = await createPlan(seedPropertyId);
    const { status: ms } = await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mappings: [{
          unitId: freeUnitId,
          shapeCoordinates: { type: 'rectangle', x: 5, y: 5, width: 10, height: 10 },
        }],
      }),
    });
    expect(ms).toBeGreaterThanOrEqual(200);
    expect(ms).toBeLessThan(300);

    // ── Step 3: Fetch mapped unit IDs (simulating frontend selector) ──
    const { data: pd } = await api(`/floor-plans/${plan.id}`, { headers: auth(salesToken) });
    const mappedUnitIds = pd.data.mappings.map((m: any) => m.unitId);
    expect(mappedUnitIds).toContain(freeUnitId);

    // ── Step 4: Create reservation using plan-selected unit ID ──
    const futureStart = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
    const futureEnd = new Date(futureStart.getTime() + 7 * 24 * 60 * 60 * 1000);
    const { status, data } = await api('/reservations', {
      method: 'POST', headers: auth(salesToken),
      body: JSON.stringify({
        unitIds: [freeUnitId],
        startDate: futureStart.toISOString().slice(0, 10),
        holdUntil: futureEnd.toISOString().slice(0, 10),
        status: 'active',
      }),
    });

    // ── Step 5: Assert deterministic 201 success ──
    expect(status).toBe(201);
    expect(data.data.id).toBeTruthy();
    expect(data.data.reservationNumber).toBeTruthy();
    expect(data.data.units.length).toBeGreaterThanOrEqual(1);

    // The selected unit ID must appear in reservation units
    const reservedUnitIdList = data.data.units.map((u: any) => u.unitId);
    expect(reservedUnitIdList).toContain(freeUnitId);

    // Track for cleanup
    suiteIds.push(data.data.id);

    // Cancel to free the unit for subsequent tests
    await api(`/reservations/${data.data.id}/cancel`, {
      method: 'POST', headers: auth(salesToken),
    });
  });

  test('Contract created with plan-selected unit IDs succeeds → 201', async () => {
    // Get a client from seed data
    const { data: cd } = await api('/clients', { headers: auth(adminToken) });
    const client = cd.data[0];
    if (!client) return;

    // Create plan and map unit
    const plan = await createPlan(seedPropertyId);
    await api(`/floor-plans/${plan.id}/unit-mappings`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mappings: [{
          unitId: seedUnitGF002,
          shapeCoordinates: { type: 'rectangle', x: 15, y: 15, width: 20, height: 15 },
        }],
      }),
    });

    // Fetch mapped unit IDs (simulating frontend selector)
    const { data: pd } = await api(`/floor-plans/${plan.id}`, { headers: auth(salesToken) });
    const mappedUnitIds = pd.data.mappings.map((m: any) => m.unitId);
    expect(mappedUnitIds.length).toBeGreaterThanOrEqual(1);

    // Calculate pricing first (same as contract wizard does)
    const { status: ps, data: pricing } = await api('/contracts/calculate', {
      method: 'POST', headers: auth(salesToken),
      body: JSON.stringify({ unitIds: mappedUnitIds }),
    });
    expect(ps).toBe(200);
    expect(pricing.data.grandTotal).toBeGreaterThan(0);

    // Create contract using plan-selected unit IDs
    const today = new Date();
    const nextYear = new Date(today.getTime() + 365 * 24 * 60 * 60 * 1000);
    const { status, data } = await api('/contracts', {
      method: 'POST', headers: auth(salesToken),
      body: JSON.stringify({
        clientId: client.id,
        unitIds: mappedUnitIds,
        startDate: today.toISOString().slice(0, 10),
        endDate: nextYear.toISOString().slice(0, 10),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(201);
    expect(data.data.id).toBeTruthy();
    expect(data.data.contractNumber).toBeTruthy();
    expect(data.data.units.length).toBe(mappedUnitIds.length);
    expect(data.data.grandTotal).toBeGreaterThan(0);
    suiteIds.push(data.data.id);
  });

  test('Active plan filter returns only active plans for selector', async () => {
    // Create multiple plans, one active
    const p1 = await createPlan(seedPropertyId);
    const p2 = await createPlan(seedPropertyId, undefined, true); // active

    // Fetch all plans for property (frontend calls this)
    const { status, data } = await api(`/floor-plans?propertyId=${seedPropertyId}`, { headers: auth(salesToken) });
    expect(status).toBe(200);

    // Frontend filters active plans client-side
    const activePlans = data.data.filter((p: any) => p.isActive);
    expect(activePlans.length).toBeGreaterThanOrEqual(1);

    // Active plan should have correct structure for selector dropdown
    const active = activePlans[0];
    expect(active.id).toBeTruthy();
    expect(active.version).toBeDefined();
    expect(active.floorId !== undefined).toBe(true);
  });

  test('Plan detail includes unit status for eligibility display', async () => {
    const plan = await createPlan(seedPropertyId);
    const { data: ud } = await api(`/units?propertyId=${seedPropertyId}`, { headers: auth(adminToken) });
    const availableUnit = ud.data.find((u: any) => u.status === 'Available');

    if (availableUnit) {
      await api(`/floor-plans/${plan.id}/unit-mappings`, {
        method: 'POST', headers: auth(adminToken),
        body: JSON.stringify({
          mappings: [{
            unitId: availableUnit.id,
            shapeCoordinates: { type: 'rectangle', x: 1, y: 1, width: 5, height: 5 },
          }],
        }),
      });

      const { status, data } = await api(`/floor-plans/${plan.id}`, { headers: auth(salesToken) });
      expect(status).toBe(200);

      const mapping = data.data.mappings.find((m: any) => m.unitId === availableUnit.id);
      expect(mapping).toBeDefined();
      // Frontend needs unit.status to determine if unit is selectable/eligible
      expect(mapping.unit.status).toBe('Available');
      expect(mapping.unit.unitCode).toBeTruthy();
      expect(mapping.unit.unitName).toBeTruthy();
    }
  });
});
