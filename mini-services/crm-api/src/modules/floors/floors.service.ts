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

  async findByMall(mallId: string) {
    const mall = await this.prisma.mall.findUnique({
      where: { id: mallId },
      select: { hasFloors: true, name: true },
    });

    if (!mall) {
      throw new NotFoundException(`Mall with ID "${mallId}" not found`);
    }

    return this.prisma.floor.findMany({
      where: { mallId },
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
        mall: true,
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
    const mall = await this.prisma.mall.findUnique({
      where: { id: dto.mallId },
    });

    if (!mall) {
      throw new NotFoundException(`Mall with ID "${dto.mallId}" not found`);
    }

    if (!mall.hasFloors) {
      throw new BadRequestException(
        `Mall "${mall.name}" does not support floors (hasFloors is false)`,
      );
    }

    const existing = await this.prisma.floor.findUnique({
      where: {
        mallId_floorNumber: {
          mallId: dto.mallId,
          floorNumber: dto.floorNumber,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Floor ${dto.floorNumber} already exists in this mall`,
      );
    }

    return this.prisma.floor.create({
      data: {
        mallId: dto.mallId,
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
          mallId: floor.mallId,
          floorNumber: dto.floorNumber,
          NOT: { id },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Floor ${dto.floorNumber} already exists in this mall`,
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
}
