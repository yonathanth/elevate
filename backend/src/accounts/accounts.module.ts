import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Admin } from '../entities/admin.entity';
import { AccountAudit } from '../entities/account-audit.entity';
import { AccountPermission } from '../entities/account-permission.entity';
import { AccountsController } from './accounts.controller';
import { AccountPermissionsController } from './account-permissions.controller';
import { AccountPermissionsService } from './account-permissions.service';
import { AccountsService } from './accounts.service';
import { WebAuditModule } from '../web-audit/web-audit.module';

@Module({
  imports: [
    WebAuditModule,
    TypeOrmModule.forFeature([Admin, AccountAudit, AccountPermission]),
  ],
  controllers: [AccountsController, AccountPermissionsController],
  providers: [AccountsService, AccountPermissionsService],
})
export class AccountsModule {}
