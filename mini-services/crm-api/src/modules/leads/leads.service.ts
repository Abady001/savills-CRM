import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';

@Injectable()
export class LeadsService {
  constructor(private prisma: PrismaService) {}

  async findAll(search?: string, status?: string, assignedTo?: string) {
    const where: Prisma.LeadWhereInput = {};

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { phone: { contains: search } },
        { email: { contains: search } },
      ];
    }

    if (status) {
      where.status = status;
    }

    if (assignedTo) {
      where.assignedTo = assignedTo;
    }

    return this.prisma.lead.findMany({
      where,
      include: {
        assignedToUser: {
          select: { id: true, name: true, email: true, role: true },
        },
        _count: {
          select: { interests: true, reservations: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string) {
    const lead = await this.prisma.lead.findUnique({
      where: { id },
      include: {
        assignedToUser: {
          select: { id: true, name: true, email: true, role: true },
        },
        interests: {
          include: {
            unit: {
              include: {
                property: { select: { id: true, name: true, code: true } },
                floor: { select: { id: true, name: true, floorNumber: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        reservations: {
          include: {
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
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!lead) {
      throw new NotFoundException(`Lead with ID "${id}" not found`);
    }

    return lead;
  }

  async create(dto: CreateLeadDto, userId: string) {
    if (dto.assignedTo) {
      const user = await this.prisma.user.findUnique({
        where: { id: dto.assignedTo },
      });
      if (!user) {
        throw new NotFoundException(
          `User with ID "${dto.assignedTo}" not found`,
        );
      }
    }

    return this.prisma.lead.create({
      data: {
        name: dto.name,
        phone: dto.phone,
        email: dto.email,
        source: dto.source,
        requestedActivity: dto.requestedActivity,
        status: dto.status,
        assignedTo: dto.assignedTo,
        notes: dto.notes,
      },
      include: {
        assignedToUser: {
          select: { id: true, name: true, email: true, role: true },
        },
        _count: {
          select: { interests: true, reservations: true },
        },
      },
    });
  }

  async update(id: string, dto: UpdateLeadDto) {
    const lead = await this.findById(id);

    if (dto.assignedTo !== undefined) {
      if (dto.assignedTo !== null) {
        const user = await this.prisma.user.findUnique({
          where: { id: dto.assignedTo },
        });
        if (!user) {
          throw new NotFoundException(
            `User with ID "${dto.assignedTo}" not found`,
          );
        }
      }
    }

    return this.prisma.lead.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.email !== undefined && { email: dto.email }),
        ...(dto.source !== undefined && { source: dto.source }),
        ...(dto.requestedActivity !== undefined && {
          requestedActivity: dto.requestedActivity,
        }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.assignedTo !== undefined && { assignedTo: dto.assignedTo }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      },
      include: {
        assignedToUser: {
          select: { id: true, name: true, email: true, role: true },
        },
        _count: {
          select: { interests: true, reservations: true },
        },
      },
    });
  }

  async delete(id: string) {
    await this.findById(id);
    await this.prisma.lead.delete({ where: { id } });
    return { deleted: true, id };
  }

  async addInterest(
    leadId: string,
    dto: { unitId: string; interestNote?: string },
    userId: string,
  ) {
    const lead = await this.prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) {
      throw new NotFoundException(`Lead with ID "${leadId}" not found`);
    }

    const unit = await this.prisma.unit.findUnique({
      where: { id: dto.unitId },
    });
    if (!unit) {
      throw new NotFoundException(`Unit with ID "${dto.unitId}" not found`);
    }

    try {
      return await this.prisma.leadUnitInterest.create({
        data: {
          leadId,
          unitId: dto.unitId,
          interestNote: dto.interestNote,
        },
        include: {
          unit: {
            include: {
              property: { select: { id: true, name: true, code: true } },
              floor: { select: { id: true, name: true, floorNumber: true } },
            },
          },
        },
      });
    } catch (error: any) {
      if (
        error?.code === 'P2002' ||
        error?.message?.includes('Unique constraint failed')
      ) {
        throw new ConflictException(
          `Unit "${unit.unitCode}" is already in the interest list for this lead`,
        );
      }
      throw error;
    }
  }

  async removeInterest(leadId: string, interestId: string, userId: string) {
    const interest = await this.prisma.leadUnitInterest.findUnique({
      where: { id: interestId },
    });

    if (!interest) {
      throw new NotFoundException(
        `Lead interest with ID "${interestId}" not found`,
      );
    }

    if (interest.leadId !== leadId) {
      throw new BadRequestException(
        `Interest "${interestId}" does not belong to lead "${leadId}"`,
      );
    }

    await this.prisma.leadUnitInterest.delete({ where: { id: interestId } });
    return { deleted: true, id: interestId };
  }

  async convertToClient(
    leadId: string,
    dto: { clientType: string; nationalId?: string; commercialRegister?: string; address?: string },
  ) {
    const lead = await this.prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) {
      throw new NotFoundException(`Lead with ID "${leadId}" not found`);
    }

    // Check if client already exists for this lead
    const existingClient = await this.prisma.client.findUnique({
      where: { leadId },
    });

    if (existingClient) {
      throw new ConflictException(
        `Lead "${lead.name}" has already been converted to a client (Client ID: ${existingClient.id})`,
      );
    }

    // Create client from lead data
    // Note: Lead status is NOT changed. Client conversion means the lead has been
    // qualified as a client, but no contract exists yet. Status changes to
    // 'contracted' should only happen when an actual contract is activated (future sprint).
    const client = await this.prisma.client.create({
      data: {
        leadId,
        name: lead.name,
        phone: lead.phone,
        email: lead.email,
        clientType: dto.clientType,
        nationalId: dto.nationalId,
        commercialRegister: dto.commercialRegister,
        address: dto.address,
      },
      include: {
        lead: {
          select: { id: true, name: true, phone: true, email: true },
        },
        _count: {
          select: { contracts: true },
        },
      },
    });

    return client;
  }
}
