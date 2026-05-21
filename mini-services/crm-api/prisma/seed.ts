import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient({
  datasourceUrl: process.env.CRM_DATABASE_URL,
});

async function main() {
  console.log('🌱 Seeding Property CRM database...\n');

  // Clean existing data (order matters due to foreign keys)
  await prisma.contractUnit.deleteMany();
  await prisma.contract.deleteMany();
  await prisma.client.deleteMany();
  await prisma.reservationUnit.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.leadUnitInterest.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.unit.deleteMany();
  await prisma.floor.deleteMany();
  await prisma.property.deleteMany();
  await prisma.user.deleteMany();

  // Create users
  const adminPassword = await bcrypt.hash('Admin@123', 10);
  const salesPassword = await bcrypt.hash('Sales@123', 10);
  const salesMgrPassword = await bcrypt.hash('SalesMgr@123', 10);
  const viewerPassword = await bcrypt.hash('Viewer@123', 10);
  const financePassword = await bcrypt.hash('Finance@123', 10);

  const admin = await prisma.user.create({
    data: {
      name: 'Admin User',
      email: 'admin@propertycrm.com',
      passwordHash: adminPassword,
      role: 'Admin',
    },
  });

  const sales = await prisma.user.create({
    data: {
      name: 'Sales User',
      email: 'sales@propertycrm.com',
      passwordHash: salesPassword,
      role: 'Sales',
    },
  });

  const salesMgr = await prisma.user.create({
    data: {
      name: 'Sales Manager User',
      email: 'salesmgr@propertycrm.com',
      passwordHash: salesMgrPassword,
      role: 'Sales Manager',
    },
  });

  const viewer = await prisma.user.create({
    data: {
      name: 'Viewer User',
      email: 'viewer@propertycrm.com',
      passwordHash: viewerPassword,
      role: 'Viewer',
    },
  });

  const finance = await prisma.user.create({
    data: {
      name: 'Finance User',
      email: 'finance@propertycrm.com',
      passwordHash: financePassword,
      role: 'Finance',
    },
  });

  console.log('✅ Users created:');
  console.log(`   Admin: ${admin.email} (Admin@123)`);
  console.log(`   Sales: ${sales.email} (Sales@123)`);
  console.log(`   Sales Manager: ${salesMgr.email} (SalesMgr@123)`);
  console.log(`   Finance: ${finance.email} (Finance@123)`);
  console.log(`   Viewer: ${viewer.email} (Viewer@123)\n`);

  // Create properties
  const property1 = await prisma.property.create({
    data: {
      name: 'Central Plaza Property',
      code: 'CPM',
      address: '123 Main Street, Downtown',
      description: 'Premier shopping destination in the city center',
      hasFloors: true,
    },
  });

  const property2 = await prisma.property.create({
    data: {
      name: 'Sunset Shopping Center',
      code: 'SSC',
      address: '456 Sunset Boulevard, Westside',
      description: 'Family-friendly shopping center with outdoor areas',
      hasFloors: true,
    },
  });

  console.log('✅ Properties created:');
  console.log(`   ${property1.name} (${property1.code})`);
  console.log(`   ${property2.name} (${property2.code})\n`);

  // Create floors for property1
  const floor1B1 = await prisma.floor.create({
    data: {
      propertyId: property1.id,
      name: 'Basement 1',
      floorNumber: -1,
    },
  });

  const floor1F1 = await prisma.floor.create({
    data: {
      propertyId: property1.id,
      name: 'Ground Floor',
      floorNumber: 1,
    },
  });

  console.log('✅ Floors created:');
  console.log(`   ${floor1B1.name} (Floor ${floor1B1.floorNumber}) - ${property1.name}`);
  console.log(`   ${floor1F1.name} (Floor ${floor1F1.floorNumber}) - ${property1.name}\n`);

  // Create units
  const unit1 = await prisma.unit.create({
    data: {
      propertyId: property1.id,
      floorId: floor1F1.id,
      unitName: 'Luxury Fashion Store',
      unitNumber: 'GF-001',
      unitCode: 'CPM-GF-001',
      internalArea: 150.5,
      externalArea: 12.0,
      rentPriceInternal: 350000,
      rentPriceExternal: 420000,
      servicePriceInternal: 45000,
      servicePriceExternal: 54000,
      marketingPercentage: 5.0,
      insuranceType: 'percentage_of_rent',
      insuranceValue: 2.0,
      status: 'Contracted',
    },
  });

  const unit2 = await prisma.unit.create({
    data: {
      propertyId: property1.id,
      floorId: floor1F1.id,
      unitName: 'Electronics Superstore',
      unitNumber: 'GF-002',
      unitCode: 'CPM-GF-002',
      internalArea: 200.0,
      externalArea: 0,
      rentPriceInternal: 280000,
      rentPriceExternal: 0,
      servicePriceInternal: 35000,
      servicePriceExternal: 0,
      marketingPercentage: 3.0,
      insuranceType: 'fixed_amount',
      insuranceValue: 5000,
      status: 'Available',
    },
  });

  const unit3 = await prisma.unit.create({
    data: {
      propertyId: property1.id,
      floorId: floor1B1.id,
      unitName: 'Parking & Storage',
      unitNumber: 'B1-001',
      unitCode: 'CPM-B1-001',
      internalArea: 500.0,
      externalArea: 0,
      rentPriceInternal: 100000,
      rentPriceExternal: 0,
      servicePriceInternal: 15000,
      servicePriceExternal: 0,
      marketingPercentage: 0,
      insuranceType: 'fixed_amount',
      insuranceValue: 2000,
      status: 'Unrentable',
    },
  });

  console.log('✅ Units created:');
  console.log(`   ${unit1.unitName} (${unit1.unitCode}) - ${unit1.status}`);
  console.log(`   ${unit2.unitName} (${unit2.unitCode}) - ${unit2.status}`);
  console.log(`   ${unit3.unitName} (${unit3.unitCode}) - ${unit3.status}\n`);

  // --- Sprint 2 Seed Data ---
  // Users already created above.

  // Create leads
  const lead1 = await prisma.lead.create({
    data: {
      name: 'Ahmed Enterprises',
      phone: '+20 100 123 4567',
      email: 'contact@ahmed-enterprises.com',
      source: 'Website',
      requestedActivity: 'Retail',
      status: 'quotation',
      assignedTo: sales.id,
      notes: 'Interested in ground floor units at CPM',
    },
  });

  const lead2 = await prisma.lead.create({
    data: {
      name: 'Nadia Fashion Group',
      phone: '+20 100 987 6543',
      email: 'info@nadia-fashion.com',
      source: 'Referral',
      requestedActivity: 'Fashion',
      status: 'new',
      assignedTo: salesMgr.id,
    },
  });

  const lead3 = await prisma.lead.create({
    data: {
      name: 'TechZone Solutions',
      phone: '+20 111 555 7777',
      status: 'follow_up',
      notes: 'Looking for larger units, may need 200+ sqm',
    },
  });

  console.log('✅ Leads created:');
  console.log(`   ${lead1.name} (${lead1.status})`);
  console.log(`   ${lead2.name} (${lead2.status})`);
  console.log(`   ${lead3.name} (${lead3.status})\n`);

  // Add lead unit interests
  await prisma.leadUnitInterest.create({
    data: { leadId: lead1.id, unitId: unit2.id, interestNote: 'Ground floor retail space' },
  });
  await prisma.leadUnitInterest.create({
    data: { leadId: lead1.id, unitId: unit1.id, interestNote: 'Premium location' },
  });
  await prisma.leadUnitInterest.create({
    data: { leadId: lead2.id, unitId: unit1.id, interestNote: 'Luxury retail' },
  });

  console.log('✅ Lead unit interests created\n');

  // Create reservation
  const now = new Date();
  const startDate = new Date(now);
  startDate.setDate(startDate.getDate() + 1);
  const holdUntil = new Date(startDate);
  holdUntil.setDate(holdUntil.getDate() + 7);

  if (unit2) {
    const resNum = `RES-${startDate.toISOString().slice(0, 10).replace(/-/g, '')}-0001`;
    const reservation1 = await prisma.reservation.create({
      data: {
        reservationNumber: resNum,
        leadId: lead1.id,
        startDate: startDate,
        holdUntil: holdUntil,
        status: 'active',
        notes: 'Temporary hold while quotation is prepared',
        createdBy: sales.id,
        units: {
          create: { unitId: unit2.id },
        },
      },
    });
    console.log(`✅ Reservation created: ${reservation1.reservationNumber}`);
  }

  console.log('\n🎉 Sprint 2 seed completed successfully!\n');

  // --- Sprint 3 Seed Data ---

  // Create a client from lead3 (direct conversion in seed)
  // Note: Lead status stays as 'follow_up' — conversion does NOT change lead status.
  // Lead status transitions to 'contracted' only when a contract is activated (future sprint).
  const client1 = await prisma.client.create({
    data: {
      leadId: lead3.id,
      name: 'TechZone Solutions',
      phone: '+20 111 555 7777',
      clientType: 'company',
      commercialRegister: 'CR-2024-00123',
      address: '45 Technology Park, Smart City',
    },
  });

  // Create a standalone client (no lead)
  const client2 = await prisma.client.create({
    data: {
      name: 'Al-Mansour Trading Co.',
      phone: '+20 100 444 8888',
      email: 'info@almansour-trading.com',
      clientType: 'individual',
      nationalId: '28501010112345',
      address: '78 Commerce Street, Cairo',
    },
  });

  console.log('✅ Clients created:');
  console.log(`   ${client1.name} (company) - from Lead: ${lead3.name}`);
  console.log(`   ${client2.name} (individual)\n`);

  // Create a draft contract for client1 with unit2 (GF-002)
  if (unit2) {
    const contractDate = new Date(now);
    contractDate.setDate(contractDate.getDate() + 15);
    const contractEnd = new Date(contractDate);
    contractEnd.setMonth(contractEnd.getMonth() + 12);

    // Calculate pricing for unit2
    const internalRent = unit2.internalArea * unit2.rentPriceInternal;
    const totalRent = internalRent;
    const totalServices = unit2.internalArea * unit2.servicePriceInternal;
    const marketingFee = totalRent * (unit2.marketingPercentage / 100);
    const insurance = unit2.insuranceValue; // fixed_amount
    const unitTotal = totalRent + totalServices + marketingFee + insurance;

    const contractNum = `CTR-${contractDate.toISOString().slice(0, 10).replace(/-/g, '')}-0001`;
    const contract1 = await prisma.contract.create({
      data: {
        clientId: client1.id,
        contractNumber: contractNum,
        startDate: contractDate,
        endDate: contractEnd,
        durationMonths: 12,
        status: 'draft',
        totalRent,
        totalServices,
        totalMarketing: marketingFee,
        totalInsurance: insurance,
        grandTotal: unitTotal,
        units: {
          create: {
            unitId: unit2.id,
            internalAreaSnapshot: unit2.internalArea,
            externalAreaSnapshot: unit2.externalArea,
            rentPriceInternalSnapshot: unit2.rentPriceInternal,
            rentPriceExternalSnapshot: unit2.rentPriceExternal,
            servicePriceInternalSnapshot: unit2.servicePriceInternal,
            servicePriceExternalSnapshot: unit2.servicePriceExternal,
            marketingPercentageSnapshot: unit2.marketingPercentage,
            insuranceTypeSnapshot: unit2.insuranceType,
            insuranceValueSnapshot: unit2.insuranceValue,
            unitTotal,
          },
        },
      },
    });
    console.log(`✅ Contract created: ${contract1.contractNumber} (grand total: ${unitTotal})`);
  }

  console.log('\n🎉 Sprint 4 seed completed successfully!');
  console.log('\n--- All Test Credentials ---');
  console.log('Admin: admin@propertycrm.com / Admin@123');
  console.log('Sales: sales@propertycrm.com / Sales@123');
  console.log('Sales Manager: salesmgr@propertycrm.com / SalesMgr@123');
  console.log('Finance: finance@propertycrm.com / Finance@123');
  console.log('Viewer: viewer@propertycrm.com / Viewer@123');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
