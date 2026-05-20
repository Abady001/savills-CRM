import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { PaymentSchedulesService } from './payment-schedules.service';
import { GenerateScheduleDto } from './dto/generate-schedule.dto';
import { UpdatePaymentScheduleDto } from './dto/update-payment-schedule.dto';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('contracts')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentSchedulesController {
  constructor(private readonly paymentSchedulesService: PaymentSchedulesService) {}

  @Get(':id/payment-schedule')
  async getSchedules(@Param('id') id: string) {
    const result = await this.paymentSchedulesService.getSchedules(id);
    return { data: result };
  }

  @Post(':id/payment-schedule/generate')
  @Roles('Admin', 'Sales', 'Sales Manager')
  @HttpCode(HttpStatus.OK)
  async generateSchedule(
    @Param('id') id: string,
    @Body() dto: GenerateScheduleDto,
  ) {
    const result = await this.paymentSchedulesService.generateSchedule(id, dto);
    return { data: result };
  }

  @Patch('payment-schedules/:id')
  @Roles('Admin', 'Finance')
  @HttpCode(HttpStatus.OK)
  async updatePaidAmount(
    @Param('id') id: string,
    @Body() dto: UpdatePaymentScheduleDto,
  ) {
    const result = await this.paymentSchedulesService.updatePaidAmount(id, dto);
    return { data: result };
  }
}
