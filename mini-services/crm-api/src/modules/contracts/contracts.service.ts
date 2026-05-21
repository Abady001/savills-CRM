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
import { ApprovalsService } from '../approvals/approvals.service';

@Injectable()
export class ContractsService {
  constructor(
    private prisma: PrismaService,
    private pricingService: PricingService,
    private approvalsService: ApprovalsService,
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
                property: { select: { id: true, name: true, code: true } },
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

  async update(id: string, dto: UpdateContractDto) {
    const contract = await this.findById(id);

    if (dto.status !== undefined) {
      // Enforce status transition rules:
      // Draft: can change to cancelled
      // Other statuses: no changes via PATCH (use workflow endpoints)
      if (contract.status === 'draft') {
        if (dto.status !== 'cancelled') {
          throw new BadRequestException(
            `Draft contract can only be changed to "cancelled" via PATCH. Use workflow endpoints for other transitions. Current status: ${contract.status}, requested: ${dto.status}`,
          );
        }
      } else {
        throw new BadRequestException(
          `Contract with status "${contract.status}" cannot be updated via PATCH. Use workflow endpoints (submit-for-approval, activate) for status transitions.`,
        );
      }
    }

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
                property: { select: { id: true, name: true, code: true } },
                floor: { select: { id: true, name: true, floorNumber: true } },
              },
            },
          },
        },
      },
    });
  }

  async submitForApproval(id: string) {
    const contract = await this.findById(id);

    if (contract.status !== 'draft') {
      throw new BadRequestException(
        `Contract must be in draft status to submit for approval. Current status: ${contract.status}`,
      );
    }

    // Verify contract has at least one payment schedule row
    const scheduleCount = await this.prisma.contractPaymentSchedule.count({
      where: { contractId: id },
    });

    if (scheduleCount === 0) {
      throw new BadRequestException(
        'Contract must have at least one payment schedule row before submitting for approval.',
      );
    }

    // Verify payment schedule total equals grand total
    const schedules = await this.prisma.contractPaymentSchedule.findMany({
      where: { contractId: id },
    });

    const scheduleTotal = Math.round(
      schedules.reduce((sum, s) => sum + s.amount, 0) * 100,
    ) / 100;

    if (Math.abs(scheduleTotal - contract.grandTotal) > 0.01) {
      throw new BadRequestException(
        `Payment schedule total (${scheduleTotal}) must equal contract grand total (${contract.grandTotal}).`,
      );
    }

    // Do NOT delete old approvals — preserve history for audit trail
    // Only create new approval chain alongside existing ones

    return this.prisma.$transaction(async (tx) => {
      // Set contract status to pending_approval
      const updatedContract = await tx.contract.update({
        where: { id },
        data: { status: 'pending_approval' },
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

      // Create 3 approval stages
      await tx.approval.createMany({
        data: [
          {
            contractId: id,
            approvalStage: 'sales_manager',
            status: 'pending',
          },
          {
            contractId: id,
            approvalStage: 'finance',
            status: 'waiting',
          },
          {
            contractId: id,
            approvalStage: 'management_admin',
            status: 'waiting',
          },
        ],
      });

      return updatedContract;
    });
  }

  async getContractApprovals(contractId: string) {
    // Validate contract exists
    const contract = await this.findById(contractId);
    if (!contract) {
      throw new NotFoundException(`Contract with ID "${contractId}" not found`);
    }
    return this.approvalsService.getContractApprovals(contractId);
  }

  async activate(id: string) {
    const contract = await this.findById(id);

    if (contract.status !== 'approved') {
      throw new BadRequestException(
        `Contract must be approved before activation. Current status: ${contract.status}`,
      );
    }

    // Verify contract has at least one payment schedule row
    const scheduleCount = await this.prisma.contractPaymentSchedule.count({
      where: { contractId: id },
    });

    if (scheduleCount === 0) {
      throw new BadRequestException(
        'Contract must have at least one payment schedule row before activation.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Set contract status to active
      const updatedContract = await tx.contract.update({
        where: { id },
        data: { status: 'active' },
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

      // Set all linked units to "Contracted"
      const contractUnits = await tx.contractUnit.findMany({
        where: { contractId: id },
        select: { unitId: true },
      });

      if (contractUnits.length > 0) {
        await tx.unit.updateMany({
          where: {
            id: { in: contractUnits.map((cu) => cu.unitId) },
          },
          data: { status: 'Contracted' },
        });
      }

      return updatedContract;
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
