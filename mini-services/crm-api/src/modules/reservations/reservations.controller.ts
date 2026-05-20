import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ReservationsService } from './reservations.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { UpdateReservationDto } from './dto/update-reservation.dto';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { IsOptional, IsString, IsDateString, IsNumber, Min, IsIn } from 'class-validator';

class QueryReservationsDto {
  @IsOptional()
  @IsString()
  status?: string;
}

class ConvertReservationToContractDto {
  @IsOptional()
  @IsString()
  clientId?: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;

  @IsNumber()
  @Min(1)
  durationMonths!: number;

  // Inline client creation fields (used when no clientId is provided)
  @IsOptional()
  @IsString()
  clientType?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  nationalId?: string;

  @IsOptional()
  @IsString()
  commercialRegister?: string;
}

@Controller('reservations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Get()
  async findAll(@Query() query: QueryReservationsDto) {
    const reservations = await this.reservationsService.findAll(query.status);
    return { data: reservations };
  }

  @Post()
  @Roles('Admin', 'Sales', 'Sales Manager')
  async create(@Body() dto: CreateReservationDto, @Request() req: any) {
    const reservation = await this.reservationsService.create(dto, req.user.id);
    return { data: reservation };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const reservation = await this.reservationsService.findById(id);
    return { data: reservation };
  }

  @Patch(':id')
  @Roles('Admin', 'Sales', 'Sales Manager')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateReservationDto,
    @Request() req: any,
  ) {
    const reservation = await this.reservationsService.update(id, dto, req.user.id);
    return { data: reservation };
  }

  @Post(':id/cancel')
  @Roles('Admin', 'Sales', 'Sales Manager')
  async cancel(@Param('id') id: string, @Request() req: any) {
    const reservation = await this.reservationsService.cancel(id, req.user.id);
    return { data: reservation };
  }

  @Post(':id/convert-to-contract')
  @Roles('Admin', 'Sales', 'Sales Manager')
  async convertToContract(
    @Param('id') id: string,
    @Body() dto: ConvertReservationToContractDto,
  ) {
    const contract = await this.reservationsService.convertToContract(id, {
      clientId: dto.clientId,
      startDate: dto.startDate,
      endDate: dto.endDate,
      durationMonths: dto.durationMonths,
      clientType: dto.clientType,
      address: dto.address,
      nationalId: dto.nationalId,
      commercialRegister: dto.commercialRegister,
    });
    return { data: contract };
  }
}
