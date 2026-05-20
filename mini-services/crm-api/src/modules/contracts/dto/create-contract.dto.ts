import { IsString, IsNotEmpty, IsOptional, IsEmail, IsIn, IsDateString, IsNumber, IsArray, Min } from 'class-validator';

export class CreateContractDto {
  @IsString()
  @IsNotEmpty()
  clientId!: string;

  @IsOptional()
  @IsString()
  reservationId?: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;

  @IsNumber()
  @Min(1)
  durationMonths!: number;

  @IsOptional()
  @IsString()
  @IsIn(['draft', 'cancelled', 'pending_approval', 'approved', 'active'])
  status?: string;

  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  unitIds!: string[];
}
