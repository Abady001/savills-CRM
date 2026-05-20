import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getSummary() {
    const [
      mallCount,
      unitCount,
      leadCount,
      activeLeadCount,
      clientCount,
      contractCount,
      activeContractCount,
      pendingApprovalCount,
      totalContractValueResult,
    ] = await this.prisma.$transaction([
      this.prisma.mall.count(),
      this.prisma.unit.count(),
      this.prisma.lead.count(),
      this.prisma.lead.count({
        where: {
          status: { notIn: ['rejected', 'contracted'] },
        },
      }),
      this.prisma.client.count(),
      this.prisma.contract.count(),
      this.prisma.contract.count({
        where: { status: 'active' },
      }),
      this.prisma.approval.count({
        where: { status: 'pending' },
      }),
      this.prisma.contract.aggregate({
        _sum: {
          grandTotal: true,
        },
        where: {
          status: { not: 'cancelled' },
        },
      }),
    ]);

    return {
      mallCount,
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

  async getOccupancy() {
    const [
      totalUnits,
      availableUnits,
      negotiationUnits,
      holdUnits,
      contractedUnits,
      unrentableUnits,
    ] = await this.prisma.$transaction([
      this.prisma.unit.count(),
      this.prisma.unit.count({ where: { status: 'Available' } }),
      this.prisma.unit.count({ where: { status: 'Negotiation' } }),
      this.prisma.unit.count({ where: { status: 'Hold' } }),
      this.prisma.unit.count({ where: { status: 'Contracted' } }),
      this.prisma.unit.count({ where: { status: 'Unrentable' } }),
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

  async getUpcomingDues(days: number = 30) {
    const now = new Date();
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);

    const schedules = await this.prisma.contractPaymentSchedule.findMany({
      where: {
        status: { not: 'paid' },
        dueDate: {
          gte: now,
          lte: futureDate,
        },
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

  async getPendingApprovals() {
    const approvals = await this.prisma.approval.findMany({
      where: {
        status: 'pending',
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
