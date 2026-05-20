import { IsString, IsIn, IsOptional, IsNumber, IsDateString, IsArray, ValidateNested, Min } from 'class-validator';
import { Type } from 'class-transformer';

class CustomInstallmentDto {
  @IsNumber()
  @Min(0)
  amount!: number;

  @IsDateString()
  dueDate!: string;
}

export class GenerateScheduleDto {
  @IsString()
  @IsIn(['monthly', 'quarterly', 'semi_annual', 'annual', 'custom'])
  planType!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  downPaymentAmount?: number;

  @IsOptional()
  @IsDateString()
  firstDueDate?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomInstallmentDto)
  customInstallments?: CustomInstallmentDto[];
}
