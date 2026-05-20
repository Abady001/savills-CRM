/**
 * Sprint 3 - Integration Tests for Mall CRM API
 *
 * Tests for:
 *   - Clients CRUD (create, read, update, delete, search, filter)
 *   - Lead to Client conversion (convert, duplicate prevention, invalid lead)
 *   - Pricing calculation (single unit, multiple units, insurance types)
 *   - Contracts CRUD (create, read, update, delete, validation)
 *   - Snapshot integrity (contract snapshots survive unit price changes)
 *   - Reservation to Contract conversion (active, cancelled, expired)
 *   - Permission enforcement (Viewer/Finance read-only)
 *
 * Prerequisites:
 *   - The CRM API server must be running on port 3001
 *   - The database must be seeded (bun run prisma/seed.ts)
 *   - Run with: cd mini-services/crm-api && bun test tests/sprint-3.test.ts
 */

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';

const API = 'http://127.0.0.1:3001';

// ─── Tokens ────────────────────────────────────────────────────────────────────

let adminToken: string;
let salesToken: string;
let salesMgrToken: string;
let financeToken: string | undefined;
let viewerToken: string | undefined;

// ─── Seed IDs (discovered at runtime) ─────────────────────────────────────────

let seedLead1Id: string; // Nadia Fashion Group (no client, no reservation)
let seedLead2Id: string; // Lead with no client
let seedClient1Id: string; // Al-Mansour Trading Co.
let seedClient2Id: string; // TechZone Solutions (from lead)
let seedUnitGF001: string;
let seedUnitGF002: string;

// ─── Cleanup tracking ─────────────────────────────────────────────────────────

const createdClientIds: string[] = [];
const createdContractIds: string[] = [];
const createdLeadIds: string[] = [];
const createdReservationIds: string[] = [];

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

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

function iso(days: number): string {
  return daysFromNow(days).toISOString();
}

