import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsIn,
  Min,
  Max,
} from 'class-validator';

export class CreateUnitDto {
  @IsString()
  @IsNotEmpty()
  propertyId!: string;

  @IsString()
  @IsOptional()
  floorId?: string | null;

  @IsString()
  @IsNotEmpty()
  unitName!: string;

  @IsString()
  @IsNotEmpty()
  unitNumber!: string;

  @IsString()
  @IsNotEmpty()
  unitCode!: string;

  @IsNumber()
  @Min(0)
  internalArea!: number;

  @IsNumber()
  @Min(0)
  externalArea!: number;

  @IsNumber()
  @Min(0)
  rentPriceInternal!: number;

  @IsNumber()
  @Min(0)
  rentPriceExternal!: number;

  @IsNumber()
  @Min(0)
  servicePriceInternal!: number;

  @IsNumber()
  @Min(0)
  servicePriceExternal!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  marketingPercentage!: number;

  @IsString()
  @IsIn(['fixed_amount', 'percentage_of_rent'])
  insuranceType!: string;

  @IsNumber()
  @Min(0)
  insuranceValue!: number;

  @IsString()
  @IsIn(['Available', 'Negotiation', 'Hold', 'Contracted', 'Unrentable'])
  status!: string;
}
