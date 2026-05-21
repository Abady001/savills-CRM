/**
 * Sprint 1 - Integration Tests for Property CRM API
 *
 * Prerequisites:
 *   - The CRM API server must be running on port 3001
 *   - The database must be seeded (bun run seed)
 *   - Run with: bun test
 */

import { describe, test, expect, beforeAll } from 'bun:test';
import { reseedDatabase } from './helpers/reseed';

const API = 'http://127.0.0.1:3001';

// Tokens
let adminToken: string;
let salesToken: string;

// IDs created during tests (for cleanup)
let createdPropertyId: string;
let createdFloorId: string;
let createdUnitId: string;

// IDs from seed data (discovered at runtime)
let seedPropertyId: string; // CPM - Central Plaza Property
let seedProperty2Id: string; // SSC - Sunset Shopping Center
let seedFloorId: string; // Ground Floor of CPM (has units)
let seedFloorB1Id: string; // Basement 1 of CPM (has units)

// ─── Test Isolation: Reseed database before all tests ─────────────────
beforeAll(async () => {
  await reseedDatabase();
});

// ─── Helper ──────────────────────────────────────────────────────────────────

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

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

// ─── Setup ───────────────────────────────────────────────────────────────────

describe('Sprint 1 - Setup & Auth Endpoints', () => {
  test('POST /auth/login - admin login success', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@propertycrm.com', password: 'Admin@123' }),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.accessToken).toBeTruthy();
    expect(data.data.user).toBeDefined();
    expect(data.data.user.email).toBe('admin@propertycrm.com');
    expect(data.data.user.role).toBe('Admin');

    adminToken = data.data.accessToken;
  });

  test('POST /auth/login - sales login success', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'sales@propertycrm.com', password: 'Sales@123' }),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.accessToken).toBeTruthy();
    expect(data.data.user.email).toBe('sales@propertycrm.com');
    expect(data.data.user.role).toBe('Sales');

    salesToken = data.data.accessToken;
  });

  test('POST /auth/login - wrong password returns 401', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@propertycrm.com', password: 'WrongPassword' }),
    });

    expect(status).toBe(401);
    expect(data.error).toBeTruthy();
    expect(data.statusCode).toBe(401);
  });

  test('POST /auth/login - nonexistent email returns 401', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'nobody@example.com', password: 'whatever' }),
    });

    expect(status).toBe(401);
    expect(data.error).toBeTruthy();
    expect(data.statusCode).toBe(401);
  });

  test('POST /auth/login - missing fields returns 400', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({}),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
  });

  test('GET /auth/me - returns current user profile', async () => {
    const { status, data } = await api('/auth/me', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.email).toBe('admin@propertycrm.com');
    expect(data.data.role).toBe('Admin');
    expect(data.data.id).toBeTruthy();
    expect(data.data.createdAt).toBeTruthy();
  });

  test('GET /auth/me - without token returns 401', async () => {
    const { status, data } = await api('/auth/me');

    expect(status).toBe(401);
    expect(data.error).toBeTruthy();
    expect(data.statusCode).toBe(401);
  });

  test('GET /auth/me - invalid token returns 401', async () => {
    const { status, data } = await api('/auth/me', {
      headers: { Authorization: 'Bearer invalid.token.here' },
    });

    expect(status).toBe(401);
    expect(data.statusCode).toBe(401);
  });
});

// ─── Properties CRUD ──────────────────────────────────────────────────────────────

