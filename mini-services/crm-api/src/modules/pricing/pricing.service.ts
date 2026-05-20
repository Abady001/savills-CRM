import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface UnitPricingLine {
  unitId: string;
  unitCode: string;
  unitName: string;
  internalArea: number;
  externalArea: number;
  rentPriceInternal: number;
  rentPriceExternal: number;
  servicePriceInternal: number;
  servicePriceExternal: number;
  marketingPercentage: number;
  insuranceType: string;
  insuranceValue: number;
  internalRent: number;
  externalRent: number;
  totalRent: number;
  internalServices: number;
  externalServices: number;
  totalServices: number;
  marketingFee: number;
  insurance: number;
  unitTotal: number;
}

export interface PricingResult {
  units: UnitPricingLine[];
  totalRent: number;
  totalServices: number;
  totalMarketing: number;
  totalInsurance: number;
  grandTotal: number;
}

@Injectable()
export class PricingService {
  constructor(private prisma: PrismaService) {}

  async calculate(unitIds: string[]): Promise<PricingResult> {
    if (!unitIds || unitIds.length === 0) {
      throw new BadRequestException('At least one unit ID is required');
    }

    const units = await this.prisma.unit.findMany({
      where: { id: { in: unitIds } },
    });

    if (units.length === 0) {
      throw new BadRequestException('No valid units found');
    }

    const foundIds = new Set(units.map((u) => u.id));
    const missingIds = unitIds.filter((uid) => !foundIds.has(uid));
    if (missingIds.length > 0) {
      throw new BadRequestException(`Unit(s) not found: ${missingIds.join(', ')}`);
    }

    const lines: UnitPricingLine[] = units.map((unit) => {
      const internalRent = unit.internalArea * unit.rentPriceInternal;
      const externalRent = unit.externalArea * unit.rentPriceExternal;
      const totalRent = internalRent + externalRent;
      const internalServices = unit.internalArea * unit.servicePriceInternal;
      const externalServices = unit.externalArea * unit.servicePriceExternal;
      const totalServices = internalServices + externalServices;
      const marketingFee = totalRent * (unit.marketingPercentage / 100);
      const insurance =
        unit.insuranceType === 'fixed_amount'
          ? unit.insuranceValue
          : totalRent * (unit.insuranceValue / 100);
      const unitTotal = totalRent + totalServices + marketingFee + insurance;

      return {
        unitId: unit.id,
        unitCode: unit.unitCode,
        unitName: unit.unitName,
        internalArea: unit.internalArea,
        externalArea: unit.externalArea,
        rentPriceInternal: unit.rentPriceInternal,
        rentPriceExternal: unit.rentPriceExternal,
        servicePriceInternal: unit.servicePriceInternal,
        servicePriceExternal: unit.servicePriceExternal,
        marketingPercentage: unit.marketingPercentage,
        insuranceType: unit.insuranceType,
        insuranceValue: unit.insuranceValue,
        internalRent: Math.round(internalRent * 100) / 100,
        externalRent: Math.round(externalRent * 100) / 100,
        totalRent: Math.round(totalRent * 100) / 100,
        internalServices: Math.round(internalServices * 100) / 100,
        externalServices: Math.round(externalServices * 100) / 100,
        totalServices: Math.round(totalServices * 100) / 100,
        marketingFee: Math.round(marketingFee * 100) / 100,
        insurance: Math.round(insurance * 100) / 100,
        unitTotal: Math.round(unitTotal * 100) / 100,
      };
    });

    const totalRent = lines.reduce((sum, l) => sum + l.totalRent, 0);
    const totalServices = lines.reduce((sum, l) => sum + l.totalServices, 0);
    const totalMarketing = lines.reduce((sum, l) => sum + l.marketingFee, 0);
    const totalInsurance = lines.reduce((sum, l) => sum + l.insurance, 0);
    const grandTotal = lines.reduce((sum, l) => sum + l.unitTotal, 0);

    return {
      units: lines,
      totalRent: Math.round(totalRent * 100) / 100,
      totalServices: Math.round(totalServices * 100) / 100,
      totalMarketing: Math.round(totalMarketing * 100) / 100,
      totalInsurance: Math.round(totalInsurance * 100) / 100,
      grandTotal: Math.round(grandTotal * 100) / 100,
    };
  }
}
