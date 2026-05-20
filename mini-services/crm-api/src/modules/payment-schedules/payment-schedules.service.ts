import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { GenerateScheduleDto } from './dto/generate-schedule.dto';
import { UpdatePaymentScheduleDto } from './dto/update-payment-schedule.dto';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

@Injectable()
export class PaymentSchedulesService {
  constructor(private prisma: PrismaService) {}

  async getSchedules(contractId: string) {
    const contract = await this.prisma.contract.findUnique({
      where: { id: contractId },
    });

    if (!contract) {
      throw new NotFoundException(`Contract with ID "${contractId}" not found`);
    }

    const schedules = await this.prisma.contractPaymentSchedule.findMany({
      where: { contractId },
      orderBy: { installmentNumber: 'asc' },
    });

    const totalScheduled = round2(
      schedules.reduce((sum, s) => sum + s.amount, 0),
    );
    const totalPaid = round2(
      schedules.reduce((sum, s) => sum + s.paidAmount, 0),
    );
    const totalRemaining = round2(totalScheduled - totalPaid);

    return {
      schedules,
      summary: {
        totalScheduled,
        totalPaid,
        totalRemaining,
      },
    };
  }

  async generateSchedule(contractId: string, dto: GenerateScheduleDto) {
    const contract = await this.prisma.contract.findUnique({
      where: { id: contractId },
    });

    if (!contract) {
      throw new NotFoundException(`Contract with ID "${contractId}" not found`);
    }

    if (contract.status !== 'draft') {
      throw new BadRequestException(
        `Contract must be in draft status to generate payment schedule. Current status: ${contract.status}`,
      );
    }

    const grandTotal = contract.grandTotal;
    const downPaymentAmount = round2(dto.downPaymentAmount ?? 0);

    // ── Validate ALL inputs BEFORE touching the database ────────────────────

    if (downPaymentAmount < 0) {
      throw new BadRequestException('Down payment amount cannot be negative');
    }
    if (downPaymentAmount > grandTotal) {
      throw new BadRequestException(
        `Down payment amount (${downPaymentAmount}) cannot exceed grand total (${grandTotal})`,
      );
    }

    const startDate = contract.startDate;
    const firstDueDate = dto.firstDueDate
      ? new Date(dto.firstDueDate)
      : startDate;

    // Build records purely in memory (no DB writes)
    const records: {
      installmentNumber: number;
      chargeType: string;
      amount: number;
      dueDate: Date;
    }[] = [];

    if (downPaymentAmount > 0) {
      records.push({
        installmentNumber: 0,
        chargeType: 'down_payment',
        amount: downPaymentAmount,
        dueDate: startDate,
      });
    }

    if (dto.planType === 'custom') {
      if (!dto.customInstallments || dto.customInstallments.length === 0) {
        throw new BadRequestException(
          'customInstallments is required for custom plan type',
        );
      }

      const customSum = round2(
        dto.customInstallments.reduce((sum, ci) => sum + ci.amount, 0),
      );
      const totalRequired = grandTotal - downPaymentAmount;

      if (Math.abs(customSum - totalRequired) > 0.01) {
        throw new BadRequestException(
          `Sum of custom installments (${customSum}) plus down payment (${downPaymentAmount}) must equal grand total (${grandTotal}). Expected installments total: ${totalRequired}, got: ${customSum}`,
        );
      }

      dto.customInstallments.forEach((ci, i) => {
        records.push({
          installmentNumber: i + 1,
          chargeType: 'installment',
          amount: round2(ci.amount),
          dueDate: new Date(ci.dueDate),
        });
      });
    } else {
      const intervalMap: Record<string, number> = {
        monthly: 1,
        quarterly: 3,
        semi_annual: 6,
        annual: 12,
      };

      const intervalMonths = intervalMap[dto.planType];
      if (!intervalMonths) {
        throw new BadRequestException(`Unknown plan type: ${dto.planType}`);
      }

      const remainingBalance = round2(grandTotal - downPaymentAmount);

      if (remainingBalance > 0) {
        const installmentCount = Math.ceil(
          contract.durationMonths / intervalMonths,
        );
        const baseAmount = round2(remainingBalance / installmentCount);

        for (let i = 0; i < installmentCount; i++) {
          let amount: number;
          if (i === installmentCount - 1) {
            const previousSum = round2(baseAmount * (installmentCount - 1));
            amount = round2(remainingBalance - previousSum);
          } else {
            amount = baseAmount;
          }

          const dueDate = new Date(firstDueDate);
          dueDate.setMonth(dueDate.getMonth() + (i + 1) * intervalMonths);

          records.push({
            installmentNumber: i + 1,
            chargeType: 'installment',
            amount: round2(amount),
            dueDate,
          });
        }
      }
    }

    // ── All validation passed — safe to write ──────────────────────────────────
    await this.prisma.contractPaymentSchedule.deleteMany({
      where: { contractId },
    });

    await this.prisma.contractPaymentSchedule.createMany({
      data: records.map((r) => ({
        contractId,
        installmentNumber: r.installmentNumber,
        chargeType: r.chargeType,
        amount: r.amount,
        dueDate: r.dueDate,
      })),
    });

    return this.getSchedules(contractId);
  }

  async updatePaidAmount(id: string, dto: UpdatePaymentScheduleDto) {
    const schedule = await this.prisma.contractPaymentSchedule.findUnique({
      where: { id },
    });

    if (!schedule) {
      throw new NotFoundException(
        `Payment schedule with ID "${id}" not found`,
      );
    }

    const contract = await this.prisma.contract.findUnique({
      where: { id: schedule.contractId },
    });

    if (!contract) {
      throw new NotFoundException(
        `Contract with ID "${schedule.contractId}" not found`,
      );
    }

    if (contract.status !== 'approved' && contract.status !== 'active') {
      throw new BadRequestException(
        `Contract must be approved or active to update payment amounts. Current status: ${contract.status}`,
      );
    }

    const paidAmount = round2(dto.paidAmount);

    if (paidAmount > schedule.amount) {
      throw new BadRequestException(
        `Paid amount (${paidAmount}) cannot exceed schedule amount (${schedule.amount})`,
      );
    }

    let status: string;
    let paidAt: Date | null = null;

    if (paidAmount === 0) {
      status = 'pending';
    } else if (paidAmount < schedule.amount) {
      status = 'partially_paid';
    } else {
      status = 'paid';
      paidAt = new Date();
    }

    const updated = await this.prisma.contractPaymentSchedule.update({
      where: { id },
      data: {
        paidAmount,
        status,
        ...(paidAt && { paidAt }),
      },
    });

    return updated;
  }
}
