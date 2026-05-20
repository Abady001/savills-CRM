import { IsNumber, Min } from 'class-validator';

export class UpdatePaymentScheduleDto {
  @IsNumber()
  @Min(0)
  paidAmount!: number;
}
