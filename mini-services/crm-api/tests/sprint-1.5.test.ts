/**
 * Sprint 1.5 - Integration Tests for Mall CRM API
 *
 * Tests for:
 *   - Unit search (server-side filtering)
 *   - Marketing percentage validation (0-100 range)
 *   - Insurance type & value validation
 *
 * Prerequisites:
 *   - The CRM API server must be running on port 3001
 *   - The database must be seeded (bun run seed)
 *   - Run with: bun test tests/sprint-1.5.test.ts
 */

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';

const API = 'http://127.0.0.1:3001';

// Tokens
let adminToken: string;

// IDs from seed data (discovered at runtime)
let seedMallId: string; // CPM - Central Plaza Mall
let seedMall2Id: string; // SSC - Sunset Shopping Center

// Track created units for cleanup
const createdUnitIds: string[] = [];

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

// ─── Helper ──────────────────────────────────────────────────────────────────

async function api(path: string, options: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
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

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

/** Create a unit with minimal required fields + optional overrides */
async function createTestUnit(overrides: Record<string, any> = {}) {
  const suffix = Date.now().toString(36).toUpperCase();
  const unitCode = overrides.unitCode || `S15-${suffix}-001`;

  const { status, data } = await api('/units', {
    method: 'POST',
    headers: authHeader(adminToken),
    body: JSON.stringify({
      mallId: seedMall2Id,
      floorId: null,
      unitName: `Sprint 1.5 Test Unit ${suffix}`,
      unitNumber: `T-${suffix}`,
      unitCode,
      internalArea: 50,
      externalArea: 0,
      rentPriceInternal: 100000,
      rentPriceExternal: 0,
      servicePriceInternal: 15000,
      servicePriceExternal: 0,
      marketingPercentage: 5,
      insuranceType: 'fixed_amount',
      insuranceValue: 5000,
      status: 'Available',
      ...overrides,
    }),
  });

  if (status === 201 && data.data?.id) {
    createdUnitIds.push(data.data.id);
  }

  return { status, data };
}

/** Cleanup: delete all test units created during this test run */
async function cleanupUnits() {
  for (const id of createdUnitIds) {
    await api(`/units/${id}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });
  }
  createdUnitIds.length = 0;
}

// ─── Setup ───────────────────────────────────────────────────────────────────

describe('Sprint 1.5 - Setup', () => {
  test('POST /auth/login - admin login success', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@mallcrm.com', password: 'Admin@123' }),
    });

    expect(status).toBe(200);
    expect(data.data.accessToken).toBeTruthy();
    adminToken = data.data.accessToken;
  });

  test('GET /malls - discover seed mall IDs', async () => {
    const { status, data } = await api('/malls', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);

    const cpm = data.data.find((m: any) => m.code === 'CPM');
    const ssc = data.data.find((m: any) => m.code === 'SSC');

    expect(cpm).toBeDefined();
    expect(ssc).toBeDefined();

    seedMallId = cpm.id;
    seedMall2Id = ssc.id;
  });

  afterAll(async () => {
    await cleanupUnits();
  });
});

// ─── Test Suite 1: Unit Search (server-side) ─────────────────────────────────

describe('Sprint 1.5 - Unit Search', () => {
  test('GET /units?search=CPM-GF — finds units matching unitCode', async () => {
    const { status, data } = await api('/units?search=CPM-GF', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(2);
    for (const unit of data.data) {
      expect(unit.unitCode).toContain('CPM-GF');
    }
  });

  test('GET /units?search=Luxury — finds units matching unitName', async () => {
    const { status, data } = await api('/units?search=Luxury', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    for (const unit of data.data) {
      expect(unit.unitName).toContain('Luxury');
    }
  });

  test('GET /units?search=GF-001 — finds units matching unitNumber', async () => {
    const { status, data } = await api('/units?search=GF-001', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    // GF-001 is a unitNumber; it may also appear in unitCode
    const hasMatch = data.data.some(
      (u: any) => u.unitNumber.includes('GF-001') || u.unitCode.includes('GF-001'),
    );
    expect(hasMatch).toBe(true);
  });

  test('GET /units?search=NonExistentSearchXYZ — returns empty array', async () => {
    const { status, data } = await api('/units?search=NonExistentSearchXYZ', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBe(0);
  });

  test('GET /units?search=CPM&status=Available — combined search + filter', async () => {
    const { status, data } = await api('/units?search=CPM&status=Available', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    for (const unit of data.data) {
      // Every unit should match the search term in at least one field
      const matchesSearch =
        unit.unitCode?.includes('CPM') ||
        unit.unitName?.includes('CPM') ||
        unit.unitNumber?.includes('CPM');
      expect(matchesSearch).toBe(true);
      expect(unit.status).toBe('Available');
    }
  });

  test('GET /units?search=CPM&mallId=<id> — combined search + mallId filter', async () => {
    const { status, data } = await api(
      `/units?search=CPM&mallId=${seedMallId}`,
      { headers: authHeader(adminToken) },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    for (const unit of data.data) {
      expect(unit.mallId).toBe(seedMallId);
      const matchesSearch =
        unit.unitCode?.includes('CPM') ||
        unit.unitName?.includes('CPM') ||
        unit.unitNumber?.includes('CPM');
      expect(matchesSearch).toBe(true);
    }
  });
});

// ─── Test Suite 2: Marketing Percentage Validation ───────────────────────────

describe('Sprint 1.5 - Marketing Percentage Validation', () => {
  test('POST /units with marketingPercentage=-1 → 400 rejected', async () => {
    const { status } = await createTestUnit({ marketingPercentage: -1 });
    expect(status).toBe(400);
  });

  test('POST /units with marketingPercentage=101 → 400 rejected', async () => {
    const { status } = await createTestUnit({ marketingPercentage: 101 });
    expect(status).toBe(400);
  });

  test('POST /units with marketingPercentage=0 → 201 accepted', async () => {
    const { status, data } = await createTestUnit({ marketingPercentage: 0 });
    expect(status).toBe(201);
    expect(data.data.marketingPercentage).toBe(0);
  });

  test('POST /units with marketingPercentage=100 → 201 accepted', async () => {
    const { status, data } = await createTestUnit({ marketingPercentage: 100 });
    expect(status).toBe(201);
    expect(data.data.marketingPercentage).toBe(100);
  });

  test('PATCH /units/:id with marketingPercentage=50 → 200 accepted', async () => {
    // Create a unit first
    const createRes = await createTestUnit({ marketingPercentage: 0 });
    expect(createRes.status).toBe(201);
    const unitId = createRes.data.data.id;

    // Update marketingPercentage
    const { status, data } = await api(`/units/${unitId}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({ marketingPercentage: 50 }),
    });

    expect(status).toBe(200);
    expect(data.data.marketingPercentage).toBe(50);
  });

  test('PATCH /units/:id with marketingPercentage=150 → 400 rejected', async () => {
    // Create a unit first
    const createRes = await createTestUnit({ marketingPercentage: 5 });
    expect(createRes.status).toBe(201);
    const unitId = createRes.data.data.id;

    // Try invalid update
    const { status, data } = await api(`/units/${unitId}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({ marketingPercentage: 150 }),
    });

    expect(status).toBe(400);
  });
});

// ─── Test Suite 3: Insurance Type & Value Validation ─────────────────────────

describe('Sprint 1.5 - Insurance Type & Value Validation', () => {
  test('POST /units with insurance_type=fixed_amount, insurance_value=0 → 201 accepted', async () => {
    const { status, data } = await createTestUnit({
      insuranceType: 'fixed_amount',
      insuranceValue: 0,
    });
    expect(status).toBe(201);
    expect(data.data.insuranceType).toBe('fixed_amount');
    expect(data.data.insuranceValue).toBe(0);
  });

  test('POST /units with insurance_type=fixed_amount, insurance_value=10000 → 201 accepted', async () => {
    const { status, data } = await createTestUnit({
      insuranceType: 'fixed_amount',
      insuranceValue: 10000,
    });
    expect(status).toBe(201);
    expect(data.data.insuranceType).toBe('fixed_amount');
    expect(data.data.insuranceValue).toBe(10000);
  });

  test('POST /units with insurance_type=percentage_of_rent, insurance_value=0 → 201 accepted', async () => {
    const { status, data } = await createTestUnit({
      insuranceType: 'percentage_of_rent',
      insuranceValue: 0,
    });
    expect(status).toBe(201);
    expect(data.data.insuranceType).toBe('percentage_of_rent');
    expect(data.data.insuranceValue).toBe(0);
  });

  test('POST /units with insurance_type=percentage_of_rent, insurance_value=100 → 201 accepted', async () => {
    const { status, data } = await createTestUnit({
      insuranceType: 'percentage_of_rent',
      insuranceValue: 100,
    });
    expect(status).toBe(201);
    expect(data.data.insuranceType).toBe('percentage_of_rent');
    expect(data.data.insuranceValue).toBe(100);
  });

  test('POST /units with insurance_type=percentage_of_rent, insurance_value=101 → 400 rejected', async () => {
    const { status } = await createTestUnit({
      insuranceType: 'percentage_of_rent',
      insuranceValue: 101,
    });
    expect(status).toBe(400);
  });

  test('POST /units with insurance_type=percentage_of_rent, insurance_value=-1 → 400 rejected (via @Min)', async () => {
    const { status } = await createTestUnit({
      insuranceType: 'percentage_of_rent',
      insuranceValue: -1,
    });
    expect(status).toBe(400);
  });

  test('POST /units with insurance_type=invalid_type → 400 rejected', async () => {
    const { status } = await createTestUnit({
      insuranceType: 'invalid_type',
    });
    expect(status).toBe(400);
  });

  test('PATCH /units/:id changing insurance_type to percentage_of_rent with insurance_value=50 → 200 accepted', async () => {
    // Create a unit with fixed_amount first
    const createRes = await createTestUnit({
      insuranceType: 'fixed_amount',
      insuranceValue: 5000,
    });
    expect(createRes.status).toBe(201);
    const unitId = createRes.data.data.id;

    // Patch to percentage_of_rent with valid value
    const { status, data } = await api(`/units/${unitId}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        insuranceType: 'percentage_of_rent',
        insuranceValue: 50,
      }),
    });

    expect(status).toBe(200);
    expect(data.data.insuranceType).toBe('percentage_of_rent');
    expect(data.data.insuranceValue).toBe(50);
  });

  test('PATCH /units/:id setting insurance_value=150 when existing type is percentage_of_rent → 400 rejected', async () => {
    // Create a unit with percentage_of_rent
    const createRes = await createTestUnit({
      insuranceType: 'percentage_of_rent',
      insuranceValue: 10,
    });
    expect(createRes.status).toBe(201);
    const unitId = createRes.data.data.id;

    // Try setting insurance_value=150 (exceeds 100 for percentage_of_rent)
    const { status } = await api(`/units/${unitId}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({ insuranceValue: 150 }),
    });

    expect(status).toBe(400);
  });
});
