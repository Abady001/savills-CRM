import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { UpdateReservationDto } from './dto/update-reservation.dto';

export interface ReservationConversionData {
  clientId?: string;
  startDate: string;
  endDate: string;
  durationMonths: number;
  clientType?: string;
  address?: string;
  nationalId?: string;
  commercialRegister?: string;
}

@Injectable()
export class ReservationsService {
  constructor(private prisma: PrismaService) {}

  private async generateReservationNumber(): Promise<string> {
    const now = new Date();
    const dateStr =
      now.getFullYear().toString() +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0');

    for (let attempt = 0; attempt < 10; attempt++) {
      const suffix = String(Math.floor(Math.random() * 9999) + 1).padStart(4, '0');
      const reservationNumber = `RES-${dateStr}-${suffix}`;

      const existing = await this.prisma.reservation.findUnique({
        where: { reservationNumber },
      });

      if (!existing) {
        return reservationNumber;
      }
    }

    throw new BadRequestException(
      'Failed to generate a unique reservation number. Please try again.',
    );
  }

  private async checkUnitConflicts(
    unitIds: string[],
    startDate: Date,
    holdUntil: Date,
    excludeReservationId?: string,
  ): Promise<void> {
    for (const unitId of unitIds) {
      const unit = await this.prisma.unit.findUnique({
        where: { id: unitId },
        select: { unitCode: true },
      });

      const existing = await this.prisma.reservation.findFirst({
        where: {
          status: 'active',
          units: { some: { unitId } },
          holdUntil: { gte: startDate },
          startDate: { lte: holdUntil },
          ...(excludeReservationId && { id: { not: excludeReservationId } }),
        },
      });

      if (existing) {
        throw new BadRequestException(
          `Unit "${unit?.unitCode || unitId}" has an overlapping active reservation (${existing.reservationNumber}). The requested date range conflicts with an existing hold.`,
        );
      }
    }
  }

  async findAll(status?: string) {
    const where: Prisma.ReservationWhereInput = {};

    if (status) {
      where.status = status;
    }

    return this.prisma.reservation.findMany({
      where,
      include: {
        lead: {
          select: { id: true, name: true, phone: true },
        },
        creator: {
          select: { id: true, name: true, email: true, role: true },
        },
        units: {
          include: {
            unit: {
              include: {
                property: { select: { id: true, name: true, code: true } },
                floor: { select: { id: true, name: true, floorNumber: true } },
              },
            },
          },
        },
        _count: {
          select: { units: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string) {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id },
      include: {
        lead: {
          select: { id: true, name: true, phone: true, email: true },
        },
        creator: {
          select: { id: true, name: true, email: true, role: true },
        },
        units: {
          include: {
            unit: {
              include: {
                property: { select: { id: true, name: true, code: true } },
                floor: { select: { id: true, name: true, floorNumber: true } },
              },
            },
          },
        },
      },
    });

    if (!reservation) {
      throw new NotFoundException(`Reservation with ID "${id}" not found`);
    }

    return reservation;
  }

  async create(dto: CreateReservationDto, userId: string) {
    const startDate = new Date(dto.startDate);
    const holdUntil = new Date(dto.holdUntil);

    if (holdUntil < startDate) {
      throw new BadRequestException(
        'holdUntil must be greater than or equal to startDate',
      );
    }

    if (dto.leadId) {
      const lead = await this.prisma.lead.findUnique({
        where: { id: dto.leadId },
      });
      if (!lead) {
        throw new NotFoundException(
          `Lead with ID "${dto.leadId}" not found`,
        );
      }
    }

    if (!dto.unitIds || dto.unitIds.length === 0) {
      throw new BadRequestException('At least one unitId is required');
    }

    // Verify all units exist
    const units = await this.prisma.unit.findMany({
      where: { id: { in: dto.unitIds } },
      select: { id: true, unitCode: true },
    });

    const foundIds = new Set(units.map((u) => u.id));
    const missingIds = dto.unitIds.filter((uid) => !foundIds.has(uid));
    if (missingIds.length > 0) {
      throw new NotFoundException(
        `Unit(s) not found: ${missingIds.join(', ')}`,
      );
    }

    // Check for conflicting active reservations
    await this.checkUnitConflicts(dto.unitIds, startDate, holdUntil);

    const reservationNumber = await this.generateReservationNumber();

    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.create({
        data: {
          reservationNumber,
          leadId: dto.leadId ?? null,
          startDate,
          holdUntil,
          status: dto.status,
          notes: dto.notes,
          createdBy: userId,
          units: {
            create: dto.unitIds.map((unitId) => ({ unitId })),
          },
        },
        include: {
          lead: {
            select: { id: true, name: true, phone: true },
          },
          creator: {
            select: { id: true, name: true, email: true, role: true },
          },
          units: {
            include: {
              unit: {
                include: {
                  property: { select: { id: true, name: true, code: true } },
                  floor: { select: { id: true, name: true, floorNumber: true } },
                },
              },
            },
          },
        },
      });

      return reservation;
    });
  }

