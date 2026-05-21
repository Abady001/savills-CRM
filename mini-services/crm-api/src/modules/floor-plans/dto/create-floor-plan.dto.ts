import { IsString, IsOptional, IsBoolean } from 'class-validator';

export class CreateFloorPlanDto {
  @IsString()
  propertyId: string;

  @IsOptional()
  @IsString()
  floorId?: string;

  @IsString()
  fileUrl: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
