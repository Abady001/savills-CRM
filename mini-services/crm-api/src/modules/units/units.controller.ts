import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { UnitsService } from './units.service';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/auth/types';
import { IsOptional, IsString } from 'class-validator';

class QueryUnitsDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  mallId?: string;

  @IsOptional()
  @IsString()
  floorId?: string;

  @IsOptional()
  @IsString()
  status?: string;
}

@Controller('units')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UnitsController {
  constructor(private readonly unitsService: UnitsService) {}

  @Get()
  async findAll(@Query() query: QueryUnitsDto) {
    const units = await this.unitsService.findAll(
      query.search,
      query.mallId,
      query.floorId,
      query.status,
    );
    return { data: units };
  }

  @Post()
  @Roles('Admin')
  async create(@Body() dto: CreateUnitDto) {
    const unit = await this.unitsService.create(dto);
    return { data: unit };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const unit = await this.unitsService.findById(id);
    return { data: unit };
  }

  @Patch(':id')
  @Roles('Admin')
  async update(@Param('id') id: string, @Body() dto: UpdateUnitDto) {
    const unit = await this.unitsService.update(id, dto);
    return { data: unit };
  }

  @Delete(':id')
  @Roles('Admin')
  @HttpCode(HttpStatus.OK)
  async delete(@Param('id') id: string) {
    const result = await this.unitsService.delete(id);
    return { data: result };
  }
}