  async update(id: string, dto: UpdateReservationDto, userId: string) {
    const existing = await this.findById(id);

    // Validate dates if provided
    let startDate = existing.startDate;
    let holdUntil = existing.holdUntil;

    if (dto.startDate) {
      startDate = new Date(dto.startDate);
    }
    if (dto.holdUntil) {
      holdUntil = new Date(dto.holdUntil);
    }

    if (holdUntil < startDate) {
      throw new BadRequestException(
        'holdUntil must be greater than or equal to startDate',
      );
    }

    if (dto.leadId !== undefined && dto.leadId !== null) {
      const lead = await this.prisma.lead.findUnique({
        where: { id: dto.leadId },
      });
      if (!lead) {
        throw new NotFoundException(
          `Lead with ID "${dto.leadId}" not found`,
        );
      }
    }

    // If unitIds changed, check for conflicts
    if (dto.unitIds !== undefined) {
      if (dto.unitIds.length === 0) {
        throw new BadRequestException('At least one unitId is required');
      }

      // Verify all units exist
      const units = await this.prisma.unit.findMany({
        where: { id: { in: dto.unitIds } },
        select: { id: true, unitCode: true },
      });

      const foundIds = new Set(units.map((u) => u.id));
      const missingIds = dto.unitIds.filter((uid) => !foundIds.has(uid));
      if (missingIds.length > 0) {
        throw new NotFoundException(
          `Unit(s) not found: ${missingIds.join(', ')}`,
        );
      }

      await this.checkUnitConflicts(dto.unitIds, startDate, holdUntil, id);
    }

    return this.prisma.$transaction(async (tx) => {
      // If unitIds provided, replace all reservation units
      if (dto.unitIds !== undefined) {
        await tx.reservationUnit.deleteMany({
          where: { reservationId: id },
        });
        await tx.reservationUnit.createMany({
          data: dto.unitIds.map((unitId) => ({
            reservationId: id,
            unitId,
          })),
        });
      }

      const reservation = await tx.reservation.update({
        where: { id },
        data: {
          ...(dto.leadId !== undefined && { leadId: dto.leadId }),
          ...(dto.startDate && { startDate }),
          ...(dto.holdUntil && { holdUntil }),
          ...(dto.status !== undefined && { status: dto.status }),
          ...(dto.notes !== undefined && { notes: dto.notes }),
        },
        include: {
          lead: {
            select: { id: true, name: true, phone: true },
          },
          creator: {
            select: { id: true, name: true, email: true, role: true },
          },
          units: {
            include: {
              unit: {
                include: {
                  property: { select: { id: true, name: true, code: true } },
                  floor: { select: { id: true, name: true, floorNumber: true } },
                },
              },
            },
          },
        },
      });

      return reservation;
    });
  }

