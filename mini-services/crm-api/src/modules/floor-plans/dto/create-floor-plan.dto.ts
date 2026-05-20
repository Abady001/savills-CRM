import { IsString, IsOptional, IsBoolean } from 'class-validator';

export class CreateFloorPlanDto {
  @IsString()
  mallId: string;

  @IsOptional()
  @IsString()
  floorId?: string;

  @IsString()
  fileUrl: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
