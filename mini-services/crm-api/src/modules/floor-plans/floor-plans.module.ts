import { Module } from '@nestjs/common';
import { FloorPlansController } from './floor-plans.controller';
import { FloorPlansService } from './floor-plans.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [FloorPlansController],
  providers: [FloorPlansService],
  exports: [FloorPlansService],
})
export class FloorPlansModule {}
