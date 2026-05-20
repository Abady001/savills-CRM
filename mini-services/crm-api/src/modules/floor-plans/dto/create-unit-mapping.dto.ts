import {
  IsArray,
  IsString,
  IsObject,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UnitMappingDto {
  @IsString()
  unitId: string;

  @IsObject()
  shapeCoordinates: any; // { type: "rectangle", x, y, width, height }

  @IsOptional()
  @IsObject()
  labelPosition?: any; // { x, y }
}

export class CreateUnitMappingsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UnitMappingDto)
  mappings: UnitMappingDto[];
}
