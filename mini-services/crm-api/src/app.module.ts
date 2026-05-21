import { Module } from '@nestjs/common';
import { AuthModule } from './common/auth/auth.module';
import { UploadModule } from './common/upload/upload.module';
import { PropertiesModule } from './modules/properties/properties.module';
import { FloorsModule } from './modules/floors/floors.module';
import { UnitsModule } from './modules/units/units.module';
import { LeadsModule } from './modules/leads/leads.module';
import { ReservationsModule } from './modules/reservations/reservations.module';
import { ClientsModule } from './modules/clients/clients.module';
import { ContractsModule } from './modules/contracts/contracts.module';
import { PaymentSchedulesModule } from './modules/payment-schedules/payment-schedules.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { FloorPlansModule } from './modules/floor-plans/floor-plans.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    UploadModule,
    PropertiesModule,
    FloorsModule,
    UnitsModule,
    LeadsModule,
    ReservationsModule,
    ClientsModule,
    ContractsModule,
    PaymentSchedulesModule,
    ApprovalsModule,
    FloorPlansModule,
    DashboardModule,
  ],
})
export class AppModule {}
