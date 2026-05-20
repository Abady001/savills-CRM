import { IsOptional, IsBoolean } from 'class-validator';

export class UpdateFloorPlanDto {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
