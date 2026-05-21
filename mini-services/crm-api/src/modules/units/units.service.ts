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

  async findAll(search?: string, propertyId?: string, floorId?: string, status?: string) {
    const where: Prisma.UnitWhereInput = {};

    if (search) {
      where.OR = [
        { unitName: { contains: search } },
        { unitNumber: { contains: search } },
        { unitCode: { contains: search } },
      ];
    }

    if (propertyId) {
      where.propertyId = propertyId;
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
        property: {
          select: { id: true, name: true, code: true },
        },
        floor: {
          select: { id: true, name: true, floorNumber: true },
        },
      },
      orderBy: [{ property: { name: 'asc' } }, { unitCode: 'asc' }],
    });
  }

  async findById(id: string) {
    const unit = await this.prisma.unit.findUnique({
      where: { id },
      include: {
        property: true,
        floor: true,
      },
    });

    if (!unit) {
      throw new NotFoundException(`Unit with ID "${id}" not found`);
    }

    return unit;
  }

  async create(dto: CreateUnitDto) {
    const property = await this.prisma.property.findUnique({
      where: { id: dto.propertyId },
    });

    if (!property) {
      throw new NotFoundException(`Property with ID "${dto.propertyId}" not found`);
    }

    // Check hasFloors constraint
    if (!property.hasFloors && dto.floorId) {
      throw new BadRequestException(
        `Property "${property.name}" does not support floors. floorId must be null.`,
      );
    }

    // Validate floor belongs to the same property
    if (dto.floorId) {
      const floor = await this.prisma.floor.findUnique({
        where: { id: dto.floorId },
      });

      if (!floor) {
        throw new NotFoundException(`Floor with ID "${dto.floorId}" not found`);
      }

      if (floor.propertyId !== dto.propertyId) {
        throw new BadRequestException(
          `Floor "${floor.name}" does not belong to property "${property.name}". Floor must belong to the same property as the unit.`,
        );
      }
    }

    // Validate insurance_value range based on insurance_type
    if (dto.insuranceType === 'percentage_of_rent' && dto.insuranceValue > 100) {
      throw new BadRequestException(
        'insurance_value must be between 0 and 100 when insurance_type is percentage_of_rent',
      );
    }

    // Check unique unitCode within property
    const existing = await this.prisma.unit.findUnique({
      where: {
        propertyId_unitCode: {
          propertyId: dto.propertyId,
          unitCode: dto.unitCode,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Unit with code "${dto.unitCode}" already exists in property "${property.name}"`,
      );
    }

    return this.prisma.unit.create({
      data: {
        propertyId: dto.propertyId,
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
        property: {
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
      const property = await this.prisma.property.findUnique({
        where: { id: unit.propertyId },
      });

      if (property && !property.hasFloors && dto.floorId) {
        throw new BadRequestException(
          `Property "${property.name}" does not support floors. floorId must be null.`,
        );
      }

      if (dto.floorId) {
        const floor = await this.prisma.floor.findUnique({
          where: { id: dto.floorId },
        });

        if (!floor) {
          throw new NotFoundException(`Floor with ID "${dto.floorId}" not found`);
        }

        if (floor.propertyId !== unit.propertyId) {
          throw new BadRequestException(
            `Floor "${floor.name}" does not belong to the same property as this unit.`,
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

    // If unitCode is being changed, check uniqueness within property
    if (dto.unitCode !== undefined && dto.unitCode !== unit.unitCode) {
      const existing = await this.prisma.unit.findFirst({
        where: {
          propertyId: unit.propertyId,
          unitCode: dto.unitCode,
          NOT: { id },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Unit with code "${dto.unitCode}" already exists in this property`,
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
        property: {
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

  async exportCsv(): Promise<string> {
    const units = await this.prisma.unit.findMany({
      include: { property: { select: { code: true } }, floor: { select: { floorNumber: true } } },
      orderBy: [{ property: { code: 'asc' } }, { unitCode: 'asc' }],
    });

    const header = 'property_code,floor_number,unit_name,unit_number,unit_code,internal_area,external_area,rent_price_internal,rent_price_external,service_price_internal,service_price_external,marketing_percentage,insurance_type,insurance_value,status';
    const rows = units.map((u) =>
      [
        this.escapeCsv(u.property.code),
        u.floor ? u.floor.floorNumber : '',
        this.escapeCsv(u.unitName),
        this.escapeCsv(u.unitNumber),
        this.escapeCsv(u.unitCode),
        u.internalArea,
        u.externalArea,
        u.rentPriceInternal,
        u.rentPriceExternal,
        u.servicePriceInternal,
        u.servicePriceExternal,
        u.marketingPercentage,
        this.escapeCsv(u.insuranceType),
        u.insuranceValue,
        this.escapeCsv(u.status),
      ].join(','),
    );

    return [header, ...rows].join('\n');
  }

  importTemplate(): string {
    return 'property_code,floor_number,unit_name,unit_number,unit_code,internal_area,external_area,rent_price_internal,rent_price_external,service_price_internal,service_price_external,marketing_percentage,insurance_type,insurance_value,status\nCPM,1,Sample Unit,SU-001,CPM-SU-001,100.0,10.0,50000,60000,5000,6000,5,fixed_amount,5000,Available';
  }

  async importCsv(csv: string): Promise<{
    totalRows: number;
    importedRows: number;
    failedRows: number;
    errors: { row: number; errors: string[] }[];
  }> {
    const lines = csv.trim().split('\n');
    if (lines.length < 2) {
      return { totalRows: 0, importedRows: 0, failedRows: 0, errors: [] };
    }

    const headerLine = lines[0];
    const headers = this.parseCsvLine(headerLine);

    const requiredColumns = [
      'property_code', 'floor_number', 'unit_name', 'unit_number', 'unit_code',
      'internal_area', 'external_area', 'rent_price_internal', 'rent_price_external',
      'service_price_internal', 'service_price_external', 'marketing_percentage',
      'insurance_type', 'insurance_value', 'status',
    ];

    const missingColumns = requiredColumns.filter((c) => !headers.includes(c));
    if (missingColumns.length > 0) {
      throw new BadRequestException(`Missing required columns: ${missingColumns.join(', ')}`);
    }

    const colIndex: Record<string, number> = {};
    headers.forEach((h, i) => { colIndex[h.trim()] = i; });

    const properties = await this.prisma.property.findMany({
      include: { floors: true },
    });
    const propertyByCode = new Map(properties.map((m) => [m.code, m]));

    const validInsuranceTypes = ['fixed_amount', 'percentage_of_rent'];
    const validStatuses = ['Available', 'Negotiation', 'Hold', 'Contracted', 'Unrentable'];

    const errors: { row: number; errors: string[] }[] = [];
    const toImport: { data: any; floorId: string | null }[] = [];
    const importedCodesInBatch = new Set<string>();

    for (let i = 1; i < lines.length; i++) {
      const rowErrors: string[] = [];
      const values = this.parseCsvLine(lines[i]);

      const getValue = (col: string): string => {
        const idx = colIndex[col];
        return idx !== undefined && idx < values.length ? values[idx].trim() : '';
      };

      const propertyCode = getValue('property_code');
      const floorNumberStr = getValue('floor_number');
      const unitName = getValue('unit_name');
      const unitNumber = getValue('unit_number');
      const unitCode = getValue('unit_code');
      const internalAreaStr = getValue('internal_area');
      const externalAreaStr = getValue('external_area');
      const rentPriceInternalStr = getValue('rent_price_internal');
      const rentPriceExternalStr = getValue('rent_price_external');
      const servicePriceInternalStr = getValue('service_price_internal');
      const servicePriceExternalStr = getValue('service_price_external');
      const marketingPercentageStr = getValue('marketing_percentage');
      const insuranceType = getValue('insurance_type');
      const insuranceValueStr = getValue('insurance_value');
      const status = getValue('status');

      if (!propertyCode) rowErrors.push('property_code is required');
      if (!unitName) rowErrors.push('unit_name is required');
      if (!unitNumber) rowErrors.push('unit_number is required');
      if (!unitCode) rowErrors.push('unit_code is required');

      const property = propertyByCode.get(propertyCode);
      if (!property) {
        rowErrors.push(`Property with code "${propertyCode}" not found`);
      }

      let floorId: string | null = null;
      if (property && floorNumberStr !== '') {
        const floorNumber = parseInt(floorNumberStr, 10);
        if (isNaN(floorNumber)) {
          rowErrors.push(`floor_number "${floorNumberStr}" is not a valid number`);
        } else if (property.hasFloors) {
          const floor = property.floors.find((f) => f.floorNumber === floorNumber);
          if (!floor) {
            rowErrors.push(`Floor ${floorNumber} not found in property "${propertyCode}"`);
          } else {
            floorId = floor.id;
          }
        } else {
          rowErrors.push(`Property "${propertyCode}" does not support floors`);
        }
      }

      if (!property) {
        errors.push({ row: i, errors: rowErrors });
        continue;
      }

      const batchKey = `${property.id}:${unitCode}`;
      if (importedCodesInBatch.has(batchKey)) {
        rowErrors.push(`Unit code "${unitCode}" is duplicated within this import file`);
      }

      const existing = await this.prisma.unit.findUnique({
        where: { propertyId_unitCode: { propertyId: property.id, unitCode } },
      });
      if (existing) {
        rowErrors.push(`Unit code "${unitCode}" already exists in property "${propertyCode}"`);
      }

      const parseNum = (val: string, name: string): number | null => {
        if (val === '') return 0;
        const n = parseFloat(val);
        if (isNaN(n)) {
          rowErrors.push(`${name} "${val}" is not a valid number`);
          return null;
        }
        if (n < 0) {
          rowErrors.push(`${name} must be >= 0`);
          return null;
        }
        return n;
      };

      const internalArea = parseNum(internalAreaStr, 'internal_area');
      const externalArea = parseNum(externalAreaStr, 'external_area');
      const rentPriceInternal = parseNum(rentPriceInternalStr, 'rent_price_internal');
      const rentPriceExternal = parseNum(rentPriceExternalStr, 'rent_price_external');
      const servicePriceInternal = parseNum(servicePriceInternalStr, 'service_price_internal');
      const servicePriceExternal = parseNum(servicePriceExternalStr, 'service_price_external');
      const insuranceValue = parseNum(insuranceValueStr, 'insurance_value');

      let marketingPercentage: number | null = null;
      if (marketingPercentageStr !== '') {
        const mp = parseFloat(marketingPercentageStr);
        if (isNaN(mp)) {
          rowErrors.push(`marketing_percentage "${marketingPercentageStr}" is not a valid number`);
        } else if (mp < 0 || mp > 100) {
          rowErrors.push('marketing_percentage must be between 0 and 100');
        } else {
          marketingPercentage = mp;
        }
      }

      if (!validInsuranceTypes.includes(insuranceType)) {
        rowErrors.push(`insurance_type must be one of: ${validInsuranceTypes.join(', ')}`);
      }

      if (insuranceType === 'percentage_of_rent' && insuranceValue !== null && insuranceValue > 100) {
        rowErrors.push('insurance_value must be <= 100 when insurance_type is percentage_of_rent');
      }

      if (!validStatuses.includes(status)) {
        rowErrors.push(`status must be one of: ${validStatuses.join(', ')}`);
      }

      if (rowErrors.length > 0) {
        errors.push({ row: i, errors: rowErrors });
        continue;
      }

      importedCodesInBatch.add(batchKey);

      toImport.push({
        data: {
          propertyId: property.id,
          floorId,
          unitName,
          unitNumber,
          unitCode,
          internalArea: internalArea ?? 0,
          externalArea: externalArea ?? 0,
          rentPriceInternal: rentPriceInternal ?? 0,
          rentPriceExternal: rentPriceExternal ?? 0,
          servicePriceInternal: servicePriceInternal ?? 0,
          servicePriceExternal: servicePriceExternal ?? 0,
          marketingPercentage: marketingPercentage ?? 0,
          insuranceType,
          insuranceValue: insuranceValue ?? 0,
          status,
        },
        floorId,
      });
    }

    let importedRows = 0;
    for (const item of toImport) {
      await this.prisma.unit.create({ data: item.data });
      importedRows++;
    }

    const dataRows = lines.length - 1;
    return {
      totalRows: dataRows,
      importedRows,
      failedRows: errors.length,
      errors,
    };
  }

  private escapeCsv(value: string): string {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  private parseCsvLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    let i = 0;

    while (i < line.length) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < line.length && line[i + 1] === '"') {
            current += '"';
            i += 2;
          } else {
            inQuotes = false;
            i++;
          }
        } else {
          current += ch;
          i++;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
          i++;
        } else if (ch === ',') {
          result.push(current);
          current = '';
          i++;
        } else {
          current += ch;
          i++;
        }
      }
    }
    result.push(current);
    return result;
  }
}
