import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FloorsService } from './floors.service';
import { CreateFloorDto } from './dto/create-floor.dto';
import { UpdateFloorDto } from './dto/update-floor.dto';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/auth/types';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class FloorsController {
  constructor(private readonly floorsService: FloorsService) {}

  @Get('malls/:mallId/floors')
  async findByMall(@Param('mallId') mallId: string) {
    const floors = await this.floorsService.findByMall(mallId);
    return { data: floors };
  }

  @Post('floors')
  @Roles('Admin')
  async create(@Body() dto: CreateFloorDto) {
    const floor = await this.floorsService.create(dto);
    return { data: floor };
  }

  @Patch('floors/:id')
  @Roles('Admin')
  async update(@Param('id') id: string, @Body() dto: UpdateFloorDto) {
    const floor = await this.floorsService.update(id, dto);
    return { data: floor };
  }

  @Delete('floors/:id')
  @Roles('Admin')
  @HttpCode(HttpStatus.OK)
  async delete(@Param('id') id: string) {
    const result = await this.floorsService.delete(id);
    return { data: result };
  }
}
