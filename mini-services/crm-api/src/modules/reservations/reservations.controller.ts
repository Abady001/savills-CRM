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
import { IsOptional, IsString } from 'class-validator';

class QueryReservationsDto {
  @IsOptional()
  @IsString()
  status?: string;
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
}
