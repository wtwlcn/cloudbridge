import { Module } from '@nestjs/common';
import { DistrictsModule } from '../districts/districts.module';
import { StatsModule } from '../stats/stats.module';
import { BootstrapController } from './bootstrap.controller';

@Module({
  imports: [StatsModule, DistrictsModule],
  controllers: [BootstrapController],
})
export class BootstrapModule {}
