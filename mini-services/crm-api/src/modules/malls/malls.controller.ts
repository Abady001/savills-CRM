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
import { MallsService } from './malls.service';
import { CreateMallDto } from './dto/create-mall.dto';
import { UpdateMallDto } from './dto/update-mall.dto';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/auth/types';

@Controller('malls')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MallsController {
  constructor(private readonly mallsService: MallsService) {}

  @Get()
  async findAll() {
    const malls = await this.mallsService.findAll();
    return { data: malls };
  }

  @Post()
  @Roles('Admin')
  async create(@Body() dto: CreateMallDto) {
    const mall = await this.mallsService.create(dto);
    return { data: mall };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const mall = await this.mallsService.findById(id);
    return { data: mall };
  }

  @Patch(':id')
  @Roles('Admin')
  async update(@Param('id') id: string, @Body() dto: UpdateMallDto) {
    const mall = await this.mallsService.update(id, dto);
    return { data: mall };
  }

  @Delete(':id')
  @Roles('Admin')
  @HttpCode(HttpStatus.OK)
  async delete(@Param('id') id: string) {
    const result = await this.mallsService.delete(id);
    return { data: result };
  }
}
