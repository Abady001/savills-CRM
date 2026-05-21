import { IsString, IsNotEmpty, IsInt, Min } from 'class-validator';

export class CreateFloorDto {
  @IsString()
  @IsNotEmpty()
  propertyId!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsInt()
  @Min(-10)
  floorNumber!: number;
}
