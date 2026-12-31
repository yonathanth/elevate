import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Staff } from '../entities/staff.entity';
import { StaffAttendance } from '../entities/staff-attendance.entity';
import { StaffPaySetup } from '../entities/staff-pay-setup.entity';
import { SiteSettingsModule } from '../site-settings/site-settings.module';
import { StaffService } from './staff.service';
import { StaffController } from './staff.controller';
import { StaffAttendanceController } from './staff-attendance.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Staff, StaffAttendance, StaffPaySetup]),
    SiteSettingsModule,
  ],
  controllers: [StaffController, StaffAttendanceController],
  providers: [StaffService],
  exports: [StaffService],
})
export class StaffModule {}
