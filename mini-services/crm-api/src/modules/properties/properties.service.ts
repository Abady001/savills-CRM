import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePropertyDto } from './dto/create-property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';

@Injectable()
export class PropertiesService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.property.findMany({
      include: {
        _count: {
          select: { floors: true, units: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      include: {
        floors: {
          orderBy: { floorNumber: 'asc' },
          include: {
            _count: { select: { units: true } },
          },
        },
        units: true,
      },
    });

    if (!property) {
      throw new NotFoundException(`Property with ID "${id}" not found`);
    }

    return property;
  }

  async create(dto: CreatePropertyDto) {
    const existing = await this.prisma.property.findUnique({
      where: { code: dto.code },
    });

    if (existing) {
      throw new ConflictException(`Property with code "${dto.code}" already exists`);
    }

    return this.prisma.property.create({
      data: {
        name: dto.name,
        code: dto.code,
        address: dto.address,
        description: dto.description,
        hasFloors: dto.hasFloors ?? true,
      },
    });
  }

  async update(id: string, dto: UpdatePropertyDto) {
    await this.findById(id);

    if (dto.code) {
      const existing = await this.prisma.property.findFirst({
        where: { code: dto.code, NOT: { id } },
      });

      if (existing) {
        throw new ConflictException(`Property with code "${dto.code}" already exists`);
      }
    }

    return this.prisma.property.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.code !== undefined && { code: dto.code }),
        ...(dto.address !== undefined && { address: dto.address }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.hasFloors !== undefined && { hasFloors: dto.hasFloors }),
      },
    });
  }

  async delete(id: string) {
    const property = await this.findById(id);

    const floorCount = await this.prisma.floor.count({
      where: { propertyId: id },
    });

    const unitCount = await this.prisma.unit.count({
      where: { propertyId: id },
    });

    if (floorCount > 0 || unitCount > 0) {
      throw new BadRequestException(
        `Cannot delete property "${property.name}" because it has ${floorCount} floor(s) and ${unitCount} unit(s). Delete them first.`,
      );
    }

    await this.prisma.property.delete({ where: { id } });

    return { deleted: true, id };
  }

  async exportCsv(): Promise<string> {
    const properties = await this.prisma.property.findMany({
      orderBy: { name: 'asc' },
    });

    const header = 'id,name,code,address,description,hasFloors,createdAt,updatedAt';
    const rows = properties.map((m) =>
      [
        m.id,
        this.escapeCsv(m.name),
        this.escapeCsv(m.code),
        this.escapeCsv(m.address),
        this.escapeCsv(m.description || ''),
        m.hasFloors,
        m.createdAt.toISOString(),
        m.updatedAt.toISOString(),
      ].join(','),
    );

    return [header, ...rows].join('\n');
  }

  private escapeCsv(value: string): string {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }
}