  async cancel(id: string, userId: string) {
    const reservation = await this.findById(id);

    if (reservation.status === 'cancelled') {
      throw new BadRequestException(
        `Reservation "${reservation.reservationNumber}" is already cancelled`,
      );
    }

    if (reservation.status === 'converted') {
      throw new BadRequestException(
        `Reservation "${reservation.reservationNumber}" has already been converted and cannot be cancelled`,
      );
    }

    if (reservation.status === 'expired') {
      throw new BadRequestException(
        `Reservation "${reservation.reservationNumber}" has expired and cannot be cancelled`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.reservation.update({
        where: { id },
        data: { status: 'cancelled' },
        include: {
          lead: {
            select: { id: true, name: true, phone: true },
          },
          creator: {
            select: { id: true, name: true, email: true, role: true },
          },
          units: {
            include: {
              unit: {
                include: {
                  property: { select: { id: true, name: true, code: true } },
                  floor: { select: { id: true, name: true, floorNumber: true } },
                },
              },
            },
          },
        },
      });

      const unitIds = reservation.units.map((ru) => ru.unitId);
      if (unitIds.length > 0) {
        await tx.unit.updateMany({
          where: { id: { in: unitIds }, status: 'Hold' },
          data: { status: 'Available' },
        });
      }

      return updated;
    });
  }

