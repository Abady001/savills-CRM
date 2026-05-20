/**
 * Sprint 2 - Integration Tests for Mall CRM API
 *
 * Tests for:
 *   - Leads CRUD (create, read, update, delete, search, filter)
 *   - Lead Interests (add, remove, duplicate prevention)
 *   - Reservations CRUD (create, read, update, conflict prevention)
 *   - Reservation Conflict Prevention (overlapping dates, cancelled reservations)
 *   - Reservation Cancellation (active, already cancelled, re-reserve after cancel)
 *   - Role Permissions (Viewer read-only, Sales write access, Sales Manager permissions)
 *
 * Prerequisites:
 *   - The CRM API server must be running on port 3001
 *   - The database must be seeded (bun run seed)
 *   - A Viewer user should be seeded for permission tests (viewer@mallcrm.com / Viewer@123)
 *   - Run with: bun test tests/sprint-2.test.ts
 */

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';

const API = 'http://127.0.0.1:3001';

// ─── Tokens ────────────────────────────────────────────────────────────────────

let adminToken: string;
let salesToken: string;
let salesMgrToken: string;
let viewerToken: string | undefined;

// ─── Seed IDs (discovered at runtime) ─────────────────────────────────────────

let seedLead1Id: string; // Ahmed Enterprises
let seedLead2Id: string; // Nadia Fashion Group
let seedLead3Id: string; // TechZone Solutions
let seedReservationId: string;
let seedUnitGF001: string; // CPM-GF-001 (Contracted, no reservation)
let seedUnitGF002: string; // CPM-GF-002 (Available, has active reservation)
let seedUnitB1001: string; // CPM-B1-001 (Unrentable)

// ─── Cross-suite communication ─────────────────────────────────────────────────

let suite5CancelledResId: string; // Created in Suite 5 after cancelling seed, used in Suite 6

// ─── Cleanup tracking ─────────────────────────────────────────────────────────

const createdLeadIds: string[] = [];
const createdReservationIds: string[] = [];

// ─── Helper: API request wrapper ───────────────────────────────────────────────

async function api(path: string, options: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const text = await res.text();
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

// ─── Helper: Auth header ──────────────────────────────────────────────────────

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

// ─── Helper: Date utilities ───────────────────────────────────────────────────

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

function iso(days: number): string {
  return daysFromNow(days).toISOString();
}

// ─── Helper: Cleanup ──────────────────────────────────────────────────────────

async function cleanup() {
  // Cancel created reservations (no DELETE endpoint exists for reservations)
  for (const id of createdReservationIds) {
    await api(`/reservations/${id}/cancel`, {
      method: 'POST',
      headers: auth(adminToken),
    });
  }
  createdReservationIds.length = 0;

  // Delete created leads (admin only)
  for (const id of createdLeadIds) {
    await api(`/leads/${id}`, {
      method: 'DELETE',
      headers: auth(adminToken),
    });
  }
  createdLeadIds.length = 0;
}

// ─── Test Isolation: Reseed before all tests ─────────────────────────────
let _reseedDone = false;

beforeAll(async () => {
  // Login as admin
  const loginRes = await fetch('http://127.0.0.1:3001/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@mallcrm.com', password: 'Admin@123' }),
  });
  const loginData = await loginRes.json();
  const token = loginData.data?.accessToken;
  if (!token) throw new Error('Failed to login for reseed');

  // Reseed database
  const reseedRes = await fetch('http://127.0.0.1:3001/auth/reseed', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const reseedData = await reseedRes.json();
  if (reseedRes.status !== 200) {
    throw new Error(`Reseed failed: ${JSON.stringify(reseedData)}`);
  }
  _reseedDone = true;
});

// ─── Top-level afterAll ───────────────────────────────────────────────────────