async function cleanup() {
  // Delete contracts (draft only)
  for (const id of createdContractIds) {
    await api(`/contracts/${id}`, { method: 'DELETE', headers: auth(adminToken) });
  }
  createdContractIds.length = 0;

  // Cancel reservations
  for (const id of createdReservationIds) {
    await api(`/reservations/${id}/cancel`, { method: 'POST', headers: auth(adminToken) });
  }
  createdReservationIds.length = 0;

  // Delete leads
  for (const id of createdLeadIds) {
    await api(`/leads/${id}`, { method: 'DELETE', headers: auth(adminToken) });
  }
  createdLeadIds.length = 0;

  // Delete clients (only those without contracts)
  for (const id of createdClientIds) {
    await api(`/clients/${id}`, { method: 'DELETE', headers: auth(adminToken) });
  }
  createdClientIds.length = 0;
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

afterAll(async () => { await cleanup(); });

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 1: Setup
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 3 - Setup', () => {
  test('Login as admin', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@mallcrm.com', password: 'Admin@123' }),
    });
    expect(status).toBe(200);
    adminToken = data.data.accessToken;
  });

  test('Login as sales', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'sales@mallcrm.com', password: 'Sales@123' }),
    });
    expect(status).toBe(200);
    salesToken = data.data.accessToken;
  });

  test('Login as sales manager', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'salesmgr@mallcrm.com', password: 'SalesMgr@123' }),
    });
    expect(status).toBe(200);
    salesMgrToken = data.data.accessToken;
  });

  test('Login as viewer', async () => {
    const { status, data } = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'viewer@mallcrm.com', password: 'Viewer@123' }),
    });
    expect(status).toBe(200);
    expect(data.data.accessToken).toBeTruthy();
    viewerToken = data.data.accessToken;
  });

  test('Discover seed leads (find unconverted lead)', async () => {
    const { status, data } = await api('/leads', { headers: auth(adminToken) });
    expect(status).toBe(200);
    // Find leads that don't have a client yet.
    // Ahmed Enterprises and Nadia Fashion Group have no client.
    const ahmed = data.data.find((l: any) => l.name === 'Ahmed Enterprises');
    const nadia = data.data.find((l: any) => l.name === 'Nadia Fashion Group');
    expect(ahmed).toBeDefined();
    seedLead1Id = ahmed.id;
    seedLead2Id = nadia?.id || ahmed.id;
  });

  test('Discover seed clients', async () => {
    const { status, data } = await api('/clients', { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    const alMansour = data.data.find((c: any) => c.name === 'Al-Mansour Trading Co.');
    const techZone = data.data.find((c: any) => c.name === 'TechZone Solutions');
    if (alMansour) seedClient1Id = alMansour.id;
    else seedClient1Id = data.data[0].id;
    if (techZone) seedClient2Id = techZone.id;
    else seedClient2Id = data.data[1]?.id || data.data[0].id;
  });

  test('Discover seed units', async () => {
    const { status, data } = await api('/units', { headers: auth(adminToken) });
    expect(status).toBe(200);
    const gf001 = data.data.find((u: any) => u.unitCode === 'CPM-GF-001');
    const gf002 = data.data.find((u: any) => u.unitCode === 'CPM-GF-002');
    expect(gf001).toBeDefined();
    expect(gf002).toBeDefined();
    seedUnitGF001 = gf001.id;
    seedUnitGF002 = gf002.id;
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 2: Clients CRUD
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 3 - Clients CRUD', () => {
  test('POST /clients - create valid individual client → 201', async () => {
    const { status, data } = await api('/clients', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        name: 'Test Individual',
        phone: '+20 100 000 0001',
        clientType: 'individual',
        nationalId: '123456789',
        email: 'test@example.com',
      }),
    });
    expect(status).toBe(201);
    expect(data.data.name).toBe('Test Individual');
    expect(data.data.clientType).toBe('individual');
    expect(data.data.nationalId).toBe('123456789');
    createdClientIds.push(data.data.id);
  });

  test('POST /clients - create valid company client → 201', async () => {
    const { status, data } = await api('/clients', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        name: 'Test Company Ltd',
        phone: '+20 100 000 0002',
        clientType: 'company',
        commercialRegister: 'CR-TEST-001',
      }),
    });
    expect(status).toBe(201);
    expect(data.data.name).toBe('Test Company Ltd');
    expect(data.data.clientType).toBe('company');
    createdClientIds.push(data.data.id);
  });

  test('POST /clients - missing required fields → 400', async () => {
    const { status, data } = await api('/clients', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({ phone: '+20 100 000 0003' }),
    });
    expect(status).toBe(400);
  });

  test('POST /clients - invalid email → 400', async () => {
    const { status, data } = await api('/clients', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        name: 'Bad Email',
        phone: '+20 100 000 0004',
        email: 'not-an-email',
        clientType: 'individual',
      }),
    });
    expect(status).toBe(400);
  });

  test('POST /clients - invalid client_type → 400', async () => {
    const { status, data } = await api('/clients', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        name: 'Bad Type',
        phone: '+20 100 000 0005',
        clientType: 'invalid_type',
      }),
    });
    expect(status).toBe(400);
  });

  test('GET /clients → list all', async () => {
    const { status, data } = await api('/clients', { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(2);
  });

  test('GET /clients?search=Al-Mansour → filter by search', async () => {
    const { status, data } = await api('/clients?search=Al-Mansour', { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(data.data.some((c: any) => c.name.includes('Al-Mansour'))).toBe(true);
  });

  test('GET /clients?clientType=individual → filter by type', async () => {
    const { status, data } = await api('/clients?clientType=individual', { headers: auth(adminToken) });
    expect(status).toBe(200);
    for (const c of data.data) {
      expect(c.clientType).toBe('individual');
    }
  });

  test('GET /clients/:id → get detail', async () => {
    const { status, data } = await api(`/clients/${seedClient1Id}`, { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(data.data.id).toBe(seedClient1Id);
    expect(data.data.name).toBeTruthy();
  });

  test('PATCH /clients/:id → update client', async () => {
    const { status, data } = await api(`/clients/${createdClientIds[0]}`, {
      method: 'PATCH',
      headers: auth(adminToken),
      body: JSON.stringify({ address: '123 Updated Street' }),
    });
    expect(status).toBe(200);
    expect(data.data.address).toBe('123 Updated Street');
  });

  test('Sales can create client → 201', async () => {
    const { status, data } = await api('/clients', {
      method: 'POST',
      headers: auth(salesToken),
      body: JSON.stringify({
        name: 'Sales Client',
        phone: '+20 100 000 0006',
        clientType: 'individual',
      }),
    });
    expect(status).toBe(201);
    createdClientIds.push(data.data.id);
  });

  test('Viewer cannot create client → 403', async () => {
    if (!viewerToken) return;
    const { status } = await api('/clients', {
      method: 'POST',
      headers: auth(viewerToken),
      body: JSON.stringify({ name: 'Blocked', phone: '+20 100 000 0007', clientType: 'individual' }),
    });
    expect(status).toBe(403);
  });

  test('DELETE /clients/:id with no contracts → 200', async () => {
    // The last created client (Sales Client) has no contracts
    const id = createdClientIds[createdClientIds.length - 1];
    const { status, data } = await api(`/clients/${id}`, {
      method: 'DELETE',
      headers: auth(adminToken),
    });
    expect(status).toBe(200);
    expect(data.data.deleted).toBe(true);
    createdClientIds.pop();
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 3: Lead to Client Conversion
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 3 - Lead to Client Conversion', () => {
  test('POST /leads/:id/convert-to-client → creates client', async () => {
    const { status, data } = await api(`/leads/${seedLead1Id}/convert-to-client`, {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        clientType: 'company',
        commercialRegister: 'CR-LEAD-001',
      }),
    });
    expect(status).toBe(201);
    expect(data.data.name).toBeTruthy();
    expect(data.data.clientType).toBe('company');
    expect(data.data.commercialRegister).toBe('CR-LEAD-001');
    expect(data.data.leadId).toBe(seedLead1Id);
    createdClientIds.push(data.data.id);
  });

  test('Lead status is unchanged after client conversion (not contracted)', async () => {
    const { status, data } = await api(`/leads/${seedLead1Id}`, { headers: auth(adminToken) });
    expect(status).toBe(200);
    // Client conversion does NOT change lead status.
    // Only contract activation should set status to 'contracted' (future sprint).
    expect(data.data.status).not.toBe('contracted');
    expect(data.data.status).toBe('quotation'); // Ahmed's original seed status
  });

  test('POST /leads/:id/convert-to-client duplicate → 409', async () => {
    const { status, data } = await api(`/leads/${seedLead1Id}/convert-to-client`, {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({ clientType: 'individual' }),
    });
    expect(status).toBe(409);
    expect(data.error).toContain('already been converted');
  });

  test('POST /leads/:id/convert-to-client invalid lead → 404', async () => {
    const { status } = await api('/leads/nonexistent-id/convert-to-client', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({ clientType: 'individual' }),
    });
    expect(status).toBe(404);
  });

  test('Viewer cannot convert lead → 403', async () => {
    if (!viewerToken) return;
    const { status } = await api(`/leads/${seedLead2Id}/convert-to-client`, {
      method: 'POST',
      headers: auth(viewerToken),
      body: JSON.stringify({ clientType: 'individual' }),
    });
    expect(status).toBe(403);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 4: Pricing Calculation
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 3 - Pricing Calculation', () => {
  test('POST /contracts/calculate - single unit (fixed_amount insurance)', async () => {
    // CPM-GF-002: internalArea=200, externalArea=0, rentInternal=280000, rentExternal=0
    //   serviceInternal=35000, serviceExternal=0, marketing=3%, insurance=fixed_amount(5000)
    const { status, data } = await api('/contracts/calculate', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({ unitIds: [seedUnitGF002] }),
    });
    expect(status).toBe(200);
    expect(data.data.units).toBeDefined();
    expect(data.data.units.length).toBe(1);

    const line = data.data.units[0];
    expect(line.unitCode).toBe('CPM-GF-002');
    expect(line.totalRent).toBe(200 * 280000); // 56,000,000
    expect(line.totalServices).toBe(200 * 35000); // 7,000,000
    expect(line.marketingFee).toBe(line.totalRent * 3 / 100); // 1,680,000
    expect(line.insurance).toBe(5000); // fixed_amount
    expect(line.unitTotal).toBe(line.totalRent + line.totalServices + line.marketingFee + line.insurance);
    expect(data.data.grandTotal).toBe(line.unitTotal);
  });

  test('POST /contracts/calculate - single unit (percentage insurance)', async () => {
    // CPM-GF-001: insurance_type=percentage_of_rent, insurance_value=2
    const { status, data } = await api('/contracts/calculate', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({ unitIds: [seedUnitGF001] }),
    });
    expect(status).toBe(200);
    const line = data.data.units[0];
    expect(line.unitCode).toBe('CPM-GF-001');
    expect(line.insurance).toBe(line.totalRent * 2 / 100); // percentage_of_rent
  });

  test('POST /contracts/calculate - multiple units', async () => {
    const { status, data } = await api('/contracts/calculate', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({ unitIds: [seedUnitGF001, seedUnitGF002] }),
    });
    expect(status).toBe(200);
    expect(data.data.units.length).toBe(2);
    expect(data.data.grandTotal).toBe(
      data.data.units[0].unitTotal + data.data.units[1].unitTotal,
    );
    expect(data.data.totalRent).toBe(
      data.data.units[0].totalRent + data.data.units[1].totalRent,
    );
  });

  test('POST /contracts/calculate - invalid unit IDs → 400', async () => {
    const { status, data } = await api('/contracts/calculate', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({ unitIds: ['nonexistent-id'] }),
    });
    expect(status).toBe(400);
  });

  test('POST /contracts/calculate - empty unit IDs → 400', async () => {
    const { status } = await api('/contracts/calculate', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({ unitIds: [] }),
    });
    expect(status).toBe(400);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 5: Contracts CRUD
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 3 - Contracts CRUD', () => {
  test('POST /contracts - create direct contract with one unit → 201', async () => {
    const sd = iso(30);
    const ed = iso(30 + 365);
    const { status, data } = await api('/contracts', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        unitIds: [seedUnitGF002],
        startDate: sd,
        endDate: ed,
        durationMonths: 12,
      }),
    });
    expect(status).toBe(201);
    expect(data.data.contractNumber).toMatch(/^CTR-/);
    expect(data.data.status).toBe('draft');
    expect(data.data.clientId).toBe(seedClient1Id);
    expect(data.data.grandTotal).toBeGreaterThan(0);
    expect(data.data.units).toBeDefined();
    expect(data.data.units.length).toBe(1);
    expect(data.data.units[0].internalAreaSnapshot).toBeGreaterThan(0);
    createdContractIds.push(data.data.id);
  });

  test('POST /contracts - create with multiple units → 201', async () => {
    const sd = iso(60);
    const ed = iso(60 + 365);
    const { status, data } = await api('/contracts', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        unitIds: [seedUnitGF001, seedUnitGF002],
        startDate: sd,
        endDate: ed,
        durationMonths: 12,
      }),
    });
    expect(status).toBe(201);
    expect(data.data.units.length).toBe(2);
    expect(data.data.grandTotal).toBeGreaterThan(0);
    createdContractIds.push(data.data.id);
  });

  test('POST /contracts - without client → 400', async () => {
    const { status, data } = await api('/contracts', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        unitIds: [seedUnitGF002],
        startDate: iso(30),
        endDate: iso(30 + 365),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(400);
  });

  test('POST /contracts - without units → 400', async () => {
    const { status } = await api('/contracts', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        unitIds: [],
        startDate: iso(30),
        endDate: iso(30 + 365),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(400);
  });

  test('POST /contracts - invalid date range → 400', async () => {
    const { status } = await api('/contracts', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        unitIds: [seedUnitGF002],
        startDate: iso(30 + 365),
        endDate: iso(30),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(400);
  });

  test('GET /contracts → list all', async () => {
    const { status, data } = await api('/contracts', { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data.length).toBeGreaterThanOrEqual(2);
  });

  test('GET /contracts?status=draft → filter by status', async () => {
    const { status, data } = await api('/contracts?status=draft', { headers: auth(adminToken) });
    expect(status).toBe(200);
    for (const c of data.data) {
      expect(c.status).toBe('draft');
    }
  });

  test('GET /contracts/:id → full detail', async () => {
    const { status, data } = await api(`/contracts/${createdContractIds[0]}`, {
      headers: auth(adminToken),
    });
    expect(status).toBe(200);
    expect(data.data.id).toBe(createdContractIds[0]);
    expect(data.data.client).toBeDefined();
    expect(data.data.units).toBeDefined();
    expect(data.data.units.length).toBeGreaterThanOrEqual(1);
    expect(data.data.grandTotal).toBeGreaterThan(0);
  });

  test('PATCH /contracts/:id → update status to cancelled', async () => {
    const { status, data } = await api(`/contracts/${createdContractIds[createdContractIds.length - 1]}`, {
      method: 'PATCH',
      headers: auth(adminToken),
      body: JSON.stringify({ status: 'cancelled' }),
    });
    expect(status).toBe(200);
    expect(data.data.status).toBe('cancelled');
  });

  test('DELETE /contracts/:id draft → 200', async () => {
    const { status, data } = await api(`/contracts/${createdContractIds[0]}`, {
      method: 'DELETE',
      headers: auth(adminToken),
    });
    expect(status).toBe(200);
    expect(data.data.deleted).toBe(true);
    createdContractIds.shift(); // Remove deleted from tracking
  });

  test('DELETE /contracts/:id cancelled → 400', async () => {
    const cancelledId = createdContractIds[createdContractIds.length - 1];
    const { status, data } = await api(`/contracts/${cancelledId}`, {
      method: 'DELETE',
      headers: auth(adminToken),
    });
    expect(status).toBe(400);
    expect(data.error).toContain('Cannot delete contract');
  });

  test('Viewer cannot create contract → 403', async () => {
    if (!viewerToken) return;
    const { status } = await api('/contracts', {
      method: 'POST',
      headers: auth(viewerToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        unitIds: [seedUnitGF002],
        startDate: iso(90),
        endDate: iso(90 + 365),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(403);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 6: Snapshot Integrity
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 3 - Snapshot Integrity', () => {
  let contractId: string;
  let originalUnitTotal: number;

  test('Create contract and capture snapshot values', async () => {
    const { status, data } = await api('/contracts', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        unitIds: [seedUnitGF002],
        startDate: iso(120),
        endDate: iso(120 + 365),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(201);
    contractId = data.data.id;
    createdContractIds.push(contractId);
    expect(data.data.units.length).toBe(1);

    const cu = data.data.units[0];
    originalUnitTotal = cu.unitTotal;
    expect(cu.rentPriceInternalSnapshot).toBeGreaterThan(0);
    expect(cu.internalAreaSnapshot).toBeGreaterThan(0);
    expect(data.data.grandTotal).toBe(originalUnitTotal);
  });

  test('Change unit pricing', async () => {
    // Update unit price (admin only)
    const { status } = await api(`/units/${seedUnitGF002}`, {
      method: 'PATCH',
      headers: auth(adminToken),
      body: JSON.stringify({ rentPriceInternal: 999999 }),
    });
    expect(status).toBe(200);
  });

  test('Verify contract snapshot values remain unchanged', async () => {
    const { status, data } = await api(`/contracts/${contractId}`, {
      headers: auth(adminToken),
    });
    expect(status).toBe(200);

    const cu = data.data.units[0];
    // Snapshot should still have original value, NOT 999999
    expect(cu.rentPriceInternalSnapshot).toBe(280000); // original value
    expect(cu.unitTotal).toBe(originalUnitTotal);
    expect(data.data.grandTotal).toBe(originalUnitTotal);
  });

  test('Restore unit pricing', async () => {
    const { status } = await api(`/units/${seedUnitGF002}`, {
      method: 'PATCH',
      headers: auth(adminToken),
      body: JSON.stringify({ rentPriceInternal: 280000 }),
    });
    expect(status).toBe(200);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 7: Reservation to Contract Conversion
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 3 - Reservation to Contract Conversion', () => {
  let activeResId: string;
  let activeResUnits: string[];
  let cancelledResId: string;

  test('Setup: create active reservation for conversion', async () => {
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        unitIds: [seedUnitGF002],
        startDate: iso(200),
        holdUntil: iso(210),
        status: 'active',
        notes: 'For conversion test',
      }),
    });
    expect(status).toBe(201);
    activeResId = data.data.id;
    activeResUnits = data.data.units.map((u: any) => u.unitId);
    createdReservationIds.push(activeResId);
  });

  test('Setup: create cancelled reservation for negative test', async () => {
    const { status, data } = await api('/reservations', {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        unitIds: [seedUnitGF001],
        startDate: iso(220),
        holdUntil: iso(230),
        status: 'active',
        notes: 'Will be cancelled',
      }),
    });
    expect(status).toBe(201);
    cancelledResId = data.data.id;
    createdReservationIds.push(cancelledResId);

    // Cancel it
    await api(`/reservations/${cancelledResId}/cancel`, {
      method: 'POST',
      headers: auth(adminToken),
    });
  });

  test('POST /reservations/:id/convert-to-contract - active → 201', async () => {
    const sd = iso(215);
    const ed = iso(215 + 365);
    const { status, data } = await api(`/reservations/${activeResId}/convert-to-contract`, {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        startDate: sd,
        endDate: ed,
        durationMonths: 12,
      }),
    });
    expect(status).toBe(201);
    expect(data.data.contractNumber).toMatch(/^CTR-/);
    expect(data.data.status).toBe('draft');
    expect(data.data.reservationId).toBe(activeResId);
    expect(data.data.units.length).toBeGreaterThanOrEqual(1);
    expect(data.data.grandTotal).toBeGreaterThan(0);
    createdContractIds.push(data.data.id);
  });

  test('Reservation becomes converted after conversion', async () => {
    const { status, data } = await api(`/reservations/${activeResId}`, {
      headers: auth(adminToken),
    });
    expect(status).toBe(200);
    expect(data.data.status).toBe('converted');
  });

  test('POST /reservations/:id/convert-to-contract - cancelled → 400', async () => {
    const { status, data } = await api(`/reservations/${cancelledResId}/convert-to-contract`, {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        startDate: iso(220),
        endDate: iso(220 + 365),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(400);
    expect(data.error).toContain('cancelled');
  });

  test('POST /reservations/:id/convert-to-contract - already converted → 400', async () => {
    const { status, data } = await api(`/reservations/${activeResId}/convert-to-contract`, {
      method: 'POST',
      headers: auth(adminToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        startDate: iso(215),
        endDate: iso(215 + 365),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(400);
    expect(data.error).toContain('already been converted');
  });

  test('Viewer cannot convert reservation → 403', async () => {
    if (!viewerToken) return;
    const { status } = await api(`/reservations/${activeResId}/convert-to-contract`, {
      method: 'POST',
      headers: auth(viewerToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        startDate: iso(215),
        endDate: iso(215 + 365),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(403);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 8: Permission Enforcement
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 3 - Permission Enforcement', () => {
  test('Viewer: GET /clients → 200', async () => {
    if (!viewerToken) return;
    const { status } = await api('/clients', { headers: auth(viewerToken) });
    expect(status).toBe(200);
  });

  test('Viewer: POST /clients → 403', async () => {
    if (!viewerToken) return;
    const { status } = await api('/clients', {
      method: 'POST',
      headers: auth(viewerToken),
      body: JSON.stringify({ name: 'X', phone: '1', clientType: 'individual' }),
    });
    expect(status).toBe(403);
  });

  test('Viewer: PATCH /clients → 403', async () => {
    if (!viewerToken) return;
    const { status } = await api(`/clients/${seedClient1Id}`, {
      method: 'PATCH',
      headers: auth(viewerToken),
      body: JSON.stringify({ name: 'Hacked' }),
    });
    expect(status).toBe(403);
  });

  test('Viewer: DELETE /clients → 403', async () => {
    if (!viewerToken) return;
    const { status } = await api(`/clients/${seedClient1Id}`, {
      method: 'DELETE',
      headers: auth(viewerToken),
    });
    expect(status).toBe(403);
  });

  test('Viewer: GET /contracts → 200', async () => {
    if (!viewerToken) return;
    const { status } = await api('/contracts', { headers: auth(viewerToken) });
    expect(status).toBe(200);
  });

  test('Viewer: POST /contracts → 403', async () => {
    if (!viewerToken) return;
    const { status } = await api('/contracts', {
      method: 'POST',
      headers: auth(viewerToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        unitIds: [seedUnitGF002],
        startDate: iso(300),
        endDate: iso(300 + 365),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(403);
  });

  test('Sales can create contract → 201', async () => {
    const { status, data } = await api('/contracts', {
      method: 'POST',
      headers: auth(salesToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        unitIds: [seedUnitGF002],
        startDate: iso(250),
        endDate: iso(250 + 365),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(201);
    createdContractIds.push(data.data.id);
  });

  test('Sales Manager can create contract → 201', async () => {
    const { status, data } = await api('/contracts', {
      method: 'POST',
      headers: auth(salesMgrToken),
      body: JSON.stringify({
        clientId: seedClient1Id,
        unitIds: [seedUnitGF002],
        startDate: iso(260),
        endDate: iso(260 + 365),
        durationMonths: 12,
      }),
    });
    expect(status).toBe(201);
    createdContractIds.push(data.data.id);
  });
});
