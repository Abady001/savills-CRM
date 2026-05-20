import { IsOptional, IsObject } from 'class-validator';

export class UpdateUnitMappingDto {
  @IsOptional()
  @IsObject()
  shapeCoordinates?: any;

  @IsOptional()
  @IsObject()
  labelPosition?: any;
}
