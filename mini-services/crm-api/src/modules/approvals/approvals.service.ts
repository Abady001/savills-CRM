import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ApprovalActionDto } from './dto/approval-action.dto';

const STAGE_ROLE_MAP: Record<string, string> = {
  sales_manager: 'Sales Manager',
  finance: 'Finance',
  management_admin: 'Admin',
};

@Injectable()
export class ApprovalsService {
  constructor(private prisma: PrismaService) {}

  async createApprovalChain(contractId: string) {
    // Create 3 approval stages in order
    await this.prisma.approval.createMany({
      data: [
        {
          contractId,
          approvalStage: 'sales_manager',
          status: 'pending',
        },
        {
          contractId,
          approvalStage: 'finance',
          status: 'waiting',
        },
        {
          contractId,
          approvalStage: 'management_admin',
          status: 'waiting',
        },
      ],
    });
  }

  async getPendingApprovals(userRole: string) {
    const where: any = {};

    if (userRole === 'Admin') {
      // Admin sees all pending approvals across all stages
      where.status = 'pending';
    } else if (userRole === 'Sales Manager') {
      where.approvalStage = 'sales_manager';
      where.status = 'pending';
    } else if (userRole === 'Finance') {
      where.approvalStage = 'finance';
      where.status = 'pending';
    }

    return this.prisma.approval.findMany({
      where,
      include: {
        contract: {
          include: {
            client: {
              select: { id: true, name: true },
            },
          },
        },
        reviewer: {
          select: { id: true, name: true, role: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getContractApprovals(contractId: string) {
    const contract = await this.prisma.contract.findUnique({
      where: { id: contractId },
    });

    if (!contract) {
      throw new NotFoundException(`Contract with ID "${contractId}" not found`);
    }

    return this.prisma.approval.findMany({
      where: { contractId },
      include: {
        reviewer: {
          select: { id: true, name: true, role: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async approve(id: string, reviewerId: string, userRole: string, dto: ApprovalActionDto) {
    const approval = await this.prisma.approval.findUnique({
      where: { id },
      include: { contract: true },
    });

    if (!approval) {
      throw new NotFoundException(`Approval with ID "${id}" not found`);
    }

    if (approval.status !== 'pending') {
      throw new BadRequestException(
        `Approval is not pending. Current status: ${approval.status}`,
      );
    }

    const requiredRole = STAGE_ROLE_MAP[approval.approvalStage];
    if (!requiredRole) {
      throw new BadRequestException(`Unknown approval stage: ${approval.approvalStage}`);
    }

    if (userRole !== requiredRole) {
      throw new ForbiddenException(
        `Only users with role "${requiredRole}" can approve this stage (${approval.approvalStage})`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Update this approval
      const updated = await tx.approval.update({
        where: { id },
        data: {
          status: 'approved',
          reviewerId,
          reviewedAt: new Date(),
          comment: dto.comment ?? null,
        },
        include: {
          contract: true,
          reviewer: {
            select: { id: true, name: true, role: true },
          },
        },
      });

      // Sequential activation
      if (approval.approvalStage === 'sales_manager') {
        await tx.approval.updateMany({
          where: {
            contractId: approval.contractId,
            approvalStage: 'finance',
          },
          data: { status: 'pending' },
        });
      } else if (approval.approvalStage === 'finance') {
        await tx.approval.updateMany({
          where: {
            contractId: approval.contractId,
            approvalStage: 'management_admin',
          },
          data: { status: 'pending' },
        });
      } else if (approval.approvalStage === 'management_admin') {
        await tx.contract.update({
          where: { id: approval.contractId },
          data: { status: 'approved' },
        });
      }

      return updated;
    });
  }

  async reject(id: string, reviewerId: string, userRole: string, dto: ApprovalActionDto) {
    const approval = await this.prisma.approval.findUnique({
      where: { id },
    });

    if (!approval) {
      throw new NotFoundException(`Approval with ID "${id}" not found`);
    }

    if (approval.status !== 'pending') {
      throw new BadRequestException(
        `Approval is not pending. Current status: ${approval.status}`,
      );
    }

    const requiredRole = STAGE_ROLE_MAP[approval.approvalStage];
    if (!requiredRole) {
      throw new BadRequestException(`Unknown approval stage: ${approval.approvalStage}`);
    }

    if (userRole !== requiredRole) {
      throw new ForbiddenException(
        `Only users with role "${requiredRole}" can reject this stage (${approval.approvalStage})`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Update this approval
      const updated = await tx.approval.update({
        where: { id },
        data: {
          status: 'rejected',
          reviewerId,
          reviewedAt: new Date(),
          comment: dto.comment ?? null,
        },
        include: {
          reviewer: {
            select: { id: true, name: true, role: true },
          },
        },
      });

      // Set contract to cancelled
      await tx.contract.update({
        where: { id: approval.contractId },
        data: { status: 'cancelled' },
      });

      return updated;
    });
  }

  async returnForEdit(id: string, reviewerId: string, userRole: string, dto: ApprovalActionDto) {
    const approval = await this.prisma.approval.findUnique({
      where: { id },
    });

    if (!approval) {
      throw new NotFoundException(`Approval with ID "${id}" not found`);
    }

    if (approval.status !== 'pending') {
      throw new BadRequestException(
        `Approval is not pending. Current status: ${approval.status}`,
      );
    }

    const requiredRole = STAGE_ROLE_MAP[approval.approvalStage];
    if (!requiredRole) {
      throw new BadRequestException(`Unknown approval stage: ${approval.approvalStage}`);
    }

    if (userRole !== requiredRole) {
      throw new ForbiddenException(
        `Only users with role "${requiredRole}" can return this stage (${approval.approvalStage}) for edit`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Update this approval
      const updated = await tx.approval.update({
        where: { id },
        data: {
          status: 'returned_for_edit',
          reviewerId,
          reviewedAt: new Date(),
          comment: dto.comment ?? null,
        },
        include: {
          reviewer: {
            select: { id: true, name: true, role: true },
          },
        },
      });

      // Set contract back to draft
      await tx.contract.update({
        where: { id: approval.contractId },
        data: { status: 'draft' },
      });

      return updated;
    });
  }
}
