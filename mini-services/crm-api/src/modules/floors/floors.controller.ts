import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Res,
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

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class FloorsController {
  constructor(private readonly floorsService: FloorsService) {}

  @Get('properties/:propertyId/floors')
  async findByProperty(@Param('propertyId') propertyId: string) {
    const floors = await this.floorsService.findByProperty(propertyId);
    return { data: floors };
  }

  @Get('floors/export')
  async exportCsv(@Res() res: any) {
    const csv = await this.floorsService.exportCsv();
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=floors.csv');
    res.send(csv);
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
