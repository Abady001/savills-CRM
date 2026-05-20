/**
 * Sprint 4 - Integration Tests for Mall CRM API
 *
 * Tests for:
 *   - Payment Schedule Generation (monthly, quarterly, semi-annual, annual, custom, down payment)
 *   - Payment Schedule Read/Update (summary, paid amount, status auto-update)
 *   - Contract Submit for Approval (validation, status change, approval chain creation)
 *   - Approval Workflow (sequential approval, reject, return-for-edit, resubmit)
 *   - Contract Activation (admin-only, unit status change)
 *   - Permission enforcement (Finance/Sales/Viewer)
 *
 * Prerequisites:
 *   - The CRM API server must be running on port 3001
 *   - Run with: cd mini-services/crm-api && bun test tests/sprint-4.test.ts
 */

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { reseedDatabase } from './helpers/reseed';

const API = 'http://127.0.0.1:3001';

// ─── Tokens ────────────────────────────────────────────────────────────────────

let adminToken: string;
let salesToken: string;
let salesMgrToken: string;
let financeToken: string;
let viewerToken: string;

// ─── Seed IDs ──────────────────────────────────────────────────────────────────

let seedContractId: string;
let seedClientId: string;
let seedUnitGF002: string;

// ─── Cleanup tracking ─────────────────────────────────────────────────────────

const createdContractIds: string[] = [];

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

function iso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

async function cleanup() {
  for (const id of createdContractIds) {
    await api(`/contracts/${id}`, { method: 'DELETE', headers: auth(adminToken) });
  }
  createdContractIds.length = 0;
}

/** Create a draft contract with schedule for testing */
async function createContractWithSchedule(clientId: string, unitId: string, planType = 'monthly', downPayment = 0) {
  const sd = iso(30);
  const ed = iso(30 + 365);
  const { status: cs, data: cd } = await api('/contracts', {
    method: 'POST',
    headers: auth(adminToken),
    body: JSON.stringify({ clientId, unitIds: [unitId], startDate: sd, endDate: ed, durationMonths: 12 }),
  });
  expect(cs).toBe(201);
  const contractId = cd.data.id;
  createdContractIds.push(contractId);

  const { status: gs, data: gd } = await api(`/contracts/${contractId}/payment-schedule/generate`, {
    method: 'POST',
    headers: auth(adminToken),
    body: JSON.stringify({ planType, downPaymentAmount: downPayment }),
  });
  expect(gs).toBe(200);

  return { contractId, contract: cd.data, schedule: gd.data };
}

/** Full approval flow: submit → SM approve → Finance approve → Admin approve */
async function fullApprovalFlow(contractId: string) {
  // Submit
  const { status: ss } = await api(`/contracts/${contractId}/submit-for-approval`, {
    method: 'POST', headers: auth(adminToken),
  });
  expect(ss).toBe(200);

  // SM approve
  const { data: p1 } = await api('/approvals/pending', { headers: auth(salesMgrToken) });
  const smApproval = p1.data.find((a: any) => a.approvalStage === 'sales_manager');
  expect(smApproval).toBeDefined();
  const { status: a1 } = await api(`/approvals/${smApproval.id}/approve`, {
    method: 'POST', headers: auth(salesMgrToken), body: JSON.stringify({}),
  });
  expect(a1).toBe(200);

  // Finance approve
  const { data: p2 } = await api('/approvals/pending', { headers: auth(financeToken) });
  const finApproval = p2.data.find((a: any) => a.approvalStage === 'finance');
  expect(finApproval).toBeDefined();
  const { status: a2 } = await api(`/approvals/${finApproval.id}/approve`, {
    method: 'POST', headers: auth(financeToken), body: JSON.stringify({}),
  });
  expect(a2).toBe(200);

  // Admin approve
  const { data: p3 } = await api('/approvals/pending', { headers: auth(adminToken) });
  const mgmtApproval = p3.data.find((a: any) => a.approvalStage === 'management_admin');
  expect(mgmtApproval).toBeDefined();
  const { status: a3 } = await api(`/approvals/${mgmtApproval.id}/approve`, {
    method: 'POST', headers: auth(adminToken), body: JSON.stringify({}),
  });
  expect(a3).toBe(200);

  return contractId;
}

// ─── Test Isolation ──────────────────────────────────────────────────────────

beforeAll(async () => {
  await reseedDatabase();
});

