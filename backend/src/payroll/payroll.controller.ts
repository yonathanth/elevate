import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Auth } from '../auth/auth.decorator';
import { RequirePermission } from '../auth/permissions';
import type { AuthUser } from '../auth/roles.guard';
import { SCOPES } from './pay-periods';
import { PayrollService } from './payroll.service';

class PaySetupDto {
  @IsIn(['none', 'monthly', 'daily'])
  baseType: string;

  @IsNumber()
  @Min(0)
  baseAmount: number;

  @IsIn(['monthly', 'days'])
  cycle: string;

  @IsInt()
  @Min(7)
  @Max(62)
  cycleDays: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  cycleStart: string;

  @IsBoolean()
  deductAbsence: boolean;

  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  workDays: number[];

  @IsBoolean()
  active: boolean;
}

class RevenueShareDto {
  @IsOptional()
  @IsInt()
  id?: number | null;

  @IsIn(SCOPES)
  scope: string;

  @IsOptional()
  @IsIn(['plan', 'addon', 'drop_in'])
  targetKind?: string | null;

  @IsOptional()
  @IsInt()
  targetLocalId?: number | null;

  @IsIn(['percent', 'fixed'])
  rateType: string;

  @IsNumber()
  @Min(0)
  rate: number;
}

export class SaveStaffPayDto {
  @ValidateNested()
  @Type(() => PaySetupDto)
  setup: PaySetupDto;

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => RevenueShareDto)
  shares: RevenueShareDto[];
}

export class PayPayoutDto {
  /** What was actually paid; the form starts at the calculated amount */
  @IsNumber()
  @Min(0)
  paidAmount: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  paidDate: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  paymentMethod?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;
}

/**
 * Payroll is set up, calculated and paid here, by admins only: they decide what staff
 * are paid. Nothing here is sent to the gym app.
 */
@ApiTags('payroll')
@Controller('api/payroll')
@Auth('admin')
@RequirePermission('payroll.manage')
@ApiBearerAuth('bearer')
export class PayrollController {
  constructor(private readonly payroll: PayrollService) {}

  @Get('staff')
  @ApiOperation({
    summary: 'Staff with their pay setup, revenue shares and what is due',
  })
  staff() {
    return this.payroll.staffList();
  }

  @Put('staff/:staffLocalId')
  @ApiOperation({
    summary: "Save a staff member's pay setup and revenue shares together",
  })
  save(
    @Request() req: { user: AuthUser },
    @Param('staffLocalId', ParseIntPipe) staffLocalId: number,
    @Body() body: SaveStaffPayDto,
  ) {
    return this.payroll.save(req.user, staffLocalId, body);
  }

  @Get('payouts')
  @ApiOperation({ summary: 'Pay periods: running, due and paid' })
  list() {
    return this.payroll.list();
  }

  @Post('payouts/:id/pay')
  @ApiOperation({
    summary: 'Mark a finished pay period paid with what was actually paid',
  })
  pay(
    @Request() req: { user: AuthUser },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: PayPayoutDto,
  ) {
    return this.payroll.pay(req.user, id, body);
  }

  @Post('payouts/:id/unpay')
  @ApiOperation({ summary: 'Undo a payment recorded by mistake' })
  unpay(
    @Request() req: { user: AuthUser },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.payroll.unpay(req.user, id);
  }
}
