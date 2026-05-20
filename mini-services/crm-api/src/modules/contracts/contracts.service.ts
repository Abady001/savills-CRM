import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractDto } from './dto/update-contract.dto';
import { PricingService } from '../pricing/pricing.service';

@Injectable()
export class ContractsService {
  constructor(
    private prisma: PrismaService,
    private pricingService: PricingService,
  ) {}

  private async generateContractNumber(): Promise<string> {
    const now = new Date();
    const dateStr =
      now.getFullYear().toString() +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0');

    for (let attempt = 0; attempt < 10; attempt++) {
      const suffix = String(Math.floor(Math.random() * 9999) + 1).padStart(4, '0');
      const contractNumber = `CTR-${dateStr}-${suffix}`;

      const existing = await this.prisma.contract.findUnique({
        where: { contractNumber },
      });

      if (!existing) {
        return contractNumber;
      }
    }

    throw new BadRequestException(
      'Failed to generate a unique contract number. Please try again.',
    );
  }

  async findAll(status?: string, clientId?: string) {
    const where: Prisma.ContractWhereInput = {};

    if (status) {
      where.status = status;
    }

    if (clientId) {
      where.clientId = clientId;
    }

    return this.prisma.contract.findMany({
      where,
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
    const contract = await this.prisma.contract.findUnique({
      where: { id },
      include: {
        client: {
          select: { id: true, name: true, phone: true, email: true, clientType: true },
        },
        reservation: {
          include: {
            lead: { select: { id: true, name: true } },
          },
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

    if (!contract) {
      throw new NotFoundException(`Contract with ID "${id}" not found`);
    }

    return contract;
  }

  async calculatePricing(unitIds: string[]) {
    return this.pricingService.calculate(unitIds);
  }

  async create(dto: CreateContractDto) {
    // Validate client
    const client = await this.prisma.client.findUnique({
      where: { id: dto.clientId },
    });
    if (!client) {
      throw new NotFoundException(`Client with ID "${dto.clientId}" not found`);
    }

    // Validate unit IDs
    if (!dto.unitIds || dto.unitIds.length === 0) {
      throw new BadRequestException('At least one unit is required');
    }

    const units = await this.prisma.unit.findMany({
      where: { id: { in: dto.unitIds } },
    });
    const foundIds = new Set(units.map((u) => u.id));
    const missingIds = dto.unitIds.filter((uid) => !foundIds.has(uid));
    if (missingIds.length > 0) {
      throw new NotFoundException(`Unit(s) not found: ${missingIds.join(', ')}`);
    }

    // Validate dates
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be greater than or equal to startDate');
    }
    if (dto.durationMonths < 1) {
      throw new BadRequestException('durationMonths must be at least 1');
    }

    // Calculate pricing using snapshot values
    const pricing = await this.pricingService.calculate(dto.unitIds);

    const contractNumber = await this.generateContractNumber();

    return this.prisma.$transaction(async (tx) => {
      const contract = await tx.contract.create({
        data: {
          clientId: dto.clientId,
          reservationId: dto.reservationId ?? null,
          contractNumber,
          startDate,
          endDate,
          durationMonths: dto.durationMonths,
          status: dto.status || 'draft',
          totalRent: pricing.totalRent,
          totalServices: pricing.totalServices,
          totalMarketing: pricing.totalMarketing,
          totalInsurance: pricing.totalInsurance,
          grandTotal: pricing.grandTotal,
          units: {
            create: pricing.units.map((line) => ({
              unitId: line.unitId,
              internalAreaSnapshot: line.internalArea,
              externalAreaSnapshot: line.externalArea,
              rentPriceInternalSnapshot: line.rentPriceInternal,
              rentPriceExternalSnapshot: line.rentPriceExternal,
              servicePriceInternalSnapshot: line.servicePriceInternal,
              servicePriceExternalSnapshot: line.servicePriceExternal,
              marketingPercentageSnapshot: line.marketingPercentage,
              insuranceTypeSnapshot: line.insuranceType,
              insuranceValueSnapshot: line.insuranceValue,
              unitTotal: line.unitTotal,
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
                  mall: { select: { id: true, name: true, code: true } },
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

  async update(id: string, dto: UpdateContractDto) {
    const contract = await this.findById(id);

    return this.prisma.contract.update({
      where: { id },
      data: {
        ...(dto.status !== undefined && { status: dto.status }),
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
                mall: { select: { id: true, name: true, code: true } },
                floor: { select: { id: true, name: true, floorNumber: true } },
              },
            },
          },
        },
      },
    });
  }

  async delete(id: string) {
    const contract = await this.findById(id);

    // Only allow deleting draft contracts
    if (contract.status !== 'draft') {
      throw new BadRequestException(
        `Cannot delete contract "${contract.contractNumber}" with status "${contract.status}". Only draft contracts can be deleted.`,
      );
    }

    await this.prisma.contract.delete({ where: { id } });
    return { deleted: true, id };
  }
}
