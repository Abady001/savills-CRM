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
import { ContractsService } from './contracts.service';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractDto } from './dto/update-contract.dto';
import { CalculatePricingDto } from './dto/calculate-pricing.dto';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { IsOptional, IsString } from 'class-validator';

class QueryContractsDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  clientId?: string;
}

@Controller('contracts')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ContractsController {
  constructor(private readonly contractsService: ContractsService) {}

  @Get()
  async findAll(@Query() query: QueryContractsDto) {
    const contracts = await this.contractsService.findAll(
      query.status,
      query.clientId,
    );
    return { data: contracts };
  }

  @Post('calculate')
  @Roles('Admin', 'Sales', 'Sales Manager')
  @HttpCode(HttpStatus.OK)
  async calculatePricing(@Body() dto: CalculatePricingDto) {
    const result = await this.contractsService.calculatePricing(dto.unitIds);
    return { data: result };
  }

  @Post()
  @Roles('Admin', 'Sales', 'Sales Manager')
  async create(@Body() dto: CreateContractDto) {
    const contract = await this.contractsService.create(dto);
    return { data: contract };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const contract = await this.contractsService.findById(id);
    return { data: contract };
  }

  @Patch(':id')
  @Roles('Admin', 'Sales', 'Sales Manager')
  async update(@Param('id') id: string, @Body() dto: UpdateContractDto) {
    const contract = await this.contractsService.update(id, dto);
    return { data: contract };
  }

  @Post(':id/submit-for-approval')
  @Roles('Admin', 'Sales', 'Sales Manager')
  @HttpCode(HttpStatus.OK)
  async submitForApproval(@Param('id') id: string) {
    const result = await this.contractsService.submitForApproval(id);
    return { data: result };
  }

  @Post(':id/cancel')
  @Roles('Admin', 'Sales', 'Sales Manager')
  @HttpCode(HttpStatus.OK)
  async cancel(@Param('id') id: string) {
    const result = await this.contractsService.update(id, { status: 'cancelled' });
    return { data: result };
  }

  @Get(':id/approvals')
  async getApprovals(@Param('id') id: string) {
    const result = await this.contractsService.getContractApprovals(id);
    return { data: result };
  }

  @Post(':id/activate')
  @Roles('Admin')
  @HttpCode(HttpStatus.OK)
  async activate(@Param('id') id: string) {
    const result = await this.contractsService.activate(id);
    return { data: result };
  }

  @Delete(':id')
  @Roles('Admin')
  @HttpCode(HttpStatus.OK)
  async delete(@Param('id') id: string) {
    const result = await this.contractsService.delete(id);
    return { data: result };
  }
}
