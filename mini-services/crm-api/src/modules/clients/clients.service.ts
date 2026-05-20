import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Injectable()
export class ClientsService {
  constructor(private prisma: PrismaService) {}

  async findAll(search?: string, clientType?: string) {
    const where: Prisma.ClientWhereInput = {};

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { phone: { contains: search } },
        { email: { contains: search } },
      ];
    }

    if (clientType) {
      where.clientType = clientType;
    }

    return this.prisma.client.findMany({
      where,
      include: {
        lead: {
          select: { id: true, name: true, phone: true, email: true },
        },
        _count: {
          select: { contracts: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string) {
    const client = await this.prisma.client.findUnique({
      where: { id },
      include: {
        lead: {
          select: { id: true, name: true, phone: true, email: true },
        },
        _count: {
          select: { contracts: true },
        },
      },
    });

    if (!client) {
      throw new NotFoundException(`Client with ID "${id}" not found`);
    }

    return client;
  }

  async create(dto: CreateClientDto) {
    return this.prisma.client.create({
      data: {
        name: dto.name,
        phone: dto.phone,
        email: dto.email,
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
  }

  async update(id: string, dto: UpdateClientDto) {
    await this.findById(id);

    return this.prisma.client.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.email !== undefined && { email: dto.email }),
        ...(dto.clientType !== undefined && { clientType: dto.clientType }),
        ...(dto.nationalId !== undefined && { nationalId: dto.nationalId }),
        ...(dto.commercialRegister !== undefined && { commercialRegister: dto.commercialRegister }),
        ...(dto.address !== undefined && { address: dto.address }),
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
  }

  async delete(id: string) {
    await this.findById(id);

    // Check if client has contracts
    const contractCount = await this.prisma.contract.count({
      where: { clientId: id },
    });

    if (contractCount > 0) {
      throw new ConflictException(
        `Client has ${contractCount} associated contract(s). Delete contracts first.`,
      );
    }

    await this.prisma.client.delete({ where: { id } });
    return { deleted: true, id };
  }
}
