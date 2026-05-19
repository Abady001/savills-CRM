import { IsString, IsNotEmpty, IsOptional, IsArray, IsDateString, IsIn } from 'class-validator';

export class CreateReservationDto {
  @IsOptional()
  @IsString()
  leadId?: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  holdUntil!: string;

  @IsString()
  @IsIn(['active', 'expired', 'cancelled', 'converted'])
  status!: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  unitIds!: string[];
}
