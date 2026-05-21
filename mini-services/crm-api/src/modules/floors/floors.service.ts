import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateFloorDto } from './dto/create-floor.dto';
import { UpdateFloorDto } from './dto/update-floor.dto';

@Injectable()
export class FloorsService {
  constructor(private prisma: PrismaService) {}

  async findByProperty(propertyId: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: { hasFloors: true, name: true },
    });

    if (!property) {
      throw new NotFoundException(`Property with ID "${propertyId}" not found`);
    }

    return this.prisma.floor.findMany({
      where: { propertyId },
      include: {
        _count: { select: { units: true } },
      },
      orderBy: { floorNumber: 'asc' },
    });
  }

  async findById(id: string) {
    const floor = await this.prisma.floor.findUnique({
      where: { id },
      include: {
        property: true,
        units: {
          orderBy: { unitCode: 'asc' },
        },
      },
    });

    if (!floor) {
      throw new NotFoundException(`Floor with ID "${id}" not found`);
    }

    return floor;
  }

  async create(dto: CreateFloorDto) {
    const property = await this.prisma.property.findUnique({
      where: { id: dto.propertyId },
    });

    if (!property) {
      throw new NotFoundException(`Property with ID "${dto.propertyId}" not found`);
    }

    if (!property.hasFloors) {
      throw new BadRequestException(
        `Property "${property.name}" does not support floors (hasFloors is false)`,
      );
    }

    const existing = await this.prisma.floor.findUnique({
      where: {
        propertyId_floorNumber: {
          propertyId: dto.propertyId,
          floorNumber: dto.floorNumber,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Floor ${dto.floorNumber} already exists in this property`,
      );
    }

    return this.prisma.floor.create({
      data: {
        propertyId: dto.propertyId,
        name: dto.name,
        floorNumber: dto.floorNumber,
      },
    });
  }

  async update(id: string, dto: UpdateFloorDto) {
    const floor = await this.findById(id);

    if (dto.floorNumber !== undefined) {
      const existing = await this.prisma.floor.findFirst({
        where: {
          propertyId: floor.propertyId,
          floorNumber: dto.floorNumber,
          NOT: { id },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Floor ${dto.floorNumber} already exists in this property`,
        );
      }
    }

    return this.prisma.floor.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.floorNumber !== undefined && { floorNumber: dto.floorNumber }),
      },
    });
  }

  async delete(id: string) {
    const floor = await this.findById(id);

    const unitCount = await this.prisma.unit.count({
      where: { floorId: id },
    });

    if (unitCount > 0) {
      throw new BadRequestException(
        `Cannot delete floor "${floor.name}" because it has ${unitCount} unit(s). Delete or unassign them first.`,
      );
    }

    await this.prisma.floor.delete({ where: { id } });

    return { deleted: true, id };
  }

  async exportCsv(): Promise<string> {
    const floors = await this.prisma.floor.findMany({
      include: { property: { select: { code: true, name: true } } },
      orderBy: [{ property: { name: 'asc' } }, { floorNumber: 'asc' }],
    });

    const header = 'id,property_code,property_name,name,floorNumber,createdAt,updatedAt';
    const rows = floors.map((f) =>
      [
        f.id,
        this.escapeCsv(f.property.code),
        this.escapeCsv(f.property.name),
        this.escapeCsv(f.name),
        f.floorNumber,
        f.createdAt.toISOString(),
        f.updatedAt.toISOString(),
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
