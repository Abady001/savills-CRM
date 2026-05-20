import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function seed() {
  console.log('Seeding database...');

  const hashedPassword = await bcrypt.hash('Admin@123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@mallcrm.com' },
    update: {},
    create: {
      name: 'System Admin',
      email: 'admin@mallcrm.com',
      passwordHash: hashedPassword,
      role: 'Admin',
    },
  });

  console.log(`Admin user created: ${admin.email}`);

  // Create sample malls
  const mall1 = await prisma.mall.create({
    data: {
      name: 'City Center Mall',
      code: 'CCM',
      address: '123 Main Street, Downtown',
      description: 'Premium shopping destination in the city center',
      hasFloors: true,
    },
  });

  const mall2 = await prisma.mall.create({
    data: {
      name: 'Riverside Plaza',
      code: 'RSP',
      address: '456 River Road, East Side',
      description: 'Modern open-air plaza with river views',
      hasFloors: true,
    },
  });

  console.log(`Created malls: ${mall1.name}, ${mall2.name}`);

  // Create floors for mall1
  const floor1 = await prisma.floor.create({
    data: {
      mallId: mall1.id,
      name: 'Ground Floor',
      floorNumber: 0,
    },
  });

  const floor2 = await prisma.floor.create({
    data: {
      mallId: mall1.id,
      name: 'First Floor',
      floorNumber: 1,
    },
  });

  console.log(`Created floors for ${mall1.name}: Ground, First`);

  // Create sample units
  await prisma.unit.createMany({
    data: [
      {
        mallId: mall1.id,
        floorId: floor1.id,
        unitName: 'Food Court Main',
        unitNumber: 'GF-001',
        unitCode: 'CCM-GF-001',
        internalArea: 120.5,
        externalArea: 0,
        rentPriceInternal: 5000,
        rentPriceExternal: 0,
        servicePriceInternal: 500,
        servicePriceExternal: 0,
        marketingPercentage: 3,
        insuranceType: 'Percentage of rent',
        insuranceValue: 5,
        status: 'Available',
      },
      {
        mallId: mall1.id,
        floorId: floor1.id,
        unitName: 'Retail Store A',
        unitNumber: 'GF-002',
        unitCode: 'CCM-GF-002',
        internalArea: 85.0,
        externalArea: 15.0,
        rentPriceInternal: 3500,
        rentPriceExternal: 500,
        servicePriceInternal: 350,
        servicePriceExternal: 50,
        marketingPercentage: 2.5,
        insuranceType: 'Fixed value',
        insuranceValue: 200,
        status: 'Contracted',
      },
      {
        mallId: mall1.id,
        floorId: floor2.id,
        unitName: 'Fashion Boutique',
        unitNumber: '1F-001',
        unitCode: 'CCM-1F-001',
        internalArea: 60.0,
        externalArea: 0,
        rentPriceInternal: 4000,
        rentPriceExternal: 0,
        servicePriceInternal: 400,
        servicePriceExternal: 0,
        marketingPercentage: 3,
        insuranceType: 'Percentage of rent',
        insuranceValue: 5,
        status: 'Negotiation',
      },
    ],
  });

  console.log('Created sample units');

  // Create a sample user for other roles
  const salesHashedPassword = await bcrypt.hash('Sales@123', 10);
  const salesUser = await prisma.user.upsert({
    where: { email: 'sales@mallcrm.com' },
    update: {},
    create: {
      name: 'Sales User',
      email: 'sales@mallcrm.com',
      passwordHash: salesHashedPassword,
      role: 'Sales',
    },
  });
  console.log(`Sales user created: ${salesUser.email}`);

  console.log('\nSeeding complete!');
  console.log('---');
  console.log('Admin login: admin@mallcrm.com / Admin@123');
  console.log('Sales login: sales@mallcrm.com / Sales@123');
}

seed()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
