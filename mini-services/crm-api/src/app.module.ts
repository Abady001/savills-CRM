import { Module } from '@nestjs/common';
import { AuthModule } from './common/auth/auth.module';
import { MallsModule } from './modules/malls/malls.module';
import { FloorsModule } from './modules/floors/floors.module';
import { UnitsModule } from './modules/units/units.module';
import { LeadsModule } from './modules/leads/leads.module';
import { ReservationsModule } from './modules/reservations/reservations.module';
import { ClientsModule } from './modules/clients/clients.module';
import { ContractsModule } from './modules/contracts/contracts.module';
import { PaymentSchedulesModule } from './modules/payment-schedules/payment-schedules.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    MallsModule,
    FloorsModule,
    UnitsModule,
    LeadsModule,
    ReservationsModule,
    ClientsModule,
    ContractsModule,
    PaymentSchedulesModule,
    ApprovalsModule,
  ],
})
export class AppModule {}
