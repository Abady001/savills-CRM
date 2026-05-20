import {
  IsString,
  IsOptional,
  IsNumber,
  IsIn,
  Min,
  Max,
} from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { CreateUnitDto } from './create-unit.dto';

export class UpdateUnitDto extends PartialType(CreateUnitDto) {
  @IsString()
  @IsOptional()
  unitName?: string;

  @IsString()
  @IsOptional()
  unitNumber?: string;

  @IsString()
  @IsOptional()
  unitCode?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  internalArea?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  externalArea?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  rentPriceInternal?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  rentPriceExternal?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  servicePriceInternal?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  servicePriceExternal?: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  marketingPercentage?: number;

  @IsString()
  @IsIn(['fixed_amount', 'percentage_of_rent'])
  @IsOptional()
  insuranceType?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  insuranceValue?: number;

  @IsString()
  @IsIn(['Available', 'Negotiation', 'Hold', 'Contracted', 'Unrentable'])
  @IsOptional()
  status?: string;
}
