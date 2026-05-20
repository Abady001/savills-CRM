import {
  Controller,
  Patch,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { PaymentSchedulesService } from './payment-schedules.service';
import { UpdatePaymentScheduleDto } from './dto/update-payment-schedule.dto';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('payment-schedules')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentSchedulesStandaloneController {
  constructor(private readonly paymentSchedulesService: PaymentSchedulesService) {}

  @Patch(':id')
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
