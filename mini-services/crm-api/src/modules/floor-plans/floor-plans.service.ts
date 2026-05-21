import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateFloorPlanDto } from './dto/create-floor-plan.dto';
import { UpdateFloorPlanDto } from './dto/update-floor-plan.dto';
import { CreateUnitMappingsDto } from './dto/create-unit-mapping.dto';
import { UpdateUnitMappingDto } from './dto/update-unit-mapping.dto';

@Injectable()
export class FloorPlansService {
  constructor(private prisma: PrismaService) {}

  async findAll(propertyId: string, floorId?: string) {
    const where: any = { propertyId };

    if (floorId) {
      where.floorId = floorId;
    }

    return this.prisma.floorPlan.findMany({
      where,
      include: {
        property: {
          select: { id: true, name: true, code: true },
        },
        floor: {
          select: { id: true, name: true, floorNumber: true },
        },
        mappings: {
          include: {
            unit: {
              select: {
                id: true,
                unitCode: true,
                unitName: true,
                unitNumber: true,
                status: true,
              },
            },
          },
        },
      },
      orderBy: [{ version: 'desc' }],
    });
  }

  async findOne(id: string) {
    const plan = await this.prisma.floorPlan.findUnique({
      where: { id },
      include: {
        property: {
          select: { id: true, name: true, code: true },
        },
        floor: {
          select: { id: true, name: true, floorNumber: true },
        },
        mappings: {
          include: {
            unit: {
              select: {
                id: true,
                unitCode: true,
                unitName: true,
                unitNumber: true,
                status: true,
                property: {
                  select: { id: true, name: true, code: true },
                },
                floor: {
                  select: { id: true, name: true, floorNumber: true },
                },
              },
            },
          },
        },
      },
    });

    if (!plan) {
      throw new NotFoundException(`Floor plan with ID "${id}" not found`);
    }

    return plan;
  }

  async create(dto: CreateFloorPlanDto) {
    // Validate property exists
    const property = await this.prisma.property.findUnique({
      where: { id: dto.propertyId },
    });

    if (!property) {
      throw new NotFoundException(`Property with ID "${dto.propertyId}" not found`);
    }

    // Validate floor belongs to property if floorId is provided
    if (dto.floorId) {
      const floor = await this.prisma.floor.findUnique({
        where: { id: dto.floorId },
      });

      if (!floor) {
        throw new NotFoundException(`Floor with ID "${dto.floorId}" not found`);
      }

      if (floor.propertyId !== dto.propertyId) {
        throw new BadRequestException(
          `Floor does not belong to the specified property`,
        );
      }
    }

    // Auto-calculate version
    const maxVersion = await this.prisma.floorPlan.findFirst({
      where: {
        propertyId: dto.propertyId,
        floorId: dto.floorId ?? null,
      },
      orderBy: { version: 'desc' },
      select: { version: true },
    });

    const nextVersion = (maxVersion?.version ?? 0) + 1;

    // Create the floor plan
    const plan = await this.prisma.floorPlan.create({
      data: {
        propertyId: dto.propertyId,
        floorId: dto.floorId ?? null,
        fileUrl: dto.fileUrl,
        version: nextVersion,
        isActive: dto.isActive ?? false,
      },
      include: {
        property: {
          select: { id: true, name: true, code: true },
        },
        floor: {
          select: { id: true, name: true, floorNumber: true },
        },
      },
    });

    // If isActive, deactivate all other active plans in same context
    if (dto.isActive) {
      await this.prisma.floorPlan.updateMany({
        where: {
          propertyId: plan.propertyId,
          floorId: plan.floorId ?? null,
          isActive: true,
          id: { not: plan.id },
        },
        data: { isActive: false },
      });
    }

    return plan;
  }

  async update(id: string, dto: UpdateFloorPlanDto) {
    const plan = await this.prisma.floorPlan.findUnique({
      where: { id },
    });

    if (!plan) {
      throw new NotFoundException(`Floor plan with ID "${id}" not found`);
    }

    if (dto.isActive !== undefined) {
      if (dto.isActive) {
        // Deactivate all other active plans in same context
        await this.prisma.floorPlan.updateMany({
          where: {
            propertyId: plan.propertyId,
            floorId: plan.floorId ?? null,
            isActive: true,
            id: { not: plan.id },
          },
          data: { isActive: false },
        });
      }

      return this.prisma.floorPlan.update({
        where: { id },
        data: { isActive: dto.isActive },
        include: {
          property: {
            select: { id: true, name: true, code: true },
          },
          floor: {
            select: { id: true, name: true, floorNumber: true },
          },
        },
      });
    }

    return this.findOne(id);
  }