describe('Sprint 1 - Properties CRUD', () => {
  test('GET /properties - lists all properties', async () => {
    const { status, data } = await api('/properties', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(2);

    // Extract seed IDs for later tests
    const cpm = data.data.find((m: any) => m.code === 'CPM');
    const ssc = data.data.find((m: any) => m.code === 'SSC');

    expect(cpm).toBeDefined();
    expect(cpm.name).toBe('Central Plaza Property');
    expect(cpm._count).toBeDefined();
    expect(cpm._count.floors).toBe(2);
    expect(cpm._count.units).toBe(3);

    expect(ssc).toBeDefined();
    expect(ssc.name).toBe('Sunset Shopping Center');

    seedPropertyId = cpm.id;
    seedProperty2Id = ssc.id;
  });

  test('GET /properties/:id - returns property detail with floors and units', async () => {
    const { status, data } = await api(`/properties/${seedPropertyId}`, {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.code).toBe('CPM');
    expect(Array.isArray(data.data.floors)).toBe(true);
    expect(data.data.floors.length).toBe(2);
    expect(Array.isArray(data.data.units)).toBe(true);
    expect(data.data.units.length).toBe(3);

    // Extract seed floor IDs
    const groundFloor = data.data.floors.find(
      (f: any) => f.floorNumber === 1,
    );
    const basementFloor = data.data.floors.find(
      (f: any) => f.floorNumber === -1,
    );
    expect(groundFloor).toBeDefined();
    expect(basementFloor).toBeDefined();

    seedFloorId = groundFloor.id;
    seedFloorB1Id = basementFloor.id;
  });

  test('GET /properties/:id - nonexistent property returns 404', async () => {
    const { status, data } = await api('/properties/nonexistent-id', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('POST /properties - creates a new property', async () => {
    const { status, data } = await api('/properties', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        name: 'Test Integration Property',
        code: 'TIM',
        address: '789 Test Avenue',
        description: 'Created by integration tests',
        hasFloors: true,
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.id).toBeTruthy();
    expect(data.data.code).toBe('TIM');
    expect(data.data.hasFloors).toBe(true);

    createdPropertyId = data.data.id;
  });

  test('POST /properties - duplicate code returns 409', async () => {
    const { status, data } = await api('/properties', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        name: 'Another Property',
        code: 'TIM',
        address: '000 Duplicate Street',
      }),
    });

    expect(status).toBe(409);
    expect(data.statusCode).toBe(409);
    expect(data.error).toContain('already exists');
  });

  test('POST /properties - missing required fields returns 400', async () => {
    const { status, data } = await api('/properties', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({ name: 'Incomplete Property' }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
  });

  test('PATCH /properties/:id - updates property fields', async () => {
    const { status, data } = await api(`/properties/${createdPropertyId}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        name: 'Updated Test Property',
        description: 'Updated description',
      }),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.name).toBe('Updated Test Property');
    expect(data.data.description).toBe('Updated description');
    // Code should remain unchanged
    expect(data.data.code).toBe('TIM');
  });

  test('DELETE /properties/:id - with children returns 400', async () => {
    // CPM has 2 floors and 3 units
    const { status, data } = await api(`/properties/${seedPropertyId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
    expect(data.error).toContain('Cannot delete');
  });

  test('DELETE /properties/:id - without children succeeds (200)', async () => {
    // createdPropertyId has no floors or units
    const { status, data } = await api(`/properties/${createdPropertyId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.deleted).toBe(true);
    expect(data.data.id).toBe(createdPropertyId);
  });

  test('DELETE /properties/:id - already deleted returns 404', async () => {
    const { status, data } = await api(`/properties/${createdPropertyId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('POST /properties - sales role forbidden (403)', async () => {
    const { status, data } = await api('/properties', {
      method: 'POST',
      headers: authHeader(salesToken),
      body: JSON.stringify({
        name: 'Forbidden Property',
        code: 'FBD',
        address: '000 No Access Street',
      }),
    });

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });
});

// ─── Floors CRUD ─────────────────────────────────────────────────────────────

describe('Sprint 1 - Floors CRUD', () => {
  test('GET /properties/:propertyId/floors - lists floors by property', async () => {
    const { status, data } = await api(`/properties/${seedPropertyId}/floors`, {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBe(2);

    // Verify ordered by floorNumber ascending
    expect(data.data[0].floorNumber).toBeLessThanOrEqual(data.data[1].floorNumber);
    // Each floor has _count
    expect(data.data[0]._count).toBeDefined();
    expect(typeof data.data[0]._count.units).toBe('number');
  });

  test('GET /properties/:propertyId/floors - nonexistent property returns 404', async () => {
    const { status, data } = await api('/properties/nonexistent/floors', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('POST /floors - creates a new floor', async () => {
    // Create a floor in SSC (empty property, no floors yet)
    const { status, data } = await api('/floors', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        name: 'Test Floor 2',
        floorNumber: 2,
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.id).toBeTruthy();
    expect(data.data.name).toBe('Test Floor 2');
    expect(data.data.floorNumber).toBe(2);
    expect(data.data.propertyId).toBe(seedProperty2Id);

    createdFloorId = data.data.id;
  });

  test('POST /floors - duplicate floorNumber returns 409', async () => {
    // CPM already has floor number 1
    const { status, data } = await api('/floors', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: seedPropertyId,
        name: 'Duplicate Floor',
        floorNumber: 1,
      }),
    });

    expect(status).toBe(409);
    expect(data.statusCode).toBe(409);
    expect(data.error).toContain('already exists');
  });

  test('POST /floors - for hasFloors=false property returns 400', async () => {
    // First create a no-floors property
    const propertyRes = await api('/properties', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        name: 'No Floors Property',
        code: 'NFM',
        address: '111 Flat Street',
        hasFloors: false,
      }),
    });
    expect(propertyRes.status).toBe(201);
    const noFloorsMallId = propertyRes.data.data.id;

    // Try creating a floor in this property
    const { status, data } = await api('/floors', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: noFloorsMallId,
        name: 'Should Fail',
        floorNumber: 1,
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
    expect(data.error).toContain('does not support floors');

    // Cleanup: delete the no-floors property
    await api(`/properties/${noFloorsMallId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });
  });

  test('PATCH /floors/:id - updates floor fields', async () => {
    const { status, data } = await api(`/floors/${createdFloorId}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        name: 'Updated Test Floor',
        floorNumber: 3,
      }),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.name).toBe('Updated Test Floor');
    expect(data.data.floorNumber).toBe(3);
  });

  test('DELETE /floors/:id - with units returns 400', async () => {
    // seedFloorId (Ground Floor of CPM) has 2 units
    const { status, data } = await api(`/floors/${seedFloorId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
    expect(data.error).toContain('Cannot delete');
  });

  test('DELETE /floors/:id - without units succeeds (200)', async () => {
    // createdFloorId is in SSC and has no units
    const { status, data } = await api(`/floors/${createdFloorId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.deleted).toBe(true);
    expect(data.data.id).toBe(createdFloorId);
  });

  test('DELETE /floors/:id - already deleted returns 404', async () => {
    const { status, data } = await api(`/floors/${createdFloorId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('POST /floors - nonexistent property returns 404', async () => {
    const { status, data } = await api('/floors', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: 'nonexistent-property-id',
        name: 'Orphan Floor',
        floorNumber: 1,
      }),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('POST /floors - sales role forbidden (403)', async () => {
    const { status, data } = await api('/floors', {
      method: 'POST',
      headers: authHeader(salesToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        name: 'Forbidden Floor',
        floorNumber: 10,
      }),
    });

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });
});

// ─── Units CRUD ──────────────────────────────────────────────────────────────

describe('Sprint 1 - Units CRUD', () => {
  test('GET /units - lists all units', async () => {
    const { status, data } = await api('/units', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(3);

    // Each unit includes property and floor relations
    const unit = data.data[0];
    expect(unit.property).toBeDefined();
    expect(unit.property.name).toBeTruthy();
    expect(unit.floor).toBeDefined();
  });

  test('GET /units?propertyId= - filters by property', async () => {
    const { status, data } = await api(
      `/units?propertyId=${seedPropertyId}`,
      { headers: authHeader(adminToken) },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBe(3);
    // All units should belong to CPM
    for (const unit of data.data) {
      expect(unit.propertyId).toBe(seedPropertyId);
    }
  });

  test('GET /units?status= - filters by status', async () => {
    const { status, data } = await api(
      '/units?status=Available',
      { headers: authHeader(adminToken) },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    for (const unit of data.data) {
      expect(unit.status).toBe('Available');
    }
  });

  test('GET /units?status= - filters by Contracted status', async () => {
    const { status, data } = await api(
      '/units?status=Contracted',
      { headers: authHeader(adminToken) },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    for (const unit of data.data) {
      expect(unit.status).toBe('Contracted');
    }
  });

  test('GET /units?propertyId=&status= - combined filters', async () => {
    const { status, data } = await api(
      `/units?propertyId=${seedPropertyId}&status=Available`,
      { headers: authHeader(adminToken) },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    for (const unit of data.data) {
      expect(unit.propertyId).toBe(seedPropertyId);
      expect(unit.status).toBe('Available');
    }
  });

  test('GET /units/:id - returns unit detail', async () => {
    // First find a unit ID from the list
    const listRes = await api(`/units?propertyId=${seedPropertyId}`, {
      headers: authHeader(adminToken),
    });
    const firstUnitId = listRes.data.data[0].id;

    const { status, data } = await api(`/units/${firstUnitId}`, {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.id).toBe(firstUnitId);
    expect(data.data.property).toBeDefined();
    expect(data.data.floor).toBeDefined();
    expect(data.data.unitCode).toBeTruthy();
    expect(data.data.internalArea).toBeGreaterThanOrEqual(0);
    expect(data.data.status).toBeTruthy();
  });

  test('GET /units/:id - nonexistent unit returns 404', async () => {
    const { status, data } = await api('/units/nonexistent-id', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('POST /units - creates a new unit', async () => {
    const { status, data } = await api('/units', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        floorId: null,
        unitName: 'Test Integration Unit',
        unitNumber: 'T-001',
        unitCode: 'SSC-T-001',
        internalArea: 100.5,
        externalArea: 10.0,
        rentPriceInternal: 200000,
        rentPriceExternal: 240000,
        servicePriceInternal: 30000,
        servicePriceExternal: 36000,
        marketingPercentage: 3.5,
        insuranceType: 'fixed_amount',
        insuranceValue: 5000,
        status: 'Available',
      }),
    });

    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    expect(data.data.id).toBeTruthy();
    expect(data.data.unitCode).toBe('SSC-T-001');
    expect(data.data.propertyId).toBe(seedProperty2Id);
    expect(data.data.floorId).toBeNull();
    expect(data.data.internalArea).toBe(100.5);
    expect(data.data.property).toBeDefined();
    expect(data.data.property.code).toBe('SSC');

    createdUnitId = data.data.id;
  });

  test('POST /units - duplicate code in same property returns 409', async () => {
    const { status, data } = await api('/units', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        floorId: null,
        unitName: 'Duplicate Code Unit',
        unitNumber: 'T-002',
        unitCode: 'SSC-T-001',
        internalArea: 50,
        externalArea: 0,
        rentPriceInternal: 100000,
        rentPriceExternal: 0,
        servicePriceInternal: 15000,
        servicePriceExternal: 0,
        marketingPercentage: 2,
        insuranceType: 'fixed_amount',
        insuranceValue: 3000,
        status: 'Available',
      }),
    });

    expect(status).toBe(409);
    expect(data.statusCode).toBe(409);
    expect(data.error).toContain('already exists');
  });

  test('POST /units - negative area returns 400 (validation)', async () => {
    const { status, data } = await api('/units', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        floorId: null,
        unitName: 'Negative Area Unit',
        unitNumber: 'T-003',
        unitCode: 'SSC-T-003',
        internalArea: -10,
        externalArea: 0,
        rentPriceInternal: 0,
        rentPriceExternal: 0,
        servicePriceInternal: 0,
        servicePriceExternal: 0,
        marketingPercentage: 0,
        insuranceType: 'fixed_amount',
        insuranceValue: 0,
        status: 'Available',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
  });

  test('POST /units - negative rent price returns 400 (validation)', async () => {
    const { status, data } = await api('/units', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        floorId: null,
        unitName: 'Negative Rent Unit',
        unitNumber: 'T-004',
        unitCode: 'SSC-T-004',
        internalArea: 50,
        externalArea: 0,
        rentPriceInternal: -100,
        rentPriceExternal: 0,
        servicePriceInternal: 0,
        servicePriceExternal: 0,
        marketingPercentage: 0,
        insuranceType: 'fixed_amount',
        insuranceValue: 0,
        status: 'Available',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
  });

  test('POST /units - invalid status returns 400 (validation)', async () => {
    const { status, data } = await api('/units', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        floorId: null,
        unitName: 'Bad Status Unit',
        unitNumber: 'T-005',
        unitCode: 'SSC-T-005',
        internalArea: 50,
        externalArea: 0,
        rentPriceInternal: 100000,
        rentPriceExternal: 0,
        servicePriceInternal: 0,
        servicePriceExternal: 0,
        marketingPercentage: 0,
        insuranceType: 'fixed_amount',
        insuranceValue: 0,
        status: 'InvalidStatus',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
  });

  test('POST /units - floor/property mismatch returns 400', async () => {
    // Use a floor from CPM but specify SSC as the property
    const { status, data } = await api('/units', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        floorId: seedFloorId, // This floor belongs to CPM, not SSC
        unitName: 'Mismatched Unit',
        unitNumber: 'T-006',
        unitCode: 'SSC-T-006',
        internalArea: 50,
        externalArea: 0,
        rentPriceInternal: 100000,
        rentPriceExternal: 0,
        servicePriceInternal: 0,
        servicePriceExternal: 0,
        marketingPercentage: 0,
        insuranceType: 'fixed_amount',
        insuranceValue: 0,
        status: 'Available',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
    expect(data.error).toContain('does not belong to');
  });

  test('POST /units - nonexistent property returns 404', async () => {
    const { status, data } = await api('/units', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: 'nonexistent-property',
        floorId: null,
        unitName: 'Orphan Unit',
        unitNumber: 'T-007',
        unitCode: 'ORPHAN-001',
        internalArea: 50,
        externalArea: 0,
        rentPriceInternal: 0,
        rentPriceExternal: 0,
        servicePriceInternal: 0,
        servicePriceExternal: 0,
        marketingPercentage: 0,
        insuranceType: 'fixed_amount',
        insuranceValue: 0,
        status: 'Available',
      }),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('POST /units - nonexistent floor returns 404', async () => {
    const { status, data } = await api('/units', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        floorId: 'nonexistent-floor',
        unitName: 'Bad Floor Unit',
        unitNumber: 'T-008',
        unitCode: 'SSC-T-008',
        internalArea: 50,
        externalArea: 0,
        rentPriceInternal: 0,
        rentPriceExternal: 0,
        servicePriceInternal: 0,
        servicePriceExternal: 0,
        marketingPercentage: 0,
        insuranceType: 'fixed_amount',
        insuranceValue: 0,
        status: 'Available',
      }),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('POST /units - floorId in hasFloors=false property returns 400', async () => {
    // Create a no-floors property
    const propertyRes = await api('/properties', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        name: 'No Floors Unit Property',
        code: 'NFUM',
        address: '222 No Floor Street',
        hasFloors: false,
      }),
    });
    expect(propertyRes.status).toBe(201);
    const noFloorsMallId = propertyRes.data.data.id;

    const { status, data } = await api('/units', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: noFloorsMallId,
        floorId: seedFloorId, // floor from CPM
        unitName: 'Bad Combo Unit',
        unitNumber: 'T-009',
        unitCode: 'NFUM-001',
        internalArea: 50,
        externalArea: 0,
        rentPriceInternal: 0,
        rentPriceExternal: 0,
        servicePriceInternal: 0,
        servicePriceExternal: 0,
        marketingPercentage: 0,
        insuranceType: 'fixed_amount',
        insuranceValue: 0,
        status: 'Available',
      }),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
    expect(data.error).toContain('does not support floors');

    // Cleanup
    await api(`/properties/${noFloorsMallId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });
  });

  test('PATCH /units/:id - updates unit fields', async () => {
    const { status, data } = await api(`/units/${createdUnitId}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        unitName: 'Updated Test Unit',
        status: 'Negotiation',
        internalArea: 120.0,
      }),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.unitName).toBe('Updated Test Unit');
    expect(data.data.status).toBe('Negotiation');
    expect(data.data.internalArea).toBe(120.0);
    // unitCode should remain unchanged
    expect(data.data.unitCode).toBe('SSC-T-001');
  });

  test('PATCH /units/:id - update unitCode to duplicate returns 409', async () => {
    // Get a seed unit code from CPM, then try to set createdUnitId to that code
    // within the same property (seedProperty2Id). But we need a different unit in SSC first.
    // Instead, let's test within the same property by first creating another unit.
    const createRes = await api('/units', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        floorId: null,
        unitName: 'Code Conflict Helper',
        unitNumber: 'T-010',
        unitCode: 'SSC-T-010',
        internalArea: 50,
        externalArea: 0,
        rentPriceInternal: 0,
        rentPriceExternal: 0,
        servicePriceInternal: 0,
        servicePriceExternal: 0,
        marketingPercentage: 0,
        insuranceType: 'fixed_amount',
        insuranceValue: 0,
        status: 'Available',
      }),
    });
    expect(createRes.status).toBe(201);
    const helperUnitId = createRes.data.data.id;

    // Try updating helperUnit to use createdUnit's code
    const { status, data } = await api(`/units/${helperUnitId}`, {
      method: 'PATCH',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        unitCode: 'SSC-T-001', // same property, already used by createdUnitId
      }),
    });

    expect(status).toBe(409);
    expect(data.statusCode).toBe(409);
    expect(data.error).toContain('already exists');

    // Cleanup helper unit
    await api(`/units/${helperUnitId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });
  });

  test('DELETE /units/:id - succeeds (200)', async () => {
    const { status, data } = await api(`/units/${createdUnitId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(data.data).toBeDefined();
    expect(data.data.deleted).toBe(true);
    expect(data.data.id).toBe(createdUnitId);
  });

  test('DELETE /units/:id - already deleted returns 404', async () => {
    const { status, data } = await api(`/units/${createdUnitId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });

    expect(status).toBe(404);
    expect(data.statusCode).toBe(404);
  });

  test('POST /units - sales role forbidden (403)', async () => {
    const { status, data } = await api('/units', {
      method: 'POST',
      headers: authHeader(salesToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        floorId: null,
        unitName: 'Forbidden Unit',
        unitNumber: 'T-099',
        unitCode: 'SSC-T-099',
        internalArea: 50,
        externalArea: 0,
        rentPriceInternal: 0,
        rentPriceExternal: 0,
        servicePriceInternal: 0,
        servicePriceExternal: 0,
        marketingPercentage: 0,
        insuranceType: 'fixed_amount',
        insuranceValue: 0,
        status: 'Available',
      }),
    });

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });
});

// ─── Edge Cases & Data Integrity ────────────────────────────────────────────

describe('Sprint 1 - Edge Cases & Data Integrity', () => {
  test('GET /units - no filters returns all units across properties', async () => {
    const { status, data } = await api('/units', {
      headers: authHeader(adminToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    // Seed data has 3 units (all in CPM). We may have created/deleted others.
    // At minimum there should be the 3 seed units.
    expect(data.data.length).toBeGreaterThanOrEqual(3);
  });

  test('GET /units?propertyId= - empty property returns empty array', async () => {
    const { status, data } = await api(
      `/units?propertyId=${seedProperty2Id}`,
      { headers: authHeader(adminToken) },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBe(0);
  });

  test('GET /properties/:propertyId/floors - empty property returns empty array', async () => {
    // SSC should have no floors now (we deleted the test floor)
    const { status, data } = await api(
      `/properties/${seedProperty2Id}/floors`,
      { headers: authHeader(adminToken) },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBe(0);
  });

  test('GET /units - sales can read units (200)', async () => {
    const { status, data } = await api('/units', {
      headers: authHeader(salesToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
  });

  test('GET /properties - sales can read properties (200)', async () => {
    const { status, data } = await api('/properties', {
      headers: authHeader(salesToken),
    });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
  });

  test('GET /properties/:propertyId/floors - sales can read floors (200)', async () => {
    const { status, data } = await api(
      `/properties/${seedPropertyId}/floors`,
      { headers: authHeader(salesToken) },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
  });

  test('PATCH /properties/:id - sales role forbidden (403)', async () => {
    const { status, data } = await api(`/properties/${seedPropertyId}`, {
      method: 'PATCH',
      headers: authHeader(salesToken),
      body: JSON.stringify({ name: 'Hacked!' }),
    });

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });

  test('DELETE /properties/:id - sales role forbidden (403)', async () => {
    const { status, data } = await api(`/properties/${seedProperty2Id}`, {
      method: 'DELETE',
      headers: authHeader(salesToken),
    });

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });

  test('PATCH /floors/:id - sales role forbidden (403)', async () => {
    const { status, data } = await api(`/floors/${seedFloorId}`, {
      method: 'PATCH',
      headers: authHeader(salesToken),
      body: JSON.stringify({ name: 'Hacked Floor!' }),
    });

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });

  test('DELETE /floors/:id - sales role forbidden (403)', async () => {
    const { status, data } = await api(`/floors/${seedFloorId}`, {
      method: 'DELETE',
      headers: authHeader(salesToken),
    });

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });

  test('PATCH /units/:id - sales role forbidden (403)', async () => {
    // Need a valid unit ID - get from list
    const listRes = await api(`/units?propertyId=${seedPropertyId}`, {
      headers: authHeader(adminToken),
    });
    const unitId = listRes.data.data[0].id;

    const { status, data } = await api(`/units/${unitId}`, {
      method: 'PATCH',
      headers: authHeader(salesToken),
      body: JSON.stringify({ unitName: 'Hacked Unit!' }),
    });

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });

  test('DELETE /units/:id - sales role forbidden (403)', async () => {
    // Need a valid unit ID
    const listRes = await api(`/units?propertyId=${seedPropertyId}`, {
      headers: authHeader(adminToken),
    });
    const unitId = listRes.data.data[0].id;

    const { status, data } = await api(`/units/${unitId}`, {
      method: 'DELETE',
      headers: authHeader(salesToken),
    });

    expect(status).toBe(403);
    expect(data.statusCode).toBe(403);
  });

  test('GET /units?floorId= - filters by floor', async () => {
    // Get units on Ground Floor of CPM (should have 2 units: GF-001, GF-002)
    const { status, data } = await api(
      `/units?floorId=${seedFloorId}`,
      { headers: authHeader(adminToken) },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBe(2);
    for (const unit of data.data) {
      expect(unit.floorId).toBe(seedFloorId);
    }
  });

  test('POST /units - same code in different properties is allowed', async () => {
    // CPM has unit 'CPM-GF-001'. Create a unit in SSC with same unitCode.
    // Actually, let's use a code that exists in CPM but not SSC
    const { status, data } = await api('/units', {
      method: 'POST',
      headers: authHeader(adminToken),
      body: JSON.stringify({
        propertyId: seedProperty2Id,
        floorId: null,
        unitName: 'Cross Property Same Code',
        unitNumber: 'CM-001',
        unitCode: 'CPM-GF-001', // same code as existing unit in CPM
        internalArea: 50,
        externalArea: 0,
        rentPriceInternal: 0,
        rentPriceExternal: 0,
        servicePriceInternal: 0,
        servicePriceExternal: 0,
        marketingPercentage: 0,
        insuranceType: 'fixed_amount',
        insuranceValue: 0,
        status: 'Available',
      }),
    });

    // This should succeed because unitCode uniqueness is scoped to propertyId
    expect(status).toBe(201);
    expect(data.data).toBeDefined();
    const newUnitId = data.data.id;

    // Cleanup
    await api(`/units/${newUnitId}`, {
      method: 'DELETE',
      headers: authHeader(adminToken),
    });
  });

  test('POST /auth/login - empty body returns 400', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({}),
    });

    expect(status).toBe(400);
    expect(data.statusCode).toBe(400);
  });
});
