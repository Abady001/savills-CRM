import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { UpdateReservationDto } from './dto/update-reservation.dto';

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
                mall: { select: { id: true, name: true, code: true } },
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
                mall: { select: { id: true, name: true, code: true } },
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
                  mall: { select: { id: true, name: true, code: true } },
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
                  mall: { select: { id: true, name: true, code: true } },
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

    return this.prisma.reservation.update({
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
                mall: { select: { id: true, name: true, code: true } },
                floor: { select: { id: true, name: true, floorNumber: true } },
              },
            },
          },
        },
      },
    });
  }
}
