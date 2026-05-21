import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getSummary(propertyId?: string) {
    const unitWhere: Prisma.UnitWhereInput = propertyId ? { propertyId } : {};
    const contractWhere: Prisma.ContractWhereInput = propertyId
      ? { units: { some: { unit: { propertyId } } } }
      : {};
    const approvalContractWhere: Prisma.ContractWhereInput = propertyId
      ? { units: { some: { unit: { propertyId } } } }
      : {};

    const [
      propertyCount,
      unitCount,
      leadCount,
      activeLeadCount,
      clientCount,
      contractCount,
      activeContractCount,
      pendingApprovalCount,
      totalContractValueResult,
    ] = await this.prisma.$transaction([
      this.prisma.property.count(propertyId ? { where: { id: propertyId } } : undefined),
      this.prisma.unit.count({ where: unitWhere }),
      this.prisma.lead.count(),
      this.prisma.lead.count({
        where: {
          status: { notIn: ['rejected', 'contracted'] },
          ...(propertyId
            ? {
                OR: [
                  { interests: { some: { unit: { propertyId } } } },
                  { reservations: { some: { units: { some: { unit: { propertyId } } } } } },
                ],
              }
            : {}),
        },
      }),
      this.prisma.client.count(),
      this.prisma.contract.count({ where: contractWhere }),
      this.prisma.contract.count({
        where: { ...contractWhere, status: 'active' },
      }),
      this.prisma.approval.count({
        where: {
          status: 'pending',
          contract: approvalContractWhere,
        },
      }),
      this.prisma.contract.aggregate({
        _sum: {
          grandTotal: true,
        },
        where: {
          ...contractWhere,
          status: { not: 'cancelled' },
        },
      }),
    ]);

    return {
      propertyCount,
      unitCount,
      leadCount,
      activeLeadCount,
      clientCount,
      contractCount,
      activeContractCount,
      pendingApprovalCount,
      totalContractValue: totalContractValueResult._sum.grandTotal ?? 0,
    };
  }

  async getOccupancy(propertyId?: string) {
    const where: Prisma.UnitWhereInput = propertyId ? { propertyId } : {};

    const [
      totalUnits,
      availableUnits,
      negotiationUnits,
      holdUnits,
      contractedUnits,
      unrentableUnits,
    ] = await this.prisma.$transaction([
      this.prisma.unit.count({ where }),
      this.prisma.unit.count({ where: { ...where, status: 'Available' } }),
      this.prisma.unit.count({ where: { ...where, status: 'Negotiation' } }),
      this.prisma.unit.count({ where: { ...where, status: 'Hold' } }),
      this.prisma.unit.count({ where: { ...where, status: 'Contracted' } }),
      this.prisma.unit.count({ where: { ...where, status: 'Unrentable' } }),
    ]);

    const occupancyRate =
      totalUnits > 0 ? (contractedUnits / totalUnits) * 100 : 0;

    return {
      totalUnits,
      availableUnits,
      negotiationUnits,
      holdUnits,
      contractedUnits,
      unrentableUnits,
      occupancyRate: Math.round(occupancyRate * 100) / 100,
    };
  }

  async getUpcomingDues(days: number = 30, propertyId?: string) {
    const now = new Date();
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);

    const contractWhere: Prisma.ContractWhereInput = propertyId
      ? { units: { some: { unit: { propertyId } } } }
      : {};

    const schedules = await this.prisma.contractPaymentSchedule.findMany({
      where: {
        status: { not: 'paid' },
        dueDate: {
          gte: now,
          lte: futureDate,
        },
        contract: contractWhere,
      },
      include: {
        contract: {
          select: {
            id: true,
            contractNumber: true,
            client: {
              select: { id: true, name: true },
            },
          },
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    return schedules.map((schedule) => ({
      id: schedule.id,
      contractId: schedule.contract.id,
      contractNumber: schedule.contract.contractNumber,
      clientName: schedule.contract.client.name,
      amount: schedule.amount,
      paidAmount: schedule.paidAmount,
      remaining: schedule.amount - schedule.paidAmount,
      dueDate: schedule.dueDate,
      status: schedule.status,
    }));
  }

  async getPendingApprovals(propertyId?: string) {
    const contractWhere: Prisma.ContractWhereInput = propertyId
      ? { units: { some: { unit: { propertyId } } } }
      : {};

    const approvals = await this.prisma.approval.findMany({
      where: {
        status: 'pending',
        contract: contractWhere,
      },
      include: {
        contract: {
          select: {
            id: true,
            contractNumber: true,
            status: true,
            client: {
              select: { id: true, name: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return approvals.map((approval) => ({
      id: approval.id,
      contractId: approval.contract.id,
      contractNumber: approval.contract.contractNumber,
      clientName: approval.contract.client.name,
      approvalStage: approval.approvalStage,
      contractStatus: approval.contract.status,
      createdAt: approval.createdAt,
    }));
  }
}
