/**
 * Test Utility: Reseed the CRM database to canonical state.
 *
 * This script runs the same seed logic as the production seed script
 * (prisma/seed.ts), but connects directly to the database via Prisma
 * Client — no HTTP server involved.
 *
 * Usage in test files:
 *   import { reseedDatabase } from '../helpers/reseed';
 *   beforeAll(async () => { await reseedDatabase(); });
 */

import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

/**
 * Drop all data and re-create the canonical seed data.
 * Must be called before any test that depends on seed fixtures.
 *
 * Creates a fresh PrismaClient per call and disconnects after completion
 * to avoid holding persistent SQLite connections that conflict with the
 * running server process.
 */
export async function reseedDatabase(): Promise<void> {
  const prisma = new PrismaClient({
    datasourceUrl: (process.env.CRM_DATABASE_URL || 'file:./prisma/dev.db') + '?pool_timeout=30',
  });

  try {
    const tx = prisma;

    // Clean existing data (order matters due to foreign keys)
    // Sprint 5 tables are NOT cleaned here — tests handle their own cleanup via afterAll.
    // This avoids SQLite WAL corruption of the running server's PrismaClient.
    await tx.approval.deleteMany();
    await tx.contractPaymentSchedule.deleteMany();
    await tx.contractUnit.deleteMany();
    await tx.contract.deleteMany();
    await tx.client.deleteMany();
    await tx.reservationUnit.deleteMany();
    await tx.reservation.deleteMany();
    await tx.leadUnitInterest.deleteMany();
    await tx.lead.deleteMany();
    await tx.unit.deleteMany();
    await tx.floor.deleteMany();
    await tx.property.deleteMany();
    await tx.user.deleteMany();

    // ─── Users ──────────────────────────────────────────────────────────────
    const adminPassword = await bcrypt.hash('Admin@123', 10);
    const salesPassword = await bcrypt.hash('Sales@123', 10);
    const salesMgrPassword = await bcrypt.hash('SalesMgr@123', 10);
    const viewerPassword = await bcrypt.hash('Viewer@123', 10);
    const financePassword = await bcrypt.hash('Finance@123', 10);

    const admin = await tx.user.create({
      data: { name: 'Admin User', email: 'admin@propertycrm.com', passwordHash: adminPassword, role: 'Admin' },
    });
    const sales = await tx.user.create({
      data: { name: 'Sales User', email: 'sales@propertycrm.com', passwordHash: salesPassword, role: 'Sales' },
    });
    const salesMgr = await tx.user.create({
      data: { name: 'Sales Manager User', email: 'salesmgr@propertycrm.com', passwordHash: salesMgrPassword, role: 'Sales Manager' },
    });
    await tx.user.create({
      data: { name: 'Viewer User', email: 'viewer@propertycrm.com', passwordHash: viewerPassword, role: 'Viewer' },
    });
    await tx.user.create({
      data: { name: 'Finance User', email: 'finance@propertycrm.com', passwordHash: financePassword, role: 'Finance' },
    });

    // ─── Properties ─────────────────────────────────────────────────────────────
    const property1 = await tx.property.create({
      data: {
        name: 'Central Plaza Property', code: 'CPM', address: '123 Main Street, Downtown',
        description: 'Premier shopping destination in the city center', hasFloors: true,
      },
    });
    const property2 = await tx.property.create({
      data: {
        name: 'Sunset Shopping Center', code: 'SSC', address: '456 Sunset Boulevard, Westside',
        description: 'Family-friendly shopping center with outdoor areas', hasFloors: true,
      },
    });

    // ─── Floors ────────────────────────────────────────────────────────────
    const floorB1 = await tx.floor.create({
      data: { propertyId: property1.id, name: 'Basement 1', floorNumber: -1 },
    });
    const floorF1 = await tx.floor.create({
      data: { propertyId: property1.id, name: 'Ground Floor', floorNumber: 1 },
    });

    // ─── Units ─────────────────────────────────────────────────────────────
    const unit1 = await tx.unit.create({
      data: {
        propertyId: property1.id, floorId: floorF1.id,
        unitName: 'Luxury Fashion Store', unitNumber: 'GF-001', unitCode: 'CPM-GF-001',
        internalArea: 150.5, externalArea: 12.0,
        rentPriceInternal: 350000, rentPriceExternal: 420000,
        servicePriceInternal: 45000, servicePriceExternal: 54000,
        marketingPercentage: 5.0, insuranceType: 'percentage_of_rent', insuranceValue: 2.0,
        status: 'Contracted',
      },
    });
    const unit2 = await tx.unit.create({
      data: {
        propertyId: property1.id, floorId: floorF1.id,
        unitName: 'Electronics Superstore', unitNumber: 'GF-002', unitCode: 'CPM-GF-002',
        internalArea: 200.0, externalArea: 0,
        rentPriceInternal: 280000, rentPriceExternal: 0,
        servicePriceInternal: 35000, servicePriceExternal: 0,
        marketingPercentage: 3.0, insuranceType: 'fixed_amount', insuranceValue: 5000,
        status: 'Available',
      },
    });
    const unit3 = await tx.unit.create({
      data: {
        propertyId: property1.id, floorId: floorB1.id,
        unitName: 'Parking & Storage', unitNumber: 'B1-001', unitCode: 'CPM-B1-001',
        internalArea: 500.0, externalArea: 0,
        rentPriceInternal: 100000, rentPriceExternal: 0,
        servicePriceInternal: 15000, servicePriceExternal: 0,
        marketingPercentage: 0, insuranceType: 'fixed_amount', insuranceValue: 2000,
        status: 'Unrentable',
      },
    });

    // ─── Leads ─────────────────────────────────────────────────────────────
    const lead1 = await tx.lead.create({
      data: {
        name: 'Ahmed Enterprises', phone: '+20 100 123 4567',
        email: 'contact@ahmed-enterprises.com', source: 'Website',
        requestedActivity: 'Retail', status: 'quotation',
        assignedTo: sales.id, notes: 'Interested in ground floor units at CPM',
      },
    });
    const lead2 = await tx.lead.create({
      data: {
        name: 'Nadia Fashion Group', phone: '+20 100 987 6543',
        email: 'info@nadia-fashion.com', source: 'Referral',
        requestedActivity: 'Fashion', status: 'new',
        assignedTo: salesMgr.id,
      },
    });
    const lead3 = await tx.lead.create({
      data: {
        name: 'TechZone Solutions', phone: '+20 111 555 7777',
        status: 'follow_up', notes: 'Looking for larger units, may need 200+ sqm',
      },
    });

    // ─── Lead Unit Interests ───────────────────────────────────────────────
    await tx.leadUnitInterest.create({
      data: { leadId: lead1.id, unitId: unit2.id, interestNote: 'Ground floor retail space' },
    });
    await tx.leadUnitInterest.create({
      data: { leadId: lead1.id, unitId: unit1.id, interestNote: 'Premium location' },
    });
    await tx.leadUnitInterest.create({
      data: { leadId: lead2.id, unitId: unit1.id, interestNote: 'Luxury retail' },
    });

    // ─── Reservation ───────────────────────────────────────────────────────
    const now = new Date();
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() + 1);
    const holdUntil = new Date(startDate);
    holdUntil.setDate(holdUntil.getDate() + 7);

    await tx.reservation.create({
      data: {
        reservationNumber: `RES-${startDate.toISOString().slice(0, 10).replace(/-/g, '')}-0001`,
        leadId: lead1.id, startDate, holdUntil,
        status: 'active', notes: 'Temporary hold while quotation is prepared',
        createdBy: sales.id,
        units: { create: { unitId: unit2.id } },
      },
    });

    // ─── Clients (Sprint 3 seed) ──────────────────────────────────────────
    await tx.client.create({
      data: {
        leadId: lead3.id, name: 'TechZone Solutions', phone: '+20 111 555 7777',
        clientType: 'company', commercialRegister: 'CR-2024-00123',
        address: '45 Technology Park, Smart City',
      },
    });
    await tx.client.create({
      data: {
        name: 'Al-Mansour Trading Co.', phone: '+20 100 444 8888',
        email: 'info@almansour-trading.com', clientType: 'individual',
        nationalId: '28501010112345', address: '78 Commerce Street, Cairo',
      },
    });

    // ─── Draft Contract (Sprint 3 seed) ────────────────────────────────────
    const internalRent = unit2.internalArea * unit2.rentPriceInternal;
    const totalRent = internalRent;
    const totalServices = unit2.internalArea * unit2.servicePriceInternal;
    const marketingFee = totalRent * (unit2.marketingPercentage / 100);
    const insurance = unit2.insuranceValue; // fixed_amount
    const unitTotal = totalRent + totalServices + marketingFee + insurance;

    const contractDate = new Date(now);
    contractDate.setDate(contractDate.getDate() + 15);
    const contractEnd = new Date(contractDate);
    contractEnd.setMonth(contractEnd.getMonth() + 12);

    const clients = await tx.client.findMany({ orderBy: { createdAt: 'asc' } });
    const techZoneClient = clients[0]; // TechZone (from lead3)

    await tx.contract.create({
      data: {
        clientId: techZoneClient.id,
        contractNumber: `CTR-${contractDate.toISOString().slice(0, 10).replace(/-/g, '')}-0001`,
        startDate: contractDate, endDate: contractEnd, durationMonths: 12,
        status: 'draft', totalRent, totalServices, totalMarketing: marketingFee,
        totalInsurance: insurance, grandTotal: unitTotal,
        units: {
          create: {
            unitId: unit2.id,
            internalAreaSnapshot: unit2.internalArea, externalAreaSnapshot: unit2.externalArea,
            rentPriceInternalSnapshot: unit2.rentPriceInternal, rentPriceExternalSnapshot: unit2.rentPriceExternal,
            servicePriceInternalSnapshot: unit2.servicePriceInternal, servicePriceExternalSnapshot: unit2.servicePriceExternal,
            marketingPercentageSnapshot: unit2.marketingPercentage,
            insuranceTypeSnapshot: unit2.insuranceType, insuranceValueSnapshot: unit2.insuranceValue,
            unitTotal,
          },
        },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}
