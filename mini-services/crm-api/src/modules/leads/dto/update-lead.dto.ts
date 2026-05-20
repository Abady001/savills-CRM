import { IsString, IsOptional, IsNotEmpty, IsEmail, IsIn } from 'class-validator';

export class UpdateLeadDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @IsString()
  source?: string | null;

  @IsOptional()
  @IsString()
  requestedActivity?: string | null;

  @IsString()
  @IsOptional()
  @IsIn(['new', 'follow_up', 'quotation', 'preliminary_reservation', 'contracted', 'rejected'])
  status?: string;

  @IsOptional()
  @IsString()
  assignedTo?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;
}
