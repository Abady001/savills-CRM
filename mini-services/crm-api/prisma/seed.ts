import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient({
  datasourceUrl: process.env.CRM_DATABASE_URL,
});

async function main() {
  console.log('🌱 Seeding Mall CRM database...\n');

  // Clean existing data (order matters due to foreign keys)
  await prisma.reservationUnit.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.leadUnitInterest.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.unit.deleteMany();
  await prisma.floor.deleteMany();
  await prisma.mall.deleteMany();
  await prisma.user.deleteMany();

  // Create users
  const adminPassword = await bcrypt.hash('Admin@123', 10);
  const salesPassword = await bcrypt.hash('Sales@123', 10);

  const admin = await prisma.user.create({
    data: {
      name: 'Admin User',
      email: 'admin@mallcrm.com',
      passwordHash: adminPassword,
      role: 'Admin',
    },
  });

  const sales = await prisma.user.create({
    data: {
      name: 'Sales User',
      email: 'sales@mallcrm.com',
      passwordHash: salesPassword,
      role: 'Sales',
    },
  });

  console.log('✅ Users created:');
  console.log(`   Admin: ${admin.email} (Admin@123)`);
  console.log(`   Sales: ${sales.email} (Sales@123)\n`);

  // Create malls
  const mall1 = await prisma.mall.create({
    data: {
      name: 'Central Plaza Mall',
      code: 'CPM',
      address: '123 Main Street, Downtown',
      description: 'Premier shopping destination in the city center',
      hasFloors: true,
    },
  });

  const mall2 = await prisma.mall.create({
    data: {
      name: 'Sunset Shopping Center',
      code: 'SSC',
      address: '456 Sunset Boulevard, Westside',
      description: 'Family-friendly shopping center with outdoor areas',
      hasFloors: true,
    },
  });

  console.log('✅ Malls created:');
  console.log(`   ${mall1.name} (${mall1.code})`);
  console.log(`   ${mall2.name} (${mall2.code})\n`);

  // Create floors for mall1
  const floor1B1 = await prisma.floor.create({
    data: {
      mallId: mall1.id,
      name: 'Basement 1',
      floorNumber: -1,
    },
  });

  const floor1F1 = await prisma.floor.create({
    data: {
      mallId: mall1.id,
      name: 'Ground Floor',
      floorNumber: 1,
    },
  });

  console.log('✅ Floors created:');
  console.log(`   ${floor1B1.name} (Floor ${floor1B1.floorNumber}) - ${mall1.name}`);
  console.log(`   ${floor1F1.name} (Floor ${floor1F1.floorNumber}) - ${mall1.name}\n`);

  // Create units
  const unit1 = await prisma.unit.create({
    data: {
      mallId: mall1.id,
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
      mallId: mall1.id,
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
      mallId: mall1.id,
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

  // Create Sales Manager user
  const salesMgrPassword = await bcrypt.hash('SalesMgr@123', 10);
  const salesMgr = await prisma.user.create({
    data: {
      name: 'Sales Manager User',
      email: 'salesmgr@mallcrm.com',
      passwordHash: salesMgrPassword,
      role: 'Sales Manager',
    },
  });

  console.log('✅ Sales Manager created:');
  console.log(`   Sales Manager: ${salesMgr.email} (SalesMgr@123)\n`);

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
  const unitGF002 = await prisma.unit.findFirst({ where: { unitCode: 'CPM-GF-002' } });
  const unitGF001 = await prisma.unit.findFirst({ where: { unitCode: 'CPM-GF-001' } });

  if (unitGF002) {
    await prisma.leadUnitInterest.create({
      data: { leadId: lead1.id, unitId: unitGF002.id, interestNote: 'Ground floor retail space' },
    });
  }
  if (unitGF001) {
    await prisma.leadUnitInterest.create({
      data: { leadId: lead1.id, unitId: unitGF001.id, interestNote: 'Premium location' },
    });
  }
  if (unitGF001) {
    await prisma.leadUnitInterest.create({
      data: { leadId: lead2.id, unitId: unitGF001.id, interestNote: 'Luxury retail' },
    });
  }

  console.log('✅ Lead unit interests created\n');

  // Create a reservation
  const now = new Date();
  const startDate = new Date(now);
  startDate.setDate(startDate.getDate() + 1);
  const holdUntil = new Date(startDate);
  holdUntil.setDate(holdUntil.getDate() + 7);

  if (unitGF002) {
    const resNum = `RES-${startDate.toISOString().slice(0, 10).replace(/-/g, '')}-0001`;
    const reservation = await prisma.reservation.create({
      data: {
        reservationNumber: resNum,
        leadId: lead1.id,
        startDate: startDate,
        holdUntil: holdUntil,
        status: 'active',
        notes: 'Temporary hold while quotation is prepared',
        createdBy: sales.id,
        units: {
          create: { unitId: unitGF002.id },
        },
      },
    });
    console.log(`✅ Reservation created: ${reservation.reservationNumber}`);
  }

  console.log('\n🎉 Sprint 2 seed completed successfully!');
  console.log('\n--- Sprint 2 Test Credentials ---');
  console.log('Sales Manager: salesmgr@mallcrm.com / SalesMgr@123');
  console.log('\n--- All Test Credentials ---');
  console.log('Admin: admin@mallcrm.com / Admin@123');
  console.log('Sales: sales@mallcrm.com / Sales@123');
  console.log('Sales Manager: salesmgr@mallcrm.com / SalesMgr@123');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
