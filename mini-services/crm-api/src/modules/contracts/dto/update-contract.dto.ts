import { IsOptional, IsString, IsIn } from 'class-validator';

export class UpdateContractDto {
  @IsOptional()
  @IsString()
  @IsIn(['draft', 'cancelled'])
  status?: string;
}
