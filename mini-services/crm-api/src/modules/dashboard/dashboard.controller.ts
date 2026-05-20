import {
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { IsOptional, IsNumber, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

class QueryUpcomingDuesDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(365)
  days?: number;
}

@Controller('dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  async getSummary() {
    const result = await this.dashboardService.getSummary();
    return { data: result };
  }

  @Get('occupancy')
  async getOccupancy() {
    const result = await this.dashboardService.getOccupancy();
    return { data: result };
  }

  @Get('upcoming-dues')
  async getUpcomingDues(@Query() query: QueryUpcomingDuesDto) {
    const result = await this.dashboardService.getUpcomingDues(query.days);
    return { data: result };
  }

  @Get('pending-approvals')
  async getPendingApprovals() {
    const result = await this.dashboardService.getPendingApprovals();
    return { data: result };
  }
}
