import { IsString, IsNotEmpty, IsOptional, IsBoolean } from 'class-validator';

export class CreateMallDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsString()
  @IsNotEmpty()
  address!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsBoolean()
  @IsOptional()
  hasFloors?: boolean;
}
