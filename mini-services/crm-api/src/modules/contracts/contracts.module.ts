import { Module } from '@nestjs/common';
import { ContractsController } from './contracts.controller';
import { ContractsService } from './contracts.service';
import { PricingModule } from '../pricing/pricing.module';
import { ApprovalsModule } from '../approvals/approvals.module';

@Module({
  imports: [PricingModule, ApprovalsModule],
  controllers: [ContractsController],
  providers: [ContractsService],
  exports: [ContractsService],
})
export class ContractsModule {}
