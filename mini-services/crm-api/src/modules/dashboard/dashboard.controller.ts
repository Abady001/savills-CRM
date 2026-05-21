import {
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { IsOptional, IsNumber, Min, Max, IsString } from 'class-validator';
import { Type } from 'class-transformer';

class QueryDashboardDto {
  @IsOptional()
  @IsString()
  propertyId?: string;
}

class QueryUpcomingDuesDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(365)
  days?: number;

  @IsOptional()
  @IsString()
  propertyId?: string;
}

@Controller('dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  async getSummary(@Query() query: QueryDashboardDto) {
    const result = await this.dashboardService.getSummary(query.propertyId);
    return { data: result };
  }

  @Get('occupancy')
  async getOccupancy(@Query() query: QueryDashboardDto) {
    const result = await this.dashboardService.getOccupancy(query.propertyId);
    return { data: result };
  }

  @Get('upcoming-dues')
  async getUpcomingDues(@Query() query: QueryUpcomingDuesDto) {
    const result = await this.dashboardService.getUpcomingDues(query.days, query.propertyId);
    return { data: result };
  }

  @Get('pending-approvals')
  async getPendingApprovals(@Query() query: QueryDashboardDto) {
    const result = await this.dashboardService.getPendingApprovals(query.propertyId);
    return { data: result };
  }
}
