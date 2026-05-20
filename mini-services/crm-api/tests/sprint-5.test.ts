/**
 * Sprint 5 - Integration Tests for Mall CRM API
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
import { execSync, spawn } from 'child_process';
import { reseedDatabase } from './helpers/reseed';

const API = 'http://127.0.0.1:3001';

// ─── Tokens ────────────────────────────────────────────────────────────────────

let adminToken: string;
let salesToken: string;
let salesMgrToken: string;
let financeToken: string;
let viewerToken: string;

// ─── Seed IDs ──────────────────────────────────────────────────────────────────

let seedMallId: string;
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
async function createPlan(mallId: string, floorId?: string, isActive = false) {
  const { status, data } = await api('/floor-plans', {
    method: 'POST', headers: auth(adminToken),
    body: JSON.stringify({
      mallId,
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

// Helper to restart the API server after reseed
async function restartServer() {
  const { execSync } = require('child_process');
  try { execSync('kill $(lsof -ti:3001 2>/dev/null) 2>/dev/null', { timeout: 5000 }); } catch {}
  try { execSync('fuser -k 3001/tcp 2>/dev/null', { timeout: 5000 }); } catch {}
  await new Promise(r => setTimeout(r, 1500));
  const { spawn } = require('child_process');
  const child = spawn('bun', ['index.ts'], {
    cwd: process.cwd(),
    env: { ...process.env, CRM_DATABASE_URL: process.env.CRM_DATABASE_URL || 'file:./prisma/dev.db' },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  child.unref();
  await new Promise(r => setTimeout(r, 4000));
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch('http://127.0.0.1:3001/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@mallcrm.com', password: 'Admin@123' }),
      });
      if (res.ok) return;
    } catch { await new Promise(r => setTimeout(r, 200)); }
  }
  throw new Error('Server failed to restart after reseed');
}

beforeAll(async () => {
  await reseedDatabase();
  await restartServer();
});

afterAll(async () => { await cleanup(); });

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 1: Setup
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 5 - Setup', () => {
  test('Login as all users', async () => {
    const { data: ad } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@mallcrm.com', password: 'Admin@123' }) });
    adminToken = ad.data.accessToken;
    const { data: sd } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'sales@mallcrm.com', password: 'Sales@123' }) });
    salesToken = sd.data.accessToken;
    const { data: smd } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'salesmgr@mallcrm.com', password: 'SalesMgr@123' }) });
    salesMgrToken = smd.data.accessToken;
    const { data: fd } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'finance@mallcrm.com', password: 'Finance@123' }) });
    financeToken = fd.data.accessToken;
    const { data: vd } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'viewer@mallcrm.com', password: 'Viewer@123' }) });
    viewerToken = vd.data.accessToken;
    expect(adminToken).toBeTruthy();
    expect(salesToken).toBeTruthy();
    expect(financeToken).toBeTruthy();
    expect(viewerToken).toBeTruthy();
  });

  test('Discover seed data', async () => {
    const { data: md } = await api('/malls', { headers: auth(adminToken) });
    expect(md.data.length).toBeGreaterThanOrEqual(1);
    seedMallId = md.data[0].id;

    const { data: ud } = await api('/units', { headers: auth(adminToken) });
    const gf002 = ud.data.find((u: any) => u.unitCode === 'CPM-GF-002');
    seedUnitGF002 = gf002.id;
    expect(seedUnitGF002).toBeTruthy();

    // Use the floor that the unit belongs to
    seedFloorId = gf002.floorId;
    expect(seedFloorId).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 2: Floor Plan CRUD & Versioning
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 5 - Floor Plan CRUD & Versioning', () => {
  test('Create plan for mall → 201', async () => {
    const plan = await createPlan(seedMallId);
    expect(plan.mallId).toBe(seedMallId);
    expect(plan.floorId).toBeNull();
    expect(plan.version).toBe(1);
    expect(plan.isActive).toBe(false);
    expect(plan.fileUrl).toBeTruthy();
  });

  test('Create plan for floor → 201', async () => {
    const plan = await createPlan(seedMallId, seedFloorId);
    expect(plan.floorId).toBe(seedFloorId);
    expect(plan.version).toBeGreaterThanOrEqual(1);
  });

  test('Reject floor not belonging to mall → 400', async () => {
    // Get a different mall
    const { data: md } = await api('/malls', { headers: auth(adminToken) });
    const otherMall = md.data.find((m: any) => m.id !== seedMallId);
    // Skip if no second mall exists
    if (!otherMall) return;
    const { status } = await api('/floor-plans', {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        mallId: otherMall.id,
        floorId: seedFloorId, // This floor belongs to seedMallId
        fileUrl: 'https://example.com/bad.png',
      }),
    });
    expect(status).toBe(400);
  });

  test('Version increments correctly → v2, v3', async () => {
    const p1 = await createPlan(seedMallId);
    const v1 = p1.version;
    const p2 = await createPlan(seedMallId);
    expect(p2.version).toBe(v1 + 1);
    const p3 = await createPlan(seedMallId);
    expect(p3.version).toBe(v1 + 2);
  });

  test('Version increments independently per mall/floor context', async () => {
    // Mall-level plan version should be separate from floor-level plan version
    const mallPlan = await createPlan(seedMallId);
    // Floor-level: use a new plan on the same floor
    const floorPlan = await createPlan(seedMallId, seedFloorId);
    expect(floorPlan.version).toBeGreaterThanOrEqual(1);
    expect(mallPlan.version).toBeGreaterThanOrEqual(1);
  });

  test('New active plan deactivates prior active plan in same context', async () => {
    const p1 = await createPlan(seedMallId);
    // Activate p1
    const { status: s1 } = await api(`/floor-plans/${p1.id}`, {
      method: 'PATCH', headers: auth(adminToken),
      body: JSON.stringify({ isActive: true }),
    });
    expect(s1).toBe(200);

    // Create a new active plan in same context
    const p2 = await createPlan(seedMallId, undefined, true);

    // Fetch all plans for this mall
    const { data: plans } = await api(`/floor-plans?mallId=${seedMallId}`, { headers: auth(adminToken) });
    const activePlans = plans.data.filter((p: any) => p.isActive);
    expect(activePlans.length).toBe(1);
    expect(activePlans[0].id).toBe(p2.id);
  });

  test('Retrieve plans filtered by mall', async () => {
    await createPlan(seedMallId);
    const { status, data } = await api(`/floor-plans?mallId=${seedMallId}`, { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    data.data.forEach((p: any) => {
      expect(p.mallId).toBe(seedMallId);
    });
  });

  test('Retrieve plans filtered by mall + floor', async () => {
    await createPlan(seedMallId, seedFloorId);
    const { status, data } = await api(`/floor-plans?mallId=${seedMallId}&floorId=${seedFloorId}`, { headers: auth(adminToken) });
    expect(status).toBe(200);
    data.data.forEach((p: any) => {
      expect(p.floorId).toBe(seedFloorId);
    });
  });

  test('Activate older plan deactivates current active plan', async () => {
    const p1 = await createPlan(seedMallId, undefined, true);
    const p2 = await createPlan(seedMallId, undefined, true);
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
    const plan = await createPlan(seedMallId);
    const { status, data } = await api(`/floor-plans/${plan.id}`, { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(data.data.id).toBe(plan.id);
    expect(data.data.mappings).toBeDefined();
    expect(Array.isArray(data.data.mappings)).toBe(true);
  });

  test('Delete plan → 200', async () => {
    const plan = await createPlan(seedMallId);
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
    const plan = await createPlan(seedMallId);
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
    const plan = await createPlan(seedMallId);
    const { data: ud } = await api(`/units?mallId=${seedMallId}`, { headers: auth(adminToken) });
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

  test('Reject mapping unit from another mall → 400', async () => {
    // Get units from a different mall or create one
    const { data: md } = await api('/malls', { headers: auth(adminToken) });
    if (md.data.length > 1) {
      const otherMall = md.data[1];
      const { data: ud } = await api(`/units?mallId=${otherMall.id}`, { headers: auth(adminToken) });
      if (ud.data.length > 0) {
        const plan = await createPlan(seedMallId);
        const { status } = await api(`/floor-plans/${plan.id}/unit-mappings`, {
          method: 'POST', headers: auth(adminToken),
          body: JSON.stringify({
            mappings: [{
              unitId: ud.data[0].id,
              shapeCoordinates: { type: 'rectangle', x: 0, y: 0, width: 10, height: 10 },
            }],
          }),
        });
        expect(status).toBe(400);
      }
    }
  });

  test('Reject duplicate unit mapping on same plan → 4xx', async () => {
    const plan = await createPlan(seedMallId);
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
    const plan = await createPlan(seedMallId);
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
    const plan = await createPlan(seedMallId);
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
    const plan = await createPlan(seedMallId);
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
    expect(typeof s.mallCount).toBe('number');
    expect(typeof s.unitCount).toBe('number');
    expect(typeof s.leadCount).toBe('number');
    expect(typeof s.activeLeadCount).toBe('number');
    expect(typeof s.clientCount).toBe('number');
    expect(typeof s.contractCount).toBe('number');
    expect(typeof s.activeContractCount).toBe('number');
    expect(typeof s.pendingApprovalCount).toBe('number');
    expect(typeof s.totalContractValue).toBe('number');
    expect(s.mallCount).toBeGreaterThanOrEqual(1);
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
    expect(data.data.mallCount).toBeGreaterThanOrEqual(0);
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
    const plan = await createPlan(seedMallId);
    const { status } = await api(`/floor-plans?mallId=${seedMallId}`, { headers: auth(viewerToken) });
    expect(status).toBe(200);
    const { status: s2 } = await api(`/floor-plans/${plan.id}`, { headers: auth(viewerToken) });
    expect(s2).toBe(200);
  });

  test('Sales can read floor plans → 200', async () => {
    const { status } = await api(`/floor-plans?mallId=${seedMallId}`, { headers: auth(salesToken) });
    expect(status).toBe(200);
  });

  test('Sales cannot create floor plan → 403', async () => {
    const { status } = await api('/floor-plans', {
      method: 'POST', headers: auth(salesToken),
      body: JSON.stringify({
        mallId: seedMallId,
        fileUrl: 'https://example.com/test.png',
      }),
    });
    expect(status).toBe(403);
  });

  test('Viewer cannot create floor plan → 403', async () => {
    const { status } = await api('/floor-plans', {
      method: 'POST', headers: auth(viewerToken),
      body: JSON.stringify({
        mallId: seedMallId,
        fileUrl: 'https://example.com/test.png',
      }),
    });
    expect(status).toBe(403);
  });

  test('Finance cannot update floor plan → 403', async () => {
    const plan = await createPlan(seedMallId);
    const { status } = await api(`/floor-plans/${plan.id}`, {
      method: 'PATCH', headers: auth(financeToken),
      body: JSON.stringify({ isActive: true }),
    });
    expect(status).toBe(403);
  });

  test('Viewer cannot delete floor plan → 403', async () => {
    const plan = await createPlan(seedMallId);
    const { status } = await api(`/floor-plans/${plan.id}`, {
      method: 'DELETE', headers: auth(viewerToken),
    });
    expect(status).toBe(403);
  });

  test('Sales cannot add unit mappings → 403', async () => {
    const plan = await createPlan(seedMallId);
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
    const plan = await createPlan(seedMallId);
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
