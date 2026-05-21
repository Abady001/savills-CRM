import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Res,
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
import { IsOptional, IsString } from 'class-validator';

class QueryUnitsDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  propertyId?: string;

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
      query.propertyId,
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

  @Get('export')
  async exportCsv(@Res() res: any) {
    const csv = await this.unitsService.exportCsv();
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=units.csv');
    res.send(csv);
  }

  @Get('import/template')
  async importTemplate(@Res() res: any) {
    const csv = this.unitsService.importTemplate();
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=units-import-template.csv');
    res.send(csv);
  }

  @Post('import')
  @Roles('Admin')
  async importCsv(@Body() body: { csv: string }) {
    const result = await this.unitsService.importCsv(body.csv);
    return { data: result };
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
