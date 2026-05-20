import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';

@Injectable()
export class UnitsService {
  constructor(private prisma: PrismaService) {}

  async findAll(search?: string, mallId?: string, floorId?: string, status?: string) {
    const where: Prisma.UnitWhereInput = {};

    if (search) {
      where.OR = [
        { unitName: { contains: search } },
        { unitNumber: { contains: search } },
        { unitCode: { contains: search } },
      ];
    }

    if (mallId) {
      where.mallId = mallId;
    }

    if (floorId) {
      where.floorId = floorId;
    }

    if (status) {
      where.status = status;
    }

    return this.prisma.unit.findMany({
      where,
      include: {
        mall: {
          select: { id: true, name: true, code: true },
        },
        floor: {
          select: { id: true, name: true, floorNumber: true },
        },
      },
      orderBy: [{ mall: { name: 'asc' } }, { unitCode: 'asc' }],
    });
  }

  async findById(id: string) {
    const unit = await this.prisma.unit.findUnique({
      where: { id },
      include: {
        mall: true,
        floor: true,
      },
    });

    if (!unit) {
      throw new NotFoundException(`Unit with ID "${id}" not found`);
    }

    return unit;
  }

  async create(dto: CreateUnitDto) {
    const mall = await this.prisma.mall.findUnique({
      where: { id: dto.mallId },
    });

    if (!mall) {
      throw new NotFoundException(`Mall with ID "${dto.mallId}" not found`);
    }

    // Check hasFloors constraint
    if (!mall.hasFloors && dto.floorId) {
      throw new BadRequestException(
        `Mall "${mall.name}" does not support floors. floorId must be null.`,
      );
    }

    // Validate floor belongs to the same mall
    if (dto.floorId) {
      const floor = await this.prisma.floor.findUnique({
        where: { id: dto.floorId },
      });

      if (!floor) {
        throw new NotFoundException(`Floor with ID "${dto.floorId}" not found`);
      }

      if (floor.mallId !== dto.mallId) {
        throw new BadRequestException(
          `Floor "${floor.name}" does not belong to mall "${mall.name}". Floor must belong to the same mall as the unit.`,
        );
      }
    }

    // Validate insurance_value range based on insurance_type
    if (dto.insuranceType === 'percentage_of_rent' && dto.insuranceValue > 100) {
      throw new BadRequestException(
        'insurance_value must be between 0 and 100 when insurance_type is percentage_of_rent',
      );
    }

    // Check unique unitCode within mall
    const existing = await this.prisma.unit.findUnique({
      where: {
        mallId_unitCode: {
          mallId: dto.mallId,
          unitCode: dto.unitCode,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Unit with code "${dto.unitCode}" already exists in mall "${mall.name}"`,
      );
    }

    return this.prisma.unit.create({
      data: {
        mallId: dto.mallId,
        floorId: dto.floorId ?? null,
        unitName: dto.unitName,
        unitNumber: dto.unitNumber,
        unitCode: dto.unitCode,
        internalArea: dto.internalArea,
        externalArea: dto.externalArea,
        rentPriceInternal: dto.rentPriceInternal,
        rentPriceExternal: dto.rentPriceExternal,
        servicePriceInternal: dto.servicePriceInternal,
        servicePriceExternal: dto.servicePriceExternal,
        marketingPercentage: dto.marketingPercentage,
        insuranceType: dto.insuranceType,
        insuranceValue: dto.insuranceValue,
        status: dto.status,
      },
      include: {
        mall: {
          select: { id: true, name: true, code: true },
        },
        floor: {
          select: { id: true, name: true, floorNumber: true },
        },
      },
    });
  }

  async update(id: string, dto: UpdateUnitDto) {
    const unit = await this.findById(id);

    // If floorId is being changed, validate constraints
    if (dto.floorId !== undefined) {
      const mall = await this.prisma.mall.findUnique({
        where: { id: unit.mallId },
      });

      if (mall && !mall.hasFloors && dto.floorId) {
        throw new BadRequestException(
          `Mall "${mall.name}" does not support floors. floorId must be null.`,
        );
      }

      if (dto.floorId) {
        const floor = await this.prisma.floor.findUnique({
          where: { id: dto.floorId },
        });

        if (!floor) {
          throw new NotFoundException(`Floor with ID "${dto.floorId}" not found`);
        }

        if (floor.mallId !== unit.mallId) {
          throw new BadRequestException(
            `Floor "${floor.name}" does not belong to the same mall as this unit.`,
          );
        }
      }
    }

    // Validate insurance_value range on update
    if (dto.insuranceType !== undefined && dto.insuranceType === 'percentage_of_rent') {
      const val = dto.insuranceValue !== undefined ? dto.insuranceValue : unit.insuranceValue;
      if (val > 100) {
        throw new BadRequestException(
          'insurance_value must be between 0 and 100 when insurance_type is percentage_of_rent',
        );
      }
    }
    if (dto.insuranceValue !== undefined && unit.insuranceType === 'percentage_of_rent' && dto.insuranceValue > 100) {
      throw new BadRequestException(
        'insurance_value must be between 0 and 100 when insurance_type is percentage_of_rent',
      );
    }

    // If unitCode is being changed, check uniqueness within mall
    if (dto.unitCode !== undefined && dto.unitCode !== unit.unitCode) {
      const existing = await this.prisma.unit.findFirst({
        where: {
          mallId: unit.mallId,
          unitCode: dto.unitCode,
          NOT: { id },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Unit with code "${dto.unitCode}" already exists in this mall`,
        );
      }
    }

    return this.prisma.unit.update({
      where: { id },
      data: {
        ...(dto.floorId !== undefined && { floorId: dto.floorId }),
        ...(dto.unitName !== undefined && { unitName: dto.unitName }),
        ...(dto.unitNumber !== undefined && { unitNumber: dto.unitNumber }),
        ...(dto.unitCode !== undefined && { unitCode: dto.unitCode }),
        ...(dto.internalArea !== undefined && { internalArea: dto.internalArea }),
        ...(dto.externalArea !== undefined && { externalArea: dto.externalArea }),
        ...(dto.rentPriceInternal !== undefined && { rentPriceInternal: dto.rentPriceInternal }),
        ...(dto.rentPriceExternal !== undefined && { rentPriceExternal: dto.rentPriceExternal }),
        ...(dto.servicePriceInternal !== undefined && { servicePriceInternal: dto.servicePriceInternal }),
        ...(dto.servicePriceExternal !== undefined && { servicePriceExternal: dto.servicePriceExternal }),
        ...(dto.marketingPercentage !== undefined && { marketingPercentage: dto.marketingPercentage }),
        ...(dto.insuranceType !== undefined && { insuranceType: dto.insuranceType }),
        ...(dto.insuranceValue !== undefined && { insuranceValue: dto.insuranceValue }),
        ...(dto.status !== undefined && { status: dto.status }),
      },
      include: {
        mall: {
          select: { id: true, name: true, code: true },
        },
        floor: {
          select: { id: true, name: true, floorNumber: true },
        },
      },
    });
  }

  async delete(id: string) {
    await this.findById(id);

    await this.prisma.unit.delete({ where: { id } });

    return { deleted: true, id };
  }
}