  async convertToContract(reservationId: string, data: ReservationConversionData) {
    const reservation = await this.findById(reservationId);

    // Validate reservation status
    if (reservation.status === 'cancelled') {
      throw new BadRequestException(
        `Reservation "${reservation.reservationNumber}" is cancelled and cannot be converted`,
      );
    }
    if (reservation.status === 'converted') {
      throw new BadRequestException(
        `Reservation "${reservation.reservationNumber}" has already been converted to a contract`,
      );
    }
    if (reservation.status === 'expired') {
      throw new BadRequestException(
        `Reservation "${reservation.reservationNumber}" has expired and cannot be converted`,
      );
    }

    // Get reservation unit IDs
    const resUnits = await this.prisma.reservationUnit.findMany({
      where: { reservationId },
      select: { unitId: true },
    });
    const unitIds = resUnits.map((ru) => ru.unitId);

    if (unitIds.length === 0) {
      throw new BadRequestException('Reservation has no units');
    }

    // Determine client — explicit clientId, inline creation, or existing client from lead
    let clientId = data.clientId;

    if (!clientId) {
      // Try inline client creation from provided fields
      if (data.clientType && reservation.leadId) {
        const lead = await this.prisma.lead.findUnique({
          where: { id: reservation.leadId },
        });
        if (lead) {
          const createdClient = await this.prisma.client.create({
            data: {
              leadId: lead.id,
              name: lead.name,
              phone: lead.phone,
              email: lead.email || null,
              clientType: data.clientType as any,
              address: data.address || null,
              nationalId: data.nationalId || null,
              commercialRegister: data.commercialRegister || null,
            },
          });
          clientId = createdClient.id;
        }
      }

      // Fall back to existing client linked to the lead
      if (!clientId && reservation.leadId) {
        const existingClient = await this.prisma.client.findUnique({
          where: { leadId: reservation.leadId },
        });
        if (existingClient) {
          clientId = existingClient.id;
        }
      }
    }

    if (!clientId) {
      throw new BadRequestException(
        'No client available for this reservation. Provide an explicit clientId, ' +
        'or include clientType with the reservation\'s lead to create a client inline.',
      );
    }

    // Validate client
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });
    if (!client) {
      throw new NotFoundException(`Client with ID "${clientId}" not found`);
    }

    // Validate dates
    const startDate = new Date(data.startDate);
    const endDate = new Date(data.endDate);
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be greater than or equal to startDate');
    }
    if (data.durationMonths < 1) {
      throw new BadRequestException('durationMonths must be at least 1');
    }

    // Calculate pricing
    const units = await this.prisma.unit.findMany({
      where: { id: { in: unitIds } },
    });

    const pricingLines = units.map((unit) => {
      const internalRent = unit.internalArea * unit.rentPriceInternal;
      const externalRent = unit.externalArea * unit.rentPriceExternal;
      const totalRent = internalRent + externalRent;
      const internalServices = unit.internalArea * unit.servicePriceInternal;
      const externalServices = unit.externalArea * unit.servicePriceExternal;
      const totalServices = internalServices + externalServices;
      const marketingFee = totalRent * (unit.marketingPercentage / 100);
      const insurance =
        unit.insuranceType === 'fixed_amount'
          ? unit.insuranceValue
          : totalRent * (unit.insuranceValue / 100);
      const unitTotal = totalRent + totalServices + marketingFee + insurance;

      return { unit, totalRent, totalServices, marketingFee, insurance, unitTotal };
    });

    const totalRent = pricingLines.reduce((sum, l) => sum + l.totalRent, 0);
    const totalServices = pricingLines.reduce((sum, l) => sum + l.totalServices, 0);
    const totalMarketing = pricingLines.reduce((sum, l) => sum + l.marketingFee, 0);
    const totalInsurance = pricingLines.reduce((sum, l) => sum + l.insurance, 0);
    const grandTotal = pricingLines.reduce((sum, l) => sum + l.unitTotal, 0);

    // Generate contract number
    const now = new Date();
    const dateStr =
      now.getFullYear().toString() +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0');

    let contractNumber: string | null = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      const suffix = String(Math.floor(Math.random() * 9999) + 1).padStart(4, '0');
      const candidate = `CTR-${dateStr}-${suffix}`;
      const existing = await this.prisma.contract.findUnique({ where: { contractNumber: candidate } });
      if (!existing) {
        contractNumber = candidate;
        break;
      }
    }
    if (!contractNumber) {
      throw new BadRequestException('Failed to generate a unique contract number');
    }

    return this.prisma.$transaction(async (tx) => {
      // Mark reservation as converted
      await tx.reservation.update({
        where: { id: reservationId },
        data: { status: 'converted' },
      });

      // Create contract
      const contract = await tx.contract.create({
        data: {
          clientId,
          reservationId,
          contractNumber,
          startDate,
          endDate,
          durationMonths: data.durationMonths,
          status: 'draft',
          totalRent: Math.round(totalRent * 100) / 100,
          totalServices: Math.round(totalServices * 100) / 100,
          totalMarketing: Math.round(totalMarketing * 100) / 100,
          totalInsurance: Math.round(totalInsurance * 100) / 100,
          grandTotal: Math.round(grandTotal * 100) / 100,
          units: {
            create: pricingLines.map((line) => ({
              unitId: line.unit.id,
              internalAreaSnapshot: line.unit.internalArea,
              externalAreaSnapshot: line.unit.externalArea,
              rentPriceInternalSnapshot: line.unit.rentPriceInternal,
              rentPriceExternalSnapshot: line.unit.rentPriceExternal,
              servicePriceInternalSnapshot: line.unit.servicePriceInternal,
              servicePriceExternalSnapshot: line.unit.servicePriceExternal,
              marketingPercentageSnapshot: line.unit.marketingPercentage,
              insuranceTypeSnapshot: line.unit.insuranceType,
              insuranceValueSnapshot: line.unit.insuranceValue,
              unitTotal: Math.round(line.unitTotal * 100) / 100,
            })),
          },
        },
        include: {
          client: {
            select: { id: true, name: true, phone: true, clientType: true },
          },
          reservation: {
            select: { id: true, reservationNumber: true },
          },
          units: {
            include: {
              unit: {
                include: {
                  property: { select: { id: true, name: true, code: true } },
                  floor: { select: { id: true, name: true, floorNumber: true } },
                },
              },
            },
          },
        },
      });

      return contract;
    });
  }
}
