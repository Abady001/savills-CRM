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
import { FloorPlansService } from './floor-plans.service';
import { CreateFloorPlanDto } from './dto/create-floor-plan.dto';
import { UpdateFloorPlanDto } from './dto/update-floor-plan.dto';
import { CreateUnitMappingsDto } from './dto/create-unit-mapping.dto';
import { UpdateUnitMappingDto } from './dto/update-unit-mapping.dto';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { IsString, IsOptional } from 'class-validator';

class QueryFloorPlansDto {
  @IsString()
  propertyId: string;

  @IsOptional()
  @IsString()
  floorId?: string;
}

@Controller('floor-plans')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FloorPlansController {
  constructor(private readonly floorPlansService: FloorPlansService) {}

  @Get()
  async findAll(@Query() query: QueryFloorPlansDto) {
    const result = await this.floorPlansService.findAll(
      query.propertyId,
      query.floorId,
    );
    return { data: result };
  }

  @Post()
  @Roles('Admin')
  async create(@Body() dto: CreateFloorPlanDto) {
    const result = await this.floorPlansService.create(dto);
    return { data: result };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const result = await this.floorPlansService.findOne(id);
    return { data: result };
  }

  @Patch(':id')
  @Roles('Admin')
  @HttpCode(HttpStatus.OK)
  async update(@Param('id') id: string, @Body() dto: UpdateFloorPlanDto) {
    const result = await this.floorPlansService.update(id, dto);
    return { data: result };
  }

  @Delete(':id')
  @Roles('Admin')
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id') id: string) {
    const result = await this.floorPlansService.remove(id);
    return { data: result };
  }

  @Post(':id/unit-mappings')
  @Roles('Admin')
  async addMappings(
    @Param('id') id: string,
    @Body() dto: CreateUnitMappingsDto,
  ) {
    const result = await this.floorPlansService.addMappings(id, dto);
    return { data: result };
  }

  @Patch(':id/unit-mappings/:mappingId')
  @Roles('Admin')
  @HttpCode(HttpStatus.OK)
  async updateMapping(
    @Param('id') id: string,
    @Param('mappingId') mappingId: string,
    @Body() dto: UpdateUnitMappingDto,
  ) {
    const result = await this.floorPlansService.updateMapping(
      id,
      mappingId,
      dto,
    );
    return { data: result };
  }

  @Delete(':id/unit-mappings/:mappingId')
  @Roles('Admin')
  @HttpCode(HttpStatus.OK)
  async removeMapping(
    @Param('id') id: string,
    @Param('mappingId') mappingId: string,
  ) {
    const result = await this.floorPlansService.removeMapping(id, mappingId);
    return { data: result };
  }
}
