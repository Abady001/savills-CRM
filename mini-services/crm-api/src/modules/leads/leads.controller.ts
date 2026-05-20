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
  Request,
} from '@nestjs/common';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { ConvertLeadToClientDto } from './dto/convert-lead-to-client.dto';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { IsOptional, IsString, IsNotEmpty } from 'class-validator';

class QueryLeadsDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  assignedTo?: string;
}

class AddInterestDto {
  @IsString()
  @IsNotEmpty()
  unitId!: string;

  @IsOptional()
  @IsString()
  interestNote?: string;
}

@Controller('leads')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get()
  async findAll(@Query() query: QueryLeadsDto) {
    const leads = await this.leadsService.findAll(
      query.search,
      query.status,
      query.assignedTo,
    );
    return { data: leads };
  }

  @Post()
  @Roles('Admin', 'Sales', 'Sales Manager')
  async create(@Body() dto: CreateLeadDto, @Request() req: any) {
    const lead = await this.leadsService.create(dto, req.user.id);
    return { data: lead };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const lead = await this.leadsService.findById(id);
    return { data: lead };
  }

  @Patch(':id')
  @Roles('Admin', 'Sales', 'Sales Manager')
  async update(@Param('id') id: string, @Body() dto: UpdateLeadDto) {
    const lead = await this.leadsService.update(id, dto);
    return { data: lead };
  }

  @Delete(':id')
  @Roles('Admin')
  @HttpCode(HttpStatus.OK)
  async delete(@Param('id') id: string) {
    const result = await this.leadsService.delete(id);
    return { data: result };
  }

  @Post(':id/interests')
  @Roles('Admin', 'Sales', 'Sales Manager')
  async addInterest(
    @Param('id') id: string,
    @Body() dto: AddInterestDto,
    @Request() req: any,
  ) {
    const interest = await this.leadsService.addInterest(id, dto, req.user.id);
    return { data: interest };
  }

  @Delete(':id/interests/:interestId')
  @Roles('Admin', 'Sales', 'Sales Manager')
  @HttpCode(HttpStatus.OK)
  async removeInterest(
    @Param('id') id: string,
    @Param('interestId') interestId: string,
    @Request() req: any,
  ) {
    const result = await this.leadsService.removeInterest(id, interestId, req.user.id);
    return { data: result };
  }

  @Post(':id/convert-to-client')
  @Roles('Admin', 'Sales', 'Sales Manager')
  async convertToClient(
    @Param('id') id: string,
    @Body() dto: ConvertLeadToClientDto,
  ) {
    const client = await this.leadsService.convertToClient(id, dto);
    return { data: client };
  }
}