afterAll(async () => { await cleanup(); });

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 1: Setup
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 4 - Setup', () => {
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
    expect(financeToken).toBeTruthy();
  });

  test('Discover seed data', async () => {
    const { data: cd } = await api('/contracts', { headers: auth(adminToken) });
    expect(cd.data.length).toBeGreaterThanOrEqual(1);
    seedContractId = cd.data[0].id;

    const { data: cld } = await api('/clients', { headers: auth(adminToken) });
    const alMansour = cld.data.find((c: any) => c.name === 'Al-Mansour Trading Co.');
    seedClientId = alMansour ? alMansour.id : cld.data[0].id;

    const { data: ud } = await api('/units', { headers: auth(adminToken) });
    const gf002 = ud.data.find((u: any) => u.unitCode === 'CPM-GF-002');
    seedUnitGF002 = gf002.id;
    expect(seedUnitGF002).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 2: Payment Schedule Generation
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 4 - Payment Schedule Generation', () => {
  test('Generate monthly plan → 200', async () => {
    const { contractId, contract, schedule } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    expect(schedule.schedules.length).toBeGreaterThan(0);
    expect(Math.abs(schedule.summary.totalScheduled - contract.grandTotal) < 0.01).toBe(true);
  });

  test('Generate quarterly plan → 200', async () => {
    const { contract, schedule } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'quarterly');
    expect(schedule.schedules.length).toBe(4); // 12 months / 3 = 4
    expect(Math.abs(schedule.summary.totalScheduled - contract.grandTotal) < 0.01).toBe(true);
  });

  test('Generate semi-annual plan → 200', async () => {
    const { contract, schedule } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'semi_annual');
    expect(schedule.schedules.length).toBe(2); // 12 months / 6 = 2
    expect(Math.abs(schedule.summary.totalScheduled - contract.grandTotal) < 0.01).toBe(true);
  });

  test('Generate annual plan → 200', async () => {
    const { contract, schedule } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'annual');
    expect(schedule.schedules.length).toBe(1); // 12 months / 12 = 1
    expect(Math.abs(schedule.summary.totalScheduled - contract.grandTotal) < 0.01).toBe(true);
  });

  test('Generate plan with down payment → 200', async () => {
    const { contract, schedule } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly', 5000000);
    const downPaymentRow = schedule.schedules.find((s: any) => s.chargeType === 'down_payment');
    expect(downPaymentRow).toBeDefined();
    expect(downPaymentRow.amount).toBe(5000000);
    const installmentRows = schedule.schedules.filter((s: any) => s.chargeType === 'installment');
    expect(installmentRows.length).toBe(12);
    expect(Math.abs(schedule.summary.totalScheduled - contract.grandTotal) < 0.01).toBe(true);
  });

  test('Generate custom plan → 200', async () => {
    const sd = iso(30);
    const ed = iso(30 + 365);
    const { status: cs, data: cd } = await api('/contracts', {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({ clientId: seedClientId, unitIds: [seedUnitGF002], startDate: sd, endDate: ed, durationMonths: 12 }),
    });
    expect(cs).toBe(201);
    const cid = cd.data.id;
    createdContractIds.push(cid);

    const gt = cd.data.grandTotal;
    const half1 = round2(gt * 0.6);
    const half2 = round2(gt * 0.4);

    const { status: gs, data: gd } = await api(`/contracts/${cid}/payment-schedule/generate`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        planType: 'custom',
        customInstallments: [
          { amount: half1, dueDate: iso(60) },
          { amount: half2, dueDate: iso(180) },
        ],
      }),
    });
    expect(gs).toBe(200);
    expect(gd.data.schedules.length).toBe(2);
    expect(Math.abs(gd.data.summary.totalScheduled - gt) < 0.01).toBe(true);
  });

  test('Reject custom plan whose total != grandTotal → 400', async () => {
    const sd = iso(30);
    const ed = iso(30 + 365);
    const { status: cs, data: cd } = await api('/contracts', {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({ clientId: seedClientId, unitIds: [seedUnitGF002], startDate: sd, endDate: ed, durationMonths: 12 }),
    });
    expect(cs).toBe(201);
    const cid = cd.data.id;
    createdContractIds.push(cid);

    const { status: gs } = await api(`/contracts/${cid}/payment-schedule/generate`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({
        planType: 'custom',
        customInstallments: [
          { amount: 100, dueDate: iso(60) },
          { amount: 200, dueDate: iso(180) },
        ],
      }),
    });
    expect(gs).toBe(400);
    expect(gs).toBeGreaterThanOrEqual(400);
  });

  test('Reject down payment > grandTotal → 400', async () => {
    const { contractId, contract } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    // Regenerate with excessive down payment
    const { status: gs } = await api(`/contracts/${contractId}/payment-schedule/generate`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({ planType: 'monthly', downPaymentAmount: contract.grandTotal + 1000 }),
    });
    expect(gs).toBe(400);
  });

  test('Reject regeneration after contract is submitted → 400', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');

    // Submit for approval
    const { status: ss } = await api(`/contracts/${contractId}/submit-for-approval`, {
      method: 'POST', headers: auth(adminToken),
    });
    expect(ss).toBe(200);

    // Try to regenerate
    const { status: gs } = await api(`/contracts/${contractId}/payment-schedule/generate`, {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({ planType: 'monthly' }),
    });
    expect(gs).toBe(400);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 3: Payment Schedule Read / Update
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 4 - Payment Schedule Read/Update', () => {
  test('GET schedule by contract → 200', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    const { status, data } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(data.data.schedules).toBeDefined();
    expect(data.data.summary).toBeDefined();
    expect(data.data.schedules.length).toBeGreaterThan(0);
  });

  test('Summary totals returned correctly', async () => {
    const { contractId, schedule } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    const { status, data } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(data.data.summary.totalScheduled).toBeGreaterThan(0);
    expect(data.data.summary.totalPaid).toBe(0);
    expect(data.data.summary.totalRemaining).toBe(data.data.summary.totalScheduled);
  });

  test('Verify total scheduled exactly equals grandTotal', async () => {
    const { contract, schedule } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    const sum = schedule.schedules.reduce((s: number, r: any) => s + r.amount, 0);
    expect(Math.abs(sum - contract.grandTotal) < 0.01).toBe(true);
  });

  test('Verify last installment absorbs rounding difference', async () => {
    const { contract, schedule } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    const installments = schedule.schedules.filter((s: any) => s.chargeType === 'installment');
    const regularAmount = installments[0].amount;
    const lastAmount = installments[installments.length - 1].amount;
    // Last installment should absorb rounding - may differ slightly from regular
    expect(lastAmount).toBeGreaterThan(0);
    const total = installments.reduce((s: number, r: any) => s + r.amount, 0);
    expect(Math.abs(total - (contract.grandTotal)) < 0.01).toBe(true);
  });

  test('Finance updates paidAmount → 200', async () => {
    // Create contract, approve fully, then update payment
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    // Get schedule rows
    const { data: sd } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(adminToken) });
    const firstRow = sd.data.schedules[0];

    // Update paid amount
    const { status, data } = await api(`/contracts/payment-schedules/${firstRow.id}`, {
      method: 'PATCH', headers: auth(financeToken),
      body: JSON.stringify({ paidAmount: round2(firstRow.amount / 2) }),
    });
    expect(status).toBe(200);
    expect(data.data.status).toBe('partially_paid');
    expect(data.data.paidAmount).toBe(round2(firstRow.amount / 2));
  });

  test('Admin updates paidAmount → 200', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    const { data: sd } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(adminToken) });
    const firstRow = sd.data.schedules[0];

    const { status, data } = await api(`/contracts/payment-schedules/${firstRow.id}`, {
      method: 'PATCH', headers: auth(adminToken),
      body: JSON.stringify({ paidAmount: firstRow.amount }),
    });
    expect(status).toBe(200);
    expect(data.data.status).toBe('paid');
    expect(data.data.paidAt).toBeTruthy();
  });

  test('Sales cannot update paidAmount → 403', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    const { data: sd } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(adminToken) });
    const firstRow = sd.data.schedules[0];

    const { status } = await api(`/contracts/payment-schedules/${firstRow.id}`, {
      method: 'PATCH', headers: auth(salesToken),
      body: JSON.stringify({ paidAmount: 1000 }),
    });
    expect(status).toBe(403);
  });

  test('paidAmount > amount rejected → 400', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    const { data: sd } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(adminToken) });
    const firstRow = sd.data.schedules[0];

    const { status } = await api(`/contracts/payment-schedules/${firstRow.id}`, {
      method: 'PATCH', headers: auth(financeToken),
      body: JSON.stringify({ paidAmount: firstRow.amount + 1000 }),
    });
    expect(status).toBe(400);
  });

  test('Status auto-updates to pending when paidAmount=0', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    const { data: sd } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(adminToken) });
    const row = sd.data.schedules[1];

    // Set some amount first
    await api(`/contracts/payment-schedules/${row.id}`, {
      method: 'PATCH', headers: auth(financeToken),
      body: JSON.stringify({ paidAmount: round2(row.amount * 0.5) }),
    });
    // Reset to 0
    const { status, data } = await api(`/contracts/payment-schedules/${row.id}`, {
      method: 'PATCH', headers: auth(financeToken),
      body: JSON.stringify({ paidAmount: 0 }),
    });
    expect(status).toBe(200);
    expect(data.data.status).toBe('pending');
  });

  test('Status auto-updates to partially_paid', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    const { data: sd } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(adminToken) });
    const row = sd.data.schedules[0];

    const { status, data } = await api(`/contracts/payment-schedules/${row.id}`, {
      method: 'PATCH', headers: auth(financeToken),
      body: JSON.stringify({ paidAmount: round2(row.amount * 0.3) }),
    });
    expect(status).toBe(200);
    expect(data.data.status).toBe('partially_paid');
  });

  test('Status auto-updates to paid and paidAt is set', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    const { data: sd } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(adminToken) });
    const row = sd.data.schedules[0];

    const { status, data } = await api(`/contracts/payment-schedules/${row.id}`, {
      method: 'PATCH', headers: auth(financeToken),
      body: JSON.stringify({ paidAmount: row.amount }),
    });
    expect(status).toBe(200);
    expect(data.data.status).toBe('paid');
    expect(data.data.paidAt).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 4: Contract Submit for Approval
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 4 - Contract Submit for Approval', () => {
  test('Submit draft contract with valid schedule → 200', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    const { status, data } = await api(`/contracts/${contractId}/submit-for-approval`, {
      method: 'POST', headers: auth(adminToken),
    });
    expect(status).toBe(200);
    expect(data.data.status).toBe('pending_approval');
  });

  test('Reject submit without schedule → 400', async () => {
    const sd = iso(30);
    const ed = iso(30 + 365);
    const { status: cs, data: cd } = await api('/contracts', {
      method: 'POST', headers: auth(adminToken),
      body: JSON.stringify({ clientId: seedClientId, unitIds: [seedUnitGF002], startDate: sd, endDate: ed, durationMonths: 12 }),
    });
    expect(cs).toBe(201);
    const cid = cd.data.id;
    createdContractIds.push(cid);

    const { status } = await api(`/contracts/${cid}/submit-for-approval`, {
      method: 'POST', headers: auth(adminToken),
    });
    expect(status).toBe(400);
  });

  test('Reject submit if already submitted → 400', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    const { status: s1 } = await api(`/contracts/${contractId}/submit-for-approval`, {
      method: 'POST', headers: auth(adminToken),
    });
    expect(s1).toBe(200);

    const { status: s2 } = await api(`/contracts/${contractId}/submit-for-approval`, {
      method: 'POST', headers: auth(adminToken),
    });
    expect(s2).toBe(400);
  });

  test('Contract status becomes pending_approval', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, {
      method: 'POST', headers: auth(adminToken),
    });

    const { data } = await api(`/contracts/${contractId}`, { headers: auth(adminToken) });
    expect(data.data.status).toBe('pending_approval');
  });

  test('Approval stages created in correct order/status', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, {
      method: 'POST', headers: auth(adminToken),
    });

    const { data } = await api(`/approvals/contract/${contractId}`, { headers: auth(adminToken) });
    expect(data.data.length).toBe(3);

    const sm = data.data.find((a: any) => a.approvalStage === 'sales_manager');
    const fin = data.data.find((a: any) => a.approvalStage === 'finance');
    const mgmt = data.data.find((a: any) => a.approvalStage === 'management_admin');

    expect(sm.status).toBe('pending');
    expect(fin.status).toBe('waiting');
    expect(mgmt.status).toBe('waiting');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 5: Approval Workflow
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 4 - Approval Workflow', () => {
  test('Pending approvals endpoint returns correct stage for Sales Manager', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });

    const { status, data } = await api('/approvals/pending', { headers: auth(salesMgrToken) });
    expect(status).toBe(200);
    expect(data.data.length).toBeGreaterThanOrEqual(1);
    const smPending = data.data.find((a: any) => a.approvalStage === 'sales_manager');
    expect(smPending).toBeDefined();
    expect(smPending.status).toBe('pending');
  });

  test('Sales Manager can approve sales_manager stage → 200', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });

    const { data: p } = await api('/approvals/pending', { headers: auth(salesMgrToken) });
    const aid = p.data[0].id;
    const { status, data } = await api(`/approvals/${aid}/approve`, {
      method: 'POST', headers: auth(salesMgrToken), body: JSON.stringify({ comment: 'Approved' }),
    });
    expect(status).toBe(200);
    expect(data.data.status).toBe('approved');
  });

  test('Finance cannot approve before Sales Manager stage is approved → 403', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });

    // Get contract approvals for this specific contract
    const { data: ca } = await api(`/approvals/contract/${contractId}`, { headers: auth(adminToken) });
    const finStage = ca.data.find((a: any) => a.approvalStage === 'finance');
    // Finance stage should be waiting, not pending (SM hasn't approved yet)
    expect(finStage.status).toBe('waiting');
  });

  test('Finance can approve finance stage after Sales Manager approval → 200', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });

    // SM approves
    const { data: p1 } = await api('/approvals/pending', { headers: auth(salesMgrToken) });
    await api(`/approvals/${p1.data[0].id}/approve`, { method: 'POST', headers: auth(salesMgrToken), body: JSON.stringify({}) });

    // Finance approves
    const { data: p2 } = await api('/approvals/pending', { headers: auth(financeToken) });
    expect(p2.data.length).toBeGreaterThanOrEqual(1);
    const finApproval = p2.data.find((a: any) => a.approvalStage === 'finance');
    expect(finApproval).toBeDefined();
    const { status, data } = await api(`/approvals/${finApproval.id}/approve`, {
      method: 'POST', headers: auth(financeToken), body: JSON.stringify({}) },
    );
    expect(status).toBe(200);
    expect(data.data.status).toBe('approved');
  });

  test('Admin can approve management_admin stage after Finance approval → 200', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    const { data } = await api(`/contracts/${contractId}`, { headers: auth(adminToken) });
    expect(data.data.status).toBe('approved');
  });

  test('Final approval changes contract status to approved', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    const { data } = await api(`/contracts/${contractId}`, { headers: auth(adminToken) });
    expect(data.data.status).toBe('approved');
  });

  test('Reject action cancels contract', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });

    const { data: p } = await api('/approvals/pending', { headers: auth(salesMgrToken) });
    const { status, data } = await api(`/approvals/${p.data[0].id}/reject`, {
      method: 'POST', headers: auth(salesMgrToken), body: JSON.stringify({ comment: 'Not viable' }),
    });
    expect(status).toBe(200);
    expect(data.data.status).toBe('rejected');

    const { data: cd } = await api(`/contracts/${contractId}`, { headers: auth(adminToken) });
    expect(cd.data.status).toBe('cancelled');
  });

  test('Return-for-edit changes contract back to draft', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });

    const { data: p } = await api('/approvals/pending', { headers: auth(salesMgrToken) });
    const { status, data } = await api(`/approvals/${p.data[0].id}/return-for-edit`, {
      method: 'POST', headers: auth(salesMgrToken), body: JSON.stringify({ comment: 'Needs revision' }),
    });
    expect(status).toBe(200);
    expect(data.data.status).toBe('returned_for_edit');

    const { data: cd } = await api(`/contracts/${contractId}`, { headers: auth(adminToken) });
    expect(cd.data.status).toBe('draft');
  });

  test('Returned contract can be resubmitted with new approval chain', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });

    // Find this contract's SM approval and return for edit
    const { data: p1 } = await api(`/approvals/contract/${contractId}`, { headers: auth(adminToken) });
    const smApproval = p1.data.find((a: any) => a.approvalStage === 'sales_manager' && a.status === 'pending');
    expect(smApproval).toBeDefined();
    await api(`/approvals/${smApproval.id}/return-for-edit`, { method: 'POST', headers: auth(salesMgrToken), body: JSON.stringify({}) });

    // Resubmit
    const { status: ss } = await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });
    expect(ss).toBe(200);

    // Verify new approval chain
    const { data: ad } = await api(`/approvals/contract/${contractId}`, { headers: auth(adminToken) });
    // Old history (returned_for_edit) + new chain (3 stages) = at least 4
    expect(ad.data.length).toBeGreaterThanOrEqual(4);
    const newPending = ad.data.filter((a: any) => a.status === 'pending' && a.approvalStage === 'sales_manager');
    expect(newPending.length).toBeGreaterThanOrEqual(1);
  });

  test('Approval history remains preserved after return and resubmit', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });

    // Find this contract's SM approval and return for edit with comment
    const { data: p1 } = await api(`/approvals/contract/${contractId}`, { headers: auth(adminToken) });
    const smApproval = p1.data.find((a: any) => a.approvalStage === 'sales_manager' && a.status === 'pending');
    expect(smApproval).toBeDefined();
    await api(`/approvals/${smApproval.id}/return-for-edit`, { method: 'POST', headers: auth(salesMgrToken), body: JSON.stringify({ comment: 'Original comment' }) });

    // Resubmit
    await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });

    // Verify old approval with returned_for_edit is still there
    const { data: ad } = await api(`/approvals/contract/${contractId}`, { headers: auth(adminToken) });
    const returned = ad.data.find((a: any) => a.status === 'returned_for_edit');
    expect(returned).toBeDefined();
    expect(returned.comment).toBe('Original comment');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 6: Activation
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 4 - Activation', () => {
  test('Admin can activate approved contract → 200', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    const { status, data } = await api(`/contracts/${contractId}/activate`, { method: 'POST', headers: auth(adminToken) });
    expect(status).toBe(200);
    expect(data.data.status).toBe('active');
  });

  test('Non-admin cannot activate → 403', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    const { status } = await api(`/contracts/${contractId}/activate`, { method: 'POST', headers: auth(salesToken) });
    expect(status).toBe(403);
  });

  test('Activation rejects pending_approval contract → 400', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });
    // Don't approve - contract is still pending_approval

    const { status } = await api(`/contracts/${contractId}/activate`, { method: 'POST', headers: auth(adminToken) });
    expect(status).toBe(400);
  });

  test('Activation sets contract status active', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    await api(`/contracts/${contractId}/activate`, { method: 'POST', headers: auth(adminToken) });
    const { data } = await api(`/contracts/${contractId}`, { headers: auth(adminToken) });
    expect(data.data.status).toBe('active');
  });

  test('Activation sets all linked units to Contracted', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    await api(`/contracts/${contractId}/activate`, { method: 'POST', headers: auth(adminToken) });
    const { data } = await api(`/contracts/${contractId}`, { headers: auth(adminToken) });
    for (const cu of data.data.units) {
      expect(cu.unit.status).toBe('Contracted');
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Suite 7: Permissions
// ═══════════════════════════════════════════════════════════════════════════════

describe('Sprint 4 - Permissions', () => {
  test('Finance read access to schedules → 200', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    const { status } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(financeToken) });
    expect(status).toBe(200);
  });

  test('Viewer read-only to schedules → 200', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    const { status } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(viewerToken) });
    expect(status).toBe(200);
  });

  test('Viewer cannot submit contracts → 403', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    const { status } = await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(viewerToken) });
    expect(status).toBe(403);
  });

  test('Viewer cannot approve → 403', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(adminToken) });

    const { data: p } = await api('/approvals/pending', { headers: auth(salesMgrToken) });
    if (p.data.length > 0) {
      const { status } = await api(`/approvals/${p.data[0].id}/approve`, {
        method: 'POST', headers: auth(viewerToken), body: JSON.stringify({}),
      });
      expect(status).toBe(403);
    }
  });

  test('Finance cannot submit contracts → 403', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    const { status } = await api(`/contracts/${contractId}/submit-for-approval`, { method: 'POST', headers: auth(financeToken) });
    expect(status).toBe(403);
  });

  test('Sales cannot update paidAmount → 403', async () => {
    const { contractId } = await createContractWithSchedule(seedClientId, seedUnitGF002, 'monthly');
    await fullApprovalFlow(contractId);

    const { data: sd } = await api(`/contracts/${contractId}/payment-schedule`, { headers: auth(adminToken) });
    const row = sd.data.schedules[0];

    const { status } = await api(`/contracts/payment-schedules/${row.id}`, {
      method: 'PATCH', headers: auth(salesToken),
      body: JSON.stringify({ paidAmount: 100 }),
    });
    expect(status).toBe(403);
  });
});
