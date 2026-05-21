/**
 * Sprint 1.5 - Integration Tests for Property CRM API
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
import { reseedDatabase } from './helpers/reseed';

const API = 'http://127.0.0.1:3001';

// Tokens
let adminToken: string;

// IDs from seed data (discovered at runtime)
let seedPropertyId: string; // CPM - Central Plaza Property
let seedProperty2Id: string; // SSC - Sunset Shopping Center

// Track created units for cleanup
const createdUnitIds: string[] = [];

// ─── Test Isolation: Reseed database before all tests ──────────────────
beforeAll(async () => {
  await reseedDatabase();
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
      propertyId: seedProperty2Id,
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
      body: JSON.stringify({ email: 'admin@propertycrm.com', password: 'Admin@123' }),
    });

    expect(status).toBe(200);
    expect(data.data.accessToken).toBeTruthy();
    adminToken = data.data.accessToken;
  });

  test('GET /properties - discover seed property IDs', async () => {
    const { status, data } = await api('/properties', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);

    const cpm = data.data.find((m: any) => m.code === 'CPM');
    const ssc = data.data.find((m: any) => m.code === 'SSC');

    expect(cpm).toBeDefined();
    expect(ssc).toBeDefined();

    seedPropertyId = cpm.id;
    seedProperty2Id = ssc.id;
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

  test('GET /units?search=CPM&propertyId=<id> — combined search + propertyId filter', async () => {
    const { status, data } = await api(
      `/units?search=CPM&propertyId=${seedPropertyId}`,
      { headers: authHeader(adminToken) },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    for (const unit of data.data) {
      expect(unit.propertyId).toBe(seedPropertyId);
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

// ─── Test Suite 4: Dashboard Property Filter ─────────────────────────────────────

describe('Sprint 1.5 - Dashboard Property Filter', () => {
  test('GET /dashboard/summary — returns data without propertyId', async () => {
    const { status, data } = await api('/dashboard/summary', {
      headers: authHeader(adminToken),
    });
    expect(status).toBe(200);
    expect(data.data.unitCount).toBeGreaterThan(0);
  });

  test('GET /dashboard/summary?propertyId=<id> — filters by property', async () => {
    const { status, data } = await api(`/dashboard/summary?propertyId=${seedPropertyId}`, {
      headers: authHeader(adminToken),
    });
    expect(status).toBe(200);
    // CPM has 3 units in seed data
    expect(data.data.unitCount).toBe(3);
    // propertyCount should be 1 when filtered
    expect(data.data.propertyCount).toBe(1);
  });

  test('GET /dashboard/summary?propertyId=<id> — returns 0 for property with no units', async () => {
    // Create a new property with no units
    const propertyRes = await api('/properties', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        name: 'Empty Property',
        code: `EM${Date.now().toString(36).toUpperCase()}`,
        address: 'Nowhere',
        hasFloors: false,
      }),
    });
    expect(propertyRes.status).toBe(201);
    const emptyPropertyId = propertyRes.data.data.id;

    const { status, data } = await api(`/dashboard/summary?propertyId=${emptyPropertyId}`, {
      headers: authHeader(adminToken),
    });
    expect(status).toBe(200);
    expect(data.data.unitCount).toBe(0);
    expect(data.data.propertyCount).toBe(1);
  });

  test('GET /dashboard/occupancy?propertyId=<id> — filters occupancy by property', async () => {
    const { status, data } = await api(`/dashboard/occupancy?propertyId=${seedPropertyId}`, {
      headers: authHeader(adminToken),
    });
    expect(status).toBe(200);
    expect(data.data.totalUnits).toBe(3);
    expect(data.data.contractedUnits).toBe(1);
    expect(data.data.availableUnits).toBe(1);
    expect(data.data.unrentableUnits).toBe(1);
  });

  test('GET /dashboard/occupancy — returns all units without propertyId', async () => {
    const { status, data } = await api('/dashboard/occupancy', {
      headers: authHeader(adminToken),
    });
    expect(status).toBe(200);
    expect(data.data.totalUnits).toBeGreaterThanOrEqual(3);
  });
});

// ─── Test Suite 5: CSV Export ────────────────────────────────────────────────

describe('Sprint 1.5 - CSV Export', () => {
  test('GET /properties/export — returns CSV content', async () => {
    const res = await fetch(`${API}/properties/export`, {
      headers: authHeader(adminToken),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    const text = await res.text();
    expect(text).toContain('id,name,code,address,description,hasFloors,createdAt,updatedAt');
    expect(text).toContain('CPM');
    expect(text).toContain('SSC');
  });

  test('GET /floors/export — returns CSV content', async () => {
    const res = await fetch(`${API}/floors/export`, {
      headers: authHeader(adminToken),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    const text = await res.text();
    expect(text).toContain('id,property_code,property_name,name,floorNumber,createdAt,updatedAt');
    expect(text).toContain('CPM');
  });

  test('GET /units/export — returns CSV content', async () => {
    const res = await fetch(`${API}/units/export`, {
      headers: authHeader(adminToken),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    const text = await res.text();
    expect(text).toContain('property_code,floor_number,unit_name,unit_number,unit_code');
    expect(text).toContain('CPM');
  });
});

// ─── Test Suite 6: CSV Import Units ──────────────────────────────────────────

describe('Sprint 1.5 - CSV Import Units', () => {
  test('GET /units/import/template — returns template CSV', async () => {
    const res = await fetch(`${API}/units/import/template`, {
      headers: authHeader(adminToken),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    const text = await res.text();
    expect(text).toContain('property_code,floor_number,unit_name');
    expect(text).toContain('CPM');
  });

  test('POST /units/import — imports valid CSV successfully', async () => {
    const csv = `property_code,floor_number,unit_name,unit_number,unit_code,internal_area,external_area,rent_price_internal,rent_price_external,service_price_internal,service_price_external,marketing_percentage,insurance_type,insurance_value,status
SSC,,Import Test Unit 1,ITU-001,SSC-ITU-001,100,10,50000,60000,5000,6000,5,fixed_amount,5000,Available`;

    const { status, data } = await api('/units/import', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({ csv }),
    });

    expect(status).toBe(201);
    expect(data.data.totalRows).toBe(1);
    expect(data.data.importedRows).toBe(1);
    expect(data.data.failedRows).toBe(0);
    expect(data.data.errors).toEqual([]);
  });

  test('POST /units/import — reports errors for invalid rows', async () => {
    const csv = `property_code,floor_number,unit_name,unit_number,unit_code,internal_area,external_area,rent_price_internal,rent_price_external,service_price_internal,service_price_external,marketing_percentage,insurance_type,insurance_value,status
INVALID_PROPERTY,,Bad Property Unit,BMU-001,BMU-001,100,0,50000,0,5000,0,5,fixed_amount,5000,Available`;

    const { status, data } = await api('/units/import', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({ csv }),
    });

    expect(status).toBe(201);
    expect(data.data.totalRows).toBe(1);
    expect(data.data.importedRows).toBe(0);
    expect(data.data.failedRows).toBe(1);
    expect(data.data.errors.length).toBe(1);
    expect(data.data.errors[0].errors.some((e: string) => e.includes('not found'))).toBe(true);
  });

  test('POST /units/import — rejects invalid insurance_type', async () => {
    const csv = `property_code,floor_number,unit_name,unit_number,unit_code,internal_area,external_area,rent_price_internal,rent_price_external,service_price_internal,service_price_external,marketing_percentage,insurance_type,insurance_value,status
SSC,,Bad Insurance Unit,BIU-001,SSC-BIU-001,100,0,50000,0,5000,0,5,invalid_type,5000,Available`;

    const { status, data } = await api('/units/import', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({ csv }),
    });

    expect(status).toBe(201);
    expect(data.data.failedRows).toBe(1);
    expect(data.data.errors[0].errors.some((e: string) => e.includes('insurance_type'))).toBe(true);
  });

  test('POST /units/import — rejects invalid status', async () => {
    const csv = `property_code,floor_number,unit_name,unit_number,unit_code,internal_area,external_area,rent_price_internal,rent_price_external,service_price_internal,service_price_external,marketing_percentage,insurance_type,insurance_value,status
SSC,,Bad Status Unit,BSU-001,SSC-BSU-001,100,0,50000,0,5000,0,5,fixed_amount,5000,InvalidStatus`;

    const { status, data } = await api('/units/import', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({ csv }),
    });

    expect(status).toBe(201);
    expect(data.data.failedRows).toBe(1);
    expect(data.data.errors[0].errors.some((e: string) => e.includes('status'))).toBe(true);
  });

  test('POST /units/import — rejects negative numeric values', async () => {
    const csv = `property_code,floor_number,unit_name,unit_number,unit_code,internal_area,external_area,rent_price_internal,rent_price_external,service_price_internal,service_price_external,marketing_percentage,insurance_type,insurance_value,status
SSC,,Negative Area Unit,NAU-001,SSC-NAU-001,-50,0,50000,0,5000,0,5,fixed_amount,5000,Available`;

    const { status, data } = await api('/units/import', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({ csv }),
    });

    expect(status).toBe(201);
    expect(data.data.failedRows).toBe(1);
    expect(data.data.errors[0].errors.some((e: string) => e.includes('internal_area'))).toBe(true);
  });

  test('POST /units/import — rejects marketing_percentage > 100', async () => {
    const csv = `property_code,floor_number,unit_name,unit_number,unit_code,internal_area,external_area,rent_price_internal,rent_price_external,service_price_internal,service_price_external,marketing_percentage,insurance_type,insurance_value,status
SSC,,High Marketing Unit,HMU-001,SSC-HMU-001,100,0,50000,0,5000,0,150,fixed_amount,5000,Available`;

    const { status, data } = await api('/units/import', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({ csv }),
    });

    expect(status).toBe(201);
    expect(data.data.failedRows).toBe(1);
    expect(data.data.errors[0].errors.some((e: string) => e.includes('marketing_percentage'))).toBe(true);
  });

  test('POST /units/import — rejects duplicate unit_code within property', async () => {
    const csv = `property_code,floor_number,unit_name,unit_number,unit_code,internal_area,external_area,rent_price_internal,rent_price_external,service_price_internal,service_price_external,marketing_percentage,insurance_type,insurance_value,status
SSC,,Dup Code Unit 1,DCU-001,SSC-DCU-001,100,0,50000,0,5000,0,5,fixed_amount,5000,Available
SSC,,Dup Code Unit 2,DCU-002,SSC-DCU-001,200,0,60000,0,6000,0,5,fixed_amount,5000,Available`;

    const { status, data } = await api('/units/import', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({ csv }),
    });

    expect(status).toBe(201);
    expect(data.data.totalRows).toBe(2);
    expect(data.data.importedRows).toBe(1);
    expect(data.data.failedRows).toBe(1);
    expect(data.data.errors[0].errors.some((e: string) => e.includes('already exists') || e.includes('duplicated'))).toBe(true);
  });

  test('POST /units/import — mixed success and failure rows', async () => {
    const csv = `property_code,floor_number,unit_name,unit_number,unit_code,internal_area,external_area,rent_price_internal,rent_price_external,service_price_internal,service_price_external,marketing_percentage,insurance_type,insurance_value,status
SSC,,Good Unit 1,GU1-001,SSC-GU1-001,100,0,50000,0,5000,0,5,fixed_amount,5000,Available
INVALID,,Bad Property Unit,BMU-002,BMU-002,100,0,50000,0,5000,0,5,fixed_amount,5000,Available
SSC,,Good Unit 2,GU2-001,SSC-GU2-001,200,0,60000,0,6000,0,5,fixed_amount,5000,Available`;

    const { status, data } = await api('/units/import', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({ csv }),
    });

    expect(status).toBe(201);
    expect(data.data.totalRows).toBe(3);
    expect(data.data.importedRows).toBe(2);
    expect(data.data.failedRows).toBe(1);
  });
});
