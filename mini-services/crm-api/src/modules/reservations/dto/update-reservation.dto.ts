import { IsString, IsOptional, IsArray, IsDateString, IsIn } from 'class-validator';

export class UpdateReservationDto {
  @IsOptional()
  @IsString()
  leadId?: string | null;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  holdUntil?: string;

  @IsOptional()
  @IsString()
  @IsIn(['active', 'expired', 'cancelled', 'converted'])
  status?: string;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  unitIds?: string[];
}
