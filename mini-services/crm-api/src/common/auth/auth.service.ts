import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { Role } from './types';

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

export interface LoginResponse {
  accessToken: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return null;
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return null;
    }

    const { passwordHash, ...result } = user;
    return result;
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    const user = await this.validateUser(email, password);

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role as Role,
    };

    return {
      accessToken: this.jwtService.sign(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as Role,
      },
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  /**
   * Reseed the database — Admin-only endpoint for test isolation.
   * Truncates all tables and re-creates the canonical seed data.
   */
  async reseed() {
    const tx = this.prisma;

    // Clean existing data (order matters due to foreign keys)
    await tx.contractUnit.deleteMany();
    await tx.contract.deleteMany();
    await tx.client.deleteMany();
    await tx.reservationUnit.deleteMany();
    await tx.reservation.deleteMany();
    await tx.leadUnitInterest.deleteMany();
    await tx.lead.deleteMany();
    await tx.unit.deleteMany();
    await tx.floor.deleteMany();
    await tx.mall.deleteMany();
    await tx.user.deleteMany();

    // ─── Users ──────────────────────────────────────────────────────────────
    const adminPassword = await bcrypt.hash('Admin@123', 10);
    const salesPassword = await bcrypt.hash('Sales@123', 10);
    const salesMgrPassword = await bcrypt.hash('SalesMgr@123', 10);
    const viewerPassword = await bcrypt.hash('Viewer@123', 10);

    const admin = await tx.user.create({
      data: { name: 'Admin User', email: 'admin@mallcrm.com', passwordHash: adminPassword, role: 'Admin' },
    });
    const sales = await tx.user.create({
      data: { name: 'Sales User', email: 'sales@mallcrm.com', passwordHash: salesPassword, role: 'Sales' },
    });
    const salesMgr = await tx.user.create({
      data: { name: 'Sales Manager User', email: 'salesmgr@mallcrm.com', passwordHash: salesMgrPassword, role: 'Sales Manager' },
    });
    const viewer = await tx.user.create({
      data: { name: 'Viewer User', email: 'viewer@mallcrm.com', passwordHash: viewerPassword, role: 'Viewer' },
    });

    // ─── Malls ─────────────────────────────────────────────────────────────
    const mall1 = await tx.mall.create({
      data: {
        name: 'Central Plaza Mall', code: 'CPM', address: '123 Main Street, Downtown',
        description: 'Premier shopping destination in the city center', hasFloors: true,
      },
    });
    const mall2 = await tx.mall.create({
      data: {
        name: 'Sunset Shopping Center', code: 'SSC', address: '456 Sunset Boulevard, Westside',
        description: 'Family-friendly shopping center with outdoor areas', hasFloors: true,
      },
    });

    // ─── Floors ────────────────────────────────────────────────────────────
    const floorB1 = await tx.floor.create({
      data: { mallId: mall1.id, name: 'Basement 1', floorNumber: -1 },
    });
    const floorF1 = await tx.floor.create({
      data: { mallId: mall1.id, name: 'Ground Floor', floorNumber: 1 },
    });

    // ─── Units ─────────────────────────────────────────────────────────────
    const unit1 = await tx.unit.create({
      data: {
        mallId: mall1.id, floorId: floorF1.id,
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
        mallId: mall1.id, floorId: floorF1.id,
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
        mallId: mall1.id, floorId: floorB1.id,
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
    // TechZone Solutions → client (lead status stays 'follow_up', not 'contracted')
    await tx.client.create({
      data: {
        leadId: lead3.id, name: 'TechZone Solutions', phone: '+20 111 555 7777',
        clientType: 'company', commercialRegister: 'CR-2024-00123',
        address: '45 Technology Park, Smart City',
      },
    });
    // Standalone client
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

    // We need the client IDs — fetch them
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

    return { reseeded: true, message: 'Database reseeded successfully' };
  }
}
