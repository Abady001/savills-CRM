import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateMallDto } from './dto/create-mall.dto';
import { UpdateMallDto } from './dto/update-mall.dto';

@Injectable()
export class MallsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.mall.findMany({
      include: {
        _count: {
          select: { floors: true, units: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string) {
    const mall = await this.prisma.mall.findUnique({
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

    if (!mall) {
      throw new NotFoundException(`Mall with ID "${id}" not found`);
    }

    return mall;
  }

  async create(dto: CreateMallDto) {
    const existing = await this.prisma.mall.findUnique({
      where: { code: dto.code },
    });

    if (existing) {
      throw new ConflictException(`Mall with code "${dto.code}" already exists`);
    }

    return this.prisma.mall.create({
      data: {
        name: dto.name,
        code: dto.code,
        address: dto.address,
        description: dto.description,
        hasFloors: dto.hasFloors ?? true,
      },
    });
  }

  async update(id: string, dto: UpdateMallDto) {
    await this.findById(id);

    if (dto.code) {
      const existing = await this.prisma.mall.findFirst({
        where: { code: dto.code, NOT: { id } },
      });

      if (existing) {
        throw new ConflictException(`Mall with code "${dto.code}" already exists`);
      }
    }

    return this.prisma.mall.update({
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
    const mall = await this.findById(id);

    const floorCount = await this.prisma.floor.count({
      where: { mallId: id },
    });

    const unitCount = await this.prisma.unit.count({
      where: { mallId: id },
    });

    if (floorCount > 0 || unitCount > 0) {
      throw new BadRequestException(
        `Cannot delete mall "${mall.name}" because it has ${floorCount} floor(s) and ${unitCount} unit(s). Delete them first.`,
      );
    }

    await this.prisma.mall.delete({ where: { id } });

    return { deleted: true, id };
  }
}
