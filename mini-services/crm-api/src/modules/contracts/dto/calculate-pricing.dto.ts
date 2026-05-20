import { IsArray, IsString, IsNotEmpty } from 'class-validator';

export class CalculatePricingDto {
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  unitIds!: string[];
}