  async remove(id: string) {
    const plan = await this.prisma.floorPlan.findUnique({
      where: { id },
    });

    if (!plan) {
      throw new NotFoundException(`Floor plan with ID "${id}" not found`);
    }

    await this.prisma.floorPlan.delete({
      where: { id },
    });

    return { deleted: true, id };
  }

  async addMappings(planId: string, dto: CreateUnitMappingsDto) {
    const plan = await this.prisma.floorPlan.findUnique({
      where: { id: planId },
    });

    if (!plan) {
      throw new NotFoundException(`Floor plan with ID "${planId}" not found`);
    }

    // Validate each mapping
    for (const mapping of dto.mappings) {
      // Check unit exists
      const unit = await this.prisma.unit.findUnique({
        where: { id: mapping.unitId },
      });

      if (!unit) {
        throw new NotFoundException(
          `Unit with ID "${mapping.unitId}" not found`,
        );
      }

      // Check unit belongs to same property
      if (unit.propertyId !== plan.propertyId) {
        throw new BadRequestException(
          `Unit "${unit.unitCode}" does not belong to the same property as the floor plan`,
        );
      }

      // Check unit belongs to same floor if plan has floorId
      if (plan.floorId && unit.floorId !== plan.floorId) {
        throw new BadRequestException(
          `Unit "${unit.unitCode}" does not belong to the same floor as the floor plan`,
        );
      }

      // Check for duplicate unit on the same plan
      const existingMapping = await this.prisma.floorPlanUnit.findUnique({
        where: {
          floorPlanId_unitId: {
            floorPlanId: planId,
            unitId: mapping.unitId,
          },
        },
      });

      if (existingMapping) {
        throw new ConflictException(
          `Unit "${unit.unitCode}" is already mapped to this floor plan`,
        );
      }
    }

    // Create all mappings
    await this.prisma.floorPlanUnit.createMany({
      data: dto.mappings.map((mapping) => ({
        floorPlanId: planId,
        unitId: mapping.unitId,
        shapeCoordinatesJson: JSON.stringify(mapping.shapeCoordinates),
        labelPositionJson: mapping.labelPosition
          ? JSON.stringify(mapping.labelPosition)
          : null,
      })),
    });

    return this.findOne(planId);
  }

  async updateMapping(
    planId: string,
    mappingId: string,
    dto: UpdateUnitMappingDto,
  ) {
    const plan = await this.prisma.floorPlan.findUnique({
      where: { id: planId },
    });

    if (!plan) {
      throw new NotFoundException(`Floor plan with ID "${planId}" not found`);
    }

    const mapping = await this.prisma.floorPlanUnit.findUnique({
      where: { id: mappingId },
    });

    if (!mapping) {
      throw new NotFoundException(
        `Unit mapping with ID "${mappingId}" not found`,
      );
    }

    if (mapping.floorPlanId !== planId) {
      throw new BadRequestException(
        `Unit mapping does not belong to the specified floor plan`,
      );
    }

    return this.prisma.floorPlanUnit.update({
      where: { id: mappingId },
      data: {
        ...(dto.shapeCoordinates !== undefined && {
          shapeCoordinatesJson: JSON.stringify(dto.shapeCoordinates),
        }),
        ...(dto.labelPosition !== undefined && {
          labelPositionJson: dto.labelPosition
            ? JSON.stringify(dto.labelPosition)
            : null,
        }),
      },
      include: {
        unit: {
          select: {
            id: true,
            unitCode: true,
            unitName: true,
            unitNumber: true,
            status: true,
          },
        },
      },
    });
  }

  async removeMapping(planId: string, mappingId: string) {
    const plan = await this.prisma.floorPlan.findUnique({
      where: { id: planId },
    });

    if (!plan) {
      throw new NotFoundException(`Floor plan with ID "${planId}" not found`);
    }

    const mapping = await this.prisma.floorPlanUnit.findUnique({
      where: { id: mappingId },
    });

    if (!mapping) {
      throw new NotFoundException(
        `Unit mapping with ID "${mappingId}" not found`,
      );
    }

    if (mapping.floorPlanId !== planId) {
      throw new BadRequestException(
        `Unit mapping does not belong to the specified floor plan`,
      );
    }

    await this.prisma.floorPlanUnit.delete({
      where: { id: mappingId },
    });

    return { deleted: true, id: mappingId };
  }
}