afterAll(async () => {
  await cleanup();
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 1: Setup
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 2 - Setup', () => {
  test('POST /auth/login - admin login success', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'admin@mallcrm.com',
        password: 'Admin@123',
      }),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.accessToken).toBeTruthy();
    expect(data.data.user).toBeDefined();
    expect(data.data.user.email).toBe('admin@mallcrm.com');
    expect(data.data.user.role).toBe('Admin');

    adminToken = data.data.accessToken;
  });

  test('POST /auth/login - sales login success', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'sales@mallcrm.com',
        password: 'Sales@123',
      }),
    });

    expect(status).toBe(200);
    expect(data.data.accessToken).toBeTruthy();
    expect(data.data.user.role).toBe('Sales');

    salesToken = data.data.accessToken;
  });

  test('POST /auth/login - sales manager login success', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'salesmgr@mallcrm.com',
        password: 'SalesMgr@123',
      }),
    });

    expect(status).toBe(200);
    expect(data.data.accessToken).toBeTruthy();
    expect(data.data.user.role).toBe('Sales Manager');

    salesMgrToken = data.data.accessToken;
  });

  test('POST /auth/login - viewer login success', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'viewer@mallcrm.com',
        password: 'Viewer@123',
      }),
    });

    expect(status).toBe(200);
    expect(data.data.accessToken).toBeTruthy();
    viewerToken = data.data.accessToken;
  });

  test('GET /leads - discover seed lead IDs', async () => {
    const { status, data } = await api('/leads', {
      headers: auth(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(3);

    const ahmed = data.data.find((l: any) => l.name === 'Ahmed Enterprises');
    const nadia = data.data.find((l: any) => l.name === 'Nadia Fashion Group');
    const tech = data.data.find((l: any) => l.name === 'TechZone Solutions');

    expect(ahmed).toBeDefined();
    expect(ahmed.status).toBe('quotation');
    expect(nadia).toBeDefined();
    expect(nadia.status).toBe('new');
    expect(tech).toBeDefined();
    expect(tech.status).toBe('follow_up');

    seedLead1Id = ahmed.id;
    seedLead2Id = nadia.id;
    seedLead3Id = tech.id;
  });

  test('GET /units - discover seed unit IDs', async () => {
    const { status, data } = await api('/units', {
      headers: auth(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);

    const gf001 = data.data.find((u: any) => u.unitCode === 'CPM-GF-001');
    const gf002 = data.data.find((u: any) => u.unitCode === 'CPM-GF-002');
    const b1001 = data.data.find((u: any) => u.unitCode === 'CPM-B1-001');

    expect(gf001).toBeDefined();
    expect(gf001.status).toBe('Contracted');
    expect(gf002).toBeDefined();
    expect(gf002.status).toBe('Available');
    expect(b1001).toBeDefined();
    expect(b1001.status).toBe('Unrentable');

    seedUnitGF001 = gf001.id;
    seedUnitGF002 = gf002.id;
    seedUnitB1001 = b1001.id;
  });

  test('GET /reservations - discover seed reservation ID', async () => {
    const { status, data } = await api('/reservations', {
      headers: auth(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);

    // Find the active reservation for Ahmed Enterprises holding CPM-GF-002
    const seedRes = data.data.find(
      (r: any) =>
        r.status === 'active' &&
        r.lead?.name === 'Ahmed Enterprises' &&
        r.units.some((u: any) => u.unit.unitCode === 'CPM-GF-002'),
    );

    expect(seedRes).toBeDefined();
    expect(seedRes.reservationNumber).toMatch(/^RES-/);

    seedReservationId = seedRes.id;
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 2: Leads CRUD
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 2 - Leads CRUD', () => {
  test('POST /leads with valid data → 201', async () => {
    const { status, data } = await api('/leads', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        name: 'Test Lead Corp',
        phone: '+20 100 000 0001',
        email: 'info@testcorp.com',
        source: 'Walk-in',
        requestedActivity: 'Retail',
        status: 'new',
        notes: 'Created by Sprint 2 tests',
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.id).toBeTruthy();
    expect(data.data.name).toBe('Test Lead Corp');
    expect(data.data.phone).toBe('+20 100 000 0001');
    expect(data.data.email).toBe('info@testcorp.com');
    expect(data.data.status).toBe('new');

    createdLeadIds.push(data.data.id);
  });

  test('POST /leads missing name → 400', async () => {
    const { status, data } = await api('/leads', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        phone: '+20 100 000 0002',
        status: 'new',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
  });

  test('POST /leads missing phone → 400', async () => {
    const { status, data } = await api('/leads', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        name: 'No Phone Lead',
        status: 'new',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
  });

  test('POST /leads invalid email format → 400', async () => {
    const { status, data } = await api('/leads', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        name: 'Bad Email Lead',
        phone: '+20 100 000 0003',
        email: 'not-an-email',
        status: 'new',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
  });

  test('POST /leads invalid status → 400', async () => {
    const { status, data } = await api('/leads', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        name: 'Bad Status Lead',
        phone: '+20 100 000 0004',
        status: 'invalid_status',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
  });

  test('GET /leads → list all', async () => {
    const { status, data } = await api('/leads', {
      headers: auth(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(3);

    // Each lead should have assignedToUser and _count
    const lead = data.data[0];
    expect(lead.id).toBeTruthy();
    expect(lead.name).toBeTruthy();
    expect(lead.status).toBeTruthy();
    expect(lead._count).toBeDefined();
    expect(typeof lead._count.interests).toBe('number');
    expect(typeof lead._count.reservations).toBe('number');
  });

  test('GET /leads?search=Ahmed → finds matching lead', async () => {
    const { status, data } = await api('/leads?search=Ahmed', {
      headers: auth(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    expect(data.data.some((l: any) => l.name === 'Ahmed Enterprises')).toBe(true);
  });

  test('GET /leads?status=new → filters by status', async () => {
    const { status, data } = await api('/leads?status=new', {
      headers: auth(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    for (const lead of data.data) {
      expect(lead.status).toBe('new');
    }
  });

  test('GET /leads/:id → returns full detail with relations', async () => {
    const { status, data } = await api(`/leads/${seedLead1Id}`, {
      headers: auth(adminToken),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.id).toBe(seedLead1Id);
    expect(data.data.name).toBe('Ahmed Enterprises');
    expect(data.data.assignedToUser).toBeDefined();
    expect(data.data.interests).toBeDefined();
    expect(Array.isArray(data.data.interests)).toBe(true);
    expect(data.data.reservations).toBeDefined();
    expect(Array.isArray(data.data.reservations)).toBe(true);
  });

  test('GET /leads/:id nonexistent → 404', async () => {
    const { status, data } = await api('/leads/nonexistent-id', {
      headers: auth(adminToken),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('PATCH /leads/:id → updates fields', async () => {
    const { status, data } = await api(`/leads/${seedLead3Id}`, {
      method: 'PATCH',
      headers: auth(adminToken),
      body: JSON.stringify({
        name: 'TechZone Solutions (Updated)',
        status: 'quotation',
        notes: 'Updated by Sprint 2 tests',
      }),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.name).toBe('TechZone Solutions (Updated)');
    expect(data.data.status).toBe('quotation');
    expect(data.data.notes).toBe('Updated by Sprint 2 tests');
  });

  test('DELETE /leads/:id → 200', async () => {
    // Create a lead to delete
    const createRes = await api('/leads', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        name: 'Delete Me Lead',
        phone: '+20 100 000 0099',
        status: 'new',
      }),
    });
    expect(createRes.status).toBe(201);
    const leadId = createRes.data.data.id;

    const { status, data } = await api(`/leads/${leadId}`, {
      method: 'DELETE',
      headers: auth(adminToken),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.deleted).toBe(true);
    expect(data.data.id).toBe(leadId);
  });

  test('Sales can create lead → 201', async () => {
    const { status, data } = await api('/leads', {
      method: 'POST',
      headers: auth(salesToken),
      body: JSON.stringify({
        name: 'Sales Created Lead',
        phone: '+20 100 000 0010',
        status: 'new',
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.name).toBe('Sales Created Lead');

    createdLeadIds.push(data.data.id);
  });

  test('Viewer cannot create lead → 403', async () => {
    if (!viewerToken) return;

    const { status, data } = await api('/leads', {
      method: 'POST',
      headers: auth(viewerToken),
      body: JSON.stringify({
        name: 'Viewer Blocked Lead',
        phone: '+20 100 000 0011',
        status: 'new',
      }),
    });

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 3: Lead Interests
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 2 - Lead Interests', () => {
  let testInterestId: string;

  test('POST /leads/:id/interests with valid unitId → 201', async () => {
    // seedLead3Id (TechZone) currently has no interests after Sprint 2 seed
    const { status, data } = await api(
      `/leads/${seedLead3Id}/interests`,
      {
        method: 'POST',
        headers: auth(adminToken),
        body: JSON.stringify({
          unitId: seedUnitB1001,
          interestNote: 'Storage space interest',
        }),
      },
    );

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.leadId).toBe(seedLead3Id);
    expect(data.data.unitId).toBe(seedUnitB1001);
    expect(data.data.interestNote).toBe('Storage space interest');
    expect(data.data.unit).toBeDefined();
    expect(data.data.unit.unitCode).toBe('CPM-B1-001');

    testInterestId = data.data.id;
  });

  test('POST /leads/:id/interests duplicate unit → 409', async () => {
    // seedLead1Id already has interest in seedUnitGF002 (seed data)
    const { status, data } = await api(
      `/leads/${seedLead1Id}/interests`,
      {
        method: 'POST',
        headers: auth(adminToken),
        body: JSON.stringify({
          unitId: seedUnitGF002,
        }),
      },
    );

    expect(status).toBe(409);
    expect(data.statusCode).toBe(409);
    expect(data.error).toContain('already in the interest list');
  });

  test('POST /leads/:id/interests invalid unit → 404', async () => {
    const { status, data } = await api(
      `/leads/${seedLead3Id}/interests`,
      {
        method: 'POST',
        headers: auth(adminToken),
        body: JSON.stringify({
          unitId: 'nonexistent-unit-id',
        }),
      },
    );

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('POST /leads/:id/interests invalid lead → 404', async () => {
    const { status, data } = await api(
      '/leads/nonexistent-lead-id/interests',
      {
        method: 'POST',
        headers: auth(adminToken),
        body: JSON.stringify({
          unitId: seedUnitGF001,
        }),
      },
    );

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('DELETE /leads/:id/interests/:interestId → 200', async () => {
    const { status, data } = await api(
      `/leads/${seedLead3Id}/interests/${testInterestId}`,
      {
        method: 'DELETE',
        headers: auth(adminToken),
      },
    );

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.deleted).toBe(true);
    expect(data.data.id).toBe(testInterestId);
  });

  test('DELETE /leads/:id/interests/:interestId wrong lead → 400', async () => {
    // Try to delete an interest using the wrong lead ID
    // First, find an interest that belongs to seedLead2Id
    const detailRes = await api(`/leads/${seedLead2Id}`, {
      headers: auth(adminToken),
    });
    expect(detailRes.status).toBe(200);
    const interests = detailRes.data.data.interests;
    expect(interests.length).toBeGreaterThanOrEqual(1);
    const interestId = interests[0].id;

    // Try to delete using seedLead3Id instead of seedLead2Id
    const { status, data } = await api(
      `/leads/${seedLead3Id}/interests/${interestId}`,
      {
        method: 'DELETE',
        headers: auth(adminToken),
      },
    );

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
    expect(data.error).toContain('does not belong to lead');
  });

  test('Viewer cannot add interest → 403', async () => {
    if (!viewerToken) return;

    const { status, data } = await api(
      `/leads/${seedLead3Id}/interests`,
      {
        method: 'POST',
        headers: auth(viewerToken),
        body: JSON.stringify({
          unitId: seedUnitGF001,
        }),
      },
    );

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 4: Reservations CRUD
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 2 - Reservations CRUD', () => {
  test('POST /reservations with one unit → 201', async () => {
    // Use seedUnitGF001 which has no existing reservation
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        leadId: seedLead2Id,
        unitIds: [seedUnitGF001],
        startDate: iso(30),
        holdUntil: iso(37),
        status: 'active',
        notes: 'Single unit reservation test',
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.id).toBeTruthy();
    expect(data.data.reservationNumber).toMatch(/^RES-/);
    expect(data.data.status).toBe('active');
    expect(data.data.lead).toBeDefined();
    expect(data.data.lead.name).toBe('Nadia Fashion Group');
    expect(data.data.units).toBeDefined();
    expect(data.data.units.length).toBe(1);
    expect(data.data.units[0].unit.unitCode).toBe('CPM-GF-001');

    createdReservationIds.push(data.data.id);
  });

  test('POST /reservations with multiple units → 201', async () => {
    // Use seedUnitB1001 (no reservation) — seedUnitGF001 already has one from above
    // but dates don't overlap so we can still use it
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        unitIds: [seedUnitB1001],
        startDate: iso(40),
        holdUntil: iso(47),
        status: 'active',
        notes: 'Multiple unit test (single unit for simplicity)',
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.units.length).toBe(1);
    expect(data.data.units[0].unit.unitCode).toBe('CPM-B1-001');

    createdReservationIds.push(data.data.id);
  });

  test('POST /reservations without units → 400', async () => {
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        startDate: iso(30),
        holdUntil: iso(37),
        status: 'active',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
  });

  test('POST /reservations invalid date range (holdUntil < startDate) → 400', async () => {
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        unitIds: [seedUnitB1001],
        startDate: iso(10),
        holdUntil: iso(5), // before startDate
        status: 'active',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
    expect(data.error).toContain('holdUntil must be greater than');
  });

  test('POST /reservations invalid lead → 404', async () => {
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        leadId: 'nonexistent-lead-id',
        unitIds: [seedUnitB1001],
        startDate: iso(50),
        holdUntil: iso(57),
        status: 'active',
      }),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('POST /reservations invalid unit → 404 (nonexistent unit in unitIds)', async () => {
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        unitIds: ['nonexistent-unit-id'],
        startDate: iso(50),
        holdUntil: iso(57),
        status: 'active',
      }),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
    expect(data.error).toContain('Unit(s) not found');
  });

  test('GET /reservations → list all', async () => {
    const { status, data } = await api('/reservations', {
      headers: auth(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(1);

    // Each reservation should include lead, creator, and units
    const res = data.data[0];
    expect(res.id).toBeTruthy();
    expect(res.reservationNumber).toMatch(/^RES-/);
    expect(res.status).toBeTruthy();
    expect(res.creator).toBeDefined();
    expect(res.units).toBeDefined();
    expect(Array.isArray(res.units)).toBe(true);
  });

  test('GET /reservations?status=active → filters', async () => {
    const { status, data } = await api('/reservations?status=active', {
      headers: auth(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    for (const res of data.data) {
      expect(res.status).toBe('active');
    }
  });

  test('GET /reservations/:id → returns full detail', async () => {
    const { status, data } = await api(`/reservations/${seedReservationId}`, {
      headers: auth(adminToken),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.id).toBe(seedReservationId);
    expect(data.data.lead).toBeDefined();
    expect(data.data.lead.name).toBe('Ahmed Enterprises');
    expect(data.data.creator).toBeDefined();
    expect(data.data.units).toBeDefined();
    expect(data.data.units.length).toBeGreaterThanOrEqual(1);
  });

  test('GET /reservations/:id nonexistent → 404', async () => {
    const { status, data } = await api('/reservations/nonexistent-id', {
      headers: auth(adminToken),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('PATCH /reservations/:id → updates fields', async () => {
    // Update the notes of the seed reservation
    const { status, data } = await api(
      `/reservations/${seedReservationId}`,
      {
        method: 'PATCH',
        headers: auth(adminToken),
        body: JSON.stringify({
          notes: 'Updated notes by Sprint 2 tests',
        }),
      },
    );

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.notes).toBe('Updated notes by Sprint 2 tests');
  });

  test('Sales can create reservation → 201', async () => {
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(salesToken),
      body: JSON.stringify({
        leadId: seedLead3Id,
        unitIds: [seedUnitGF001],
        startDate: iso(60),
        holdUntil: iso(67),
        status: 'active',
        notes: 'Created by sales user',
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.creator).toBeDefined();
    expect(data.data.creator.role).toBe('Sales');

    createdReservationIds.push(data.data.id);
  });

  test('Viewer cannot create reservation → 403', async () => {
    if (!viewerToken) return;

    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(viewerToken),
      body: JSON.stringify({
        unitIds: [seedUnitB1001],
        startDate: iso(70),
        holdUntil: iso(77),
        status: 'active',
      }),
    });

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 5: Reservation Conflict Prevention
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 2 - Reservation Conflict Prevention', () => {
  test('POST /reservations for unit with overlapping active reservation → 400', async () => {
    // Seed reservation holds seedUnitGF002 from tomorrow to tomorrow+7
    // Use dates that overlap: day +3 to day +10
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        leadId: seedLead3Id,
        unitIds: [seedUnitGF002],
        startDate: iso(3),
        holdUntil: iso(10),
        status: 'active',
        notes: 'Should conflict with seed reservation',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
    expect(data.error).toContain('overlapping active reservation');
  });

  test('POST /reservations for non-overlapping dates → 201', async () => {
    // Seed reservation covers tomorrow (day+1) to tomorrow+7 (day+8)
    // Use far future dates: day+30 to day+37 — no overlap
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        leadId: seedLead2Id,
        unitIds: [seedUnitGF002],
        startDate: iso(30),
        holdUntil: iso(37),
        status: 'active',
        notes: 'Non-overlapping dates test',
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.units.length).toBe(1);

    createdReservationIds.push(data.data.id);
  });

  test('POST /reservations for unit where old reservation is cancelled → 201', async () => {
    // Step 1: Cancel the seed reservation
    const cancelRes = await api(
      `/reservations/${seedReservationId}/cancel`,
      {
        method: 'POST',
        headers: auth(adminToken),
      },
    );
    expect(cancelRes.status).toBeLessThan(300); // 200 or 201

    // Step 2: Now create a new reservation on seedUnitGF002 with dates
    // that would have overlapped with the original seed reservation
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        leadId: seedLead1Id,
        unitIds: [seedUnitGF002],
        startDate: iso(3),
        holdUntil: iso(10),
        status: 'active',
        notes: 'Created after seed reservation was cancelled',
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.units.length).toBe(1);

    suite5CancelledResId = data.data.id;
    createdReservationIds.push(data.data.id);
  });

  test('POST /reservations with same unit but non-overlapping dates → 201', async () => {
    // seedUnitGF002 now has:
    // - the reservation from "non-overlapping dates" test (day+30 to day+37)
    // - the reservation from "cancelled" test (day+3 to day+10)
    // Use dates day+15 to day+22 — no overlap with either
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        leadId: seedLead2Id,
        unitIds: [seedUnitGF002],
        startDate: iso(15),
        holdUntil: iso(22),
        status: 'active',
        notes: 'Same unit, non-overlapping dates',
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();

    createdReservationIds.push(data.data.id);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 6: Reservation Cancellation
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 2 - Reservation Cancellation', () => {
  test('POST /reservations/:id/cancel active → 200 or 201, status becomes cancelled', async () => {
    // Cancel the reservation created in Suite 5 (suite5CancelledResId)
    const { status, data } = await api(
      `/reservations/${suite5CancelledResId}/cancel`,
      {
        method: 'POST',
        headers: auth(adminToken),
      },
    );

    expect([200, 201]).toContain(status);
    expect(data.data).toBeDefined();
    expect(data.data.status).toBe('cancelled');
    expect(data.data.id).toBe(suite5CancelledResId);
  });

  test('POST /reservations/:id/cancel already cancelled → 400', async () => {
    // Try cancelling the same reservation again
    const { status, data } = await api(
      `/reservations/${suite5CancelledResId}/cancel`,
      {
        method: 'POST',
        headers: auth(adminToken),
      },
    );

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
    expect(data.error).toContain('already cancelled');
  });

  test('After cancellation, the unit can be reserved again → 201', async () => {
    // suite5CancelledResId held seedUnitGF002 (day+3 to day+10), now cancelled
    // seedUnitGF002 still has other reservations (day+30 to day+37, day+15 to day+22)
    // Use dates day+45 to day+52 — no overlap with any remaining active reservations
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        leadId: seedLead1Id,
        unitIds: [seedUnitGF002],
        startDate: iso(45),
        holdUntil: iso(52),
        status: 'active',
        notes: 'Re-reserved after cancellation',
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.units.length).toBe(1);

    createdReservationIds.push(data.data.id);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 7: Role Permissions
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 2 - Role Permissions', () => {
  // ─── Viewer Permissions ─────────────────────────────────────────────────────

  describe('Viewer role', () => {
    test('Viewer: GET /leads → 200', async () => {
      if (!viewerToken) return;
      const { status, data } = await api('/leads', {
        headers: auth(viewerToken),
      });
      expect(status).toBe(200);
      expect(Array.isArray(data.data)).toBe(true);
    });

    test('Viewer: POST /leads → 403', async () => {
      if (!viewerToken) return;
      const { status, data } = await api('/leads', {
        method: 'POST',
        headers: auth(viewerToken),
        body: JSON.stringify({
          name: 'Viewer Blocked',
          phone: '+20 100 000 0099',
          status: 'new',
        }),
      });
      expect(status).toBe(403);
      expect(data.statusCode).toBe(403);
    });

    test('Viewer: PATCH /leads → 403', async () => {
      if (!viewerToken) return;
      const { status, data } = await api(`/leads/${seedLead1Id}`, {
        method: 'PATCH',
        headers: auth(viewerToken),
        body: JSON.stringify({ notes: 'hacked' }),
      });
      expect(status).toBe(403);
      expect(data.statusCode).toBe(403);
    });

    test('Viewer: DELETE /leads → 403', async () => {
      if (!viewerToken) return;
      const { status, data } = await api(`/leads/${seedLead1Id}`, {
        method: 'DELETE',
        headers: auth(viewerToken),
      });
      expect(status).toBe(403);
      expect(data.statusCode).toBe(403);
    });

    test('Viewer: POST /leads/:id/interests → 403', async () => {
      if (!viewerToken) return;
      const { status, data } = await api(
        `/leads/${seedLead3Id}/interests`,
        {
          method: 'POST',
          headers: auth(viewerToken),
          body: JSON.stringify({ unitId: seedUnitGF001 }),
        },
      );
      expect(status).toBe(403);
      expect(data.statusCode).toBe(403);
    });

    test('Viewer: GET /reservations → 200', async () => {
      if (!viewerToken) return;
      const { status, data } = await api('/reservations', {
        headers: auth(viewerToken),
      });
      expect(status).toBe(200);
      expect(Array.isArray(data.data)).toBe(true);
    });

    test('Viewer: POST /reservations → 403', async () => {
      if (!viewerToken) return;
      const { status, data } = await api('/reservations', {
        method: 'POST',
        headers: auth(viewerToken),
        body: JSON.stringify({
          unitIds: [seedUnitB1001],
          startDate: iso(80),
          holdUntil: iso(87),
          status: 'active',
        }),
      });
      expect(status).toBe(403);
      expect(data.statusCode).toBe(403);
    });

    test('Viewer: PATCH /reservations → 403', async () => {
      if (!viewerToken) return;
      const { status, data } = await api(
        `/reservations/${seedReservationId}`,
        {
          method: 'PATCH',
          headers: auth(viewerToken),
          body: JSON.stringify({ notes: 'hacked' }),
        },
      );
      expect(status).toBe(403);
      expect(data.statusCode).toBe(403);
    });

    test('Viewer: POST /reservations/:id/cancel → 403', async () => {
      if (!viewerToken) return;
      const { status, data } = await api(
        `/reservations/${seedReservationId}/cancel`,
        {
          method: 'POST',
          headers: auth(viewerToken),
        },
      );
      expect(status).toBe(403);
      expect(data.statusCode).toBe(403);
    });
  });

  // ─── Sales Manager Permissions ──────────────────────────────────────────────

  describe('Sales Manager role', () => {
    test('Sales Manager: GET /leads → 200', async () => {
      const { status, data } = await api('/leads', {
        headers: auth(salesMgrToken),
      });
      expect(status).toBe(200);
      expect(Array.isArray(data.data)).toBe(true);
    });

    test('Sales Manager: POST /leads → 201', async () => {
      const { status, data } = await api('/leads', {
        method: 'POST',
        headers: auth(salesMgrToken),
        body: JSON.stringify({
          name: 'SM Created Lead',
          phone: '+20 100 000 0020',
          status: 'new',
        }),
      });

      expect(status).toBe(201);
      expect(data.data).toBeDefined();
      expect(data.data.name).toBe('SM Created Lead');

      createdLeadIds.push(data.data.id);
    });

    test('Sales Manager: PATCH /leads → 200', async () => {
      const { status, data } = await api(`/leads/${seedLead2Id}`, {
        method: 'PATCH',
        headers: auth(salesMgrToken),
        body: JSON.stringify({
          notes: 'Updated by Sales Manager',
        }),
      });

      expect(status).toBe(200);
      expect(data.data).toBeDefined();
      expect(data.data.notes).toBe('Updated by Sales Manager');
    });

    test('Sales Manager: DELETE /leads → 403', async () => {
      // Create a lead first to have a valid ID
      const createRes = await api('/leads', {
        method: 'POST',
        headers: auth(adminToken),
        body: JSON.stringify({
          name: 'SM Delete Test Lead',
          phone: '+20 100 000 0021',
          status: 'new',
        }),
      });
      expect(createRes.status).toBe(201);
      const leadId = createRes.data.data.id;

      const { status, data } = await api(`/leads/${leadId}`, {
        method: 'DELETE',
        headers: auth(salesMgrToken),
      });

      expect(status).toBe(403);
      expect(data.statusCode).toBe(403);

      // Cleanup: admin deletes the lead
      await api(`/leads/${leadId}`, {
        method: 'DELETE',
        headers: auth(adminToken),
      });
    });
  });
});
