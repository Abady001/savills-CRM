import { IsString, IsOptional, IsInt, Min } from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { CreateFloorDto } from './create-floor.dto';

export class UpdateFloorDto extends PartialType(CreateFloorDto) {
  @IsString()
  @IsOptional()
  name?: string;

  @IsInt()
  @Min(-10)
  @IsOptional()
  floorNumber?: number;
}
