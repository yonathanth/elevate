import {
  Body,
  Controller,
  Get,
  Put,
  Param,
  Query,
  ParseIntPipe,
  NotFoundException,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';
import { StaffOverview, StaffService } from './staff.service';
import { SiteSettingsService } from '../site-settings/site-settings.service';
import { AuditActor } from '../web-audit/web-audit.service';
import { Roles } from '../auth/roles';
import { gymDay } from '../common/gym-time';
import { StaffQueryDto } from './dto/staff-query.dto';
import { Auth } from '../auth/auth.decorator';
import type { AuthUser } from '../auth/roles.guard';
import { can, RequirePermission } from '../auth/permissions';
import { redactStaff } from '../auth/redact';
import { PaginatedResponseDto } from '../common/dto/pagination.dto';
import { Staff } from '../entities/staff.entity';
import { StaffAttendance } from '../entities/staff-attendance.entity';

class SalesTargetDto {
  @IsInt()
  @Min(1)
  @Max(1000)
  target: number;
}

@ApiTags('staff')
@Controller('api/staff')
@Auth('admin', 'supervisor')
@RequirePermission('staff.view')
@ApiBearerAuth('bearer')
export class StaffController {
  constructor(
    private readonly staffService: StaffService,
    private readonly settings: SiteSettingsService,
  ) {}

  @Get('overview')
  @ApiOperation({
    summary: 'Everyone with their attendance and the people they brought in',
    description: 'Over the days from..to (YYYY-MM-DD, both counted); the last 30 days by default',
  })
  async overview(
    @Request() req: { user: AuthUser },
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<StaffOverview> {
    const out = await this.staffService.overview(from, to);
    return { ...out, staff: out.staff.map((s) => redactStaff(req.user, s)) };
  }

  @Put('sales-target')
  @Roles('admin')
  @ApiOperation({ summary: 'New members a sales person should bring in 30 days (admins)' })
  async setSalesTarget(@Request() req: { user: AuditActor }, @Body() body: SalesTargetDto) {
    return { target: await this.settings.setSalesTarget(req.user, body.target) };
  }

  @Get(':id/brought')
  @ApiOperation({ summary: 'Members and prospects this person brought in, between two days' })
  async brought(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: AuthUser },
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    const found = await this.staffService.broughtBy(id, from, to);
    // Names only for accounts that may open those lists; null means "not for you".
    return {
      members: can(req.user, 'members.view') ? found.members : null,
      prospects: can(req.user, 'prospects.view') ? found.prospects : null,
    };
  }

  @Get()
  @ApiOperation({
    summary: 'List all staff',
    description: 'Returns a paginated list of staff with optional search',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of staff' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll(
    @Query() query: StaffQueryDto,
    @Request() req: { user: AuthUser },
  ): Promise<PaginatedResponseDto<Staff>> {
    const page = await this.staffService.findAll(query);
    return { ...page, data: page.data.map((s) => redactStaff(req.user, s)) };
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get staff by ID',
    description: 'Returns a single staff by database ID',
  })
  @ApiParam({ name: 'id', description: 'Staff ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Staff found' })
  @ApiResponse({ status: 404, description: 'Staff not found' })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: AuthUser },
  ): Promise<Staff> {
    const staff = await this.staffService.findOne(id);
    if (!staff) {
      throw new NotFoundException(`Staff with ID ${id} not found`);
    }
    return redactStaff(req.user, staff);
  }

  @Get(':id/attendance')
  @ApiOperation({
    summary: 'Get staff attendance history',
    description: 'Returns attendance records for a staff member in a date range',
  })
  @ApiParam({ name: 'id', description: 'Staff ID', example: 1 })
  @ApiQuery({ name: 'fromDate', description: 'Start date (YYYY-MM-DD)', example: '2026-01-01' })
  @ApiQuery({ name: 'toDate', description: 'End date (YYYY-MM-DD)', example: '2026-01-31' })
  @ApiResponse({ status: 200, description: 'Staff attendance list' })
  @ApiResponse({ status: 404, description: 'Staff not found' })
  async getAttendanceByStaff(
    @Param('id', ParseIntPipe) id: number,
    @Query('fromDate') fromDate: string,
    @Query('toDate') toDate: string,
  ): Promise<StaffAttendance[]> {
    const staff = await this.staffService.findOne(id);
    if (!staff) {
      throw new NotFoundException(`Staff with ID ${id} not found`);
    }
    const from = fromDate || gymDay();
    const to = toDate || gymDay();
    return this.staffService.findAttendanceByStaff(id, from, to);
  }
}
