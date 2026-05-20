import { IsString, IsNotEmpty, IsOptional, IsEmail, IsIn } from 'class-validator';

export class ConvertLeadToClientDto {
  @IsString()
  @IsIn(['individual', 'company'])
  clientType!: string;

  @IsOptional()
  @IsString()
  nationalId?: string;

  @IsOptional()
  @IsString()
  commercialRegister?: string;

  @IsOptional()
  @IsString()
  address?: string;
}
