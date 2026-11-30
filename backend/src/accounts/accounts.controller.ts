import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../auth/auth.decorator';
import { RequirePermission } from '../auth/permissions';
import type { AuthUser } from '../auth/roles.guard';
import { AccountsService } from './accounts.service';
import {
  AccountDto,
  AccountQueryDto,
  CreateAccountDto,
  ResetPasswordDto,
  SetAccountStatusDto,
  UpdateAccountDto,
} from './dto/account.dto';

interface AuthedRequest {
  user: AuthUser;
}

/**
 * Management logins. Admins create and manage every account; supervisors with the
 * right permissions see other supervisors and may reset their passwords. Per-account
 * checks live in account-policy.
 */
@ApiTags('accounts')
@Controller('api/accounts')
@ApiBearerAuth('bearer')
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Get()
  @Auth('admin', 'supervisor')
  @RequirePermission('accounts.view')
  @ApiOperation({ summary: 'List the accounts the signed-in user may see' })
  list(@Request() req: AuthedRequest, @Query() query: AccountQueryDto) {
    return this.accounts.list(req.user, query);
  }

  @Post()
  @Auth('admin')
  @ApiOperation({ summary: 'Create an admin or supervisor account' })
  create(
    @Request() req: AuthedRequest,
    @Body() dto: CreateAccountDto,
  ): Promise<AccountDto> {
    return this.accounts.create(req.user, dto);
  }

  @Get(':id')
  @Auth('admin', 'supervisor')
  @RequirePermission('accounts.view')
  @ApiOperation({ summary: 'One account' })
  get(
    @Request() req: AuthedRequest,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<AccountDto> {
    return this.accounts.get(req.user, id);
  }

  @Patch(':id')
  @Auth('admin')
  @ApiOperation({ summary: "Change another account's name, sign-in details or role" })
  update(
    @Request() req: AuthedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAccountDto,
  ): Promise<AccountDto> {
    return this.accounts.update(req.user, id, dto);
  }

  @Get(':id/audit')
  @Auth('admin', 'supervisor')
  @RequirePermission('accounts.view')
  @ApiOperation({ summary: 'Recent account actions (resets, status changes)' })
  audit(@Request() req: AuthedRequest, @Param('id', ParseIntPipe) id: number) {
    return this.accounts.recentAudit(req.user, id);
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.OK)
  @Auth('admin', 'supervisor')
  @RequirePermission('accounts.reset_password')
  @ApiOperation({
    summary: 'Set a new temporary password',
    description:
      'The holder must choose a new password at next sign-in; their sessions end.',
  })
  resetPassword(
    @Request() req: AuthedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResetPasswordDto,
  ): Promise<AccountDto> {
    return this.accounts.resetPassword(req.user, id, dto.password);
  }

  @Patch(':id/status')
  @Auth('admin')
  @ApiOperation({ summary: 'Activate or deactivate an account' })
  setStatus(
    @Request() req: AuthedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetAccountStatusDto,
  ): Promise<AccountDto> {
    return this.accounts.setStatus(req.user, id, dto.isActive);
  }
}
