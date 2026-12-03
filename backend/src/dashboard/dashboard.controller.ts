import { BadRequestException, Controller, Get, Query, Request } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { AnalyticsService, type AnalyticsDashboard, type AnalyticsPeoplePage } from './analytics.service';
import {
  DashboardOverviewDto,
  RevenueBreakdownDto,
  AttendanceTrendsDto,
  MemberGrowthDto,
} from './dto/dashboard-stats.dto';
import { Auth } from '../auth/auth.decorator';
import type { AuthUser } from '../auth/roles.guard';
import { can, RequirePermission } from '../auth/permissions';

@ApiTags('dashboard')
@Controller('api/dashboard')
@Auth('admin', 'supervisor')
@ApiBearerAuth('bearer')
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly analyticsService: AnalyticsService,
  ) {}

  /**
   * The Analytics page for one gym-local date range (YYYY-MM-DD, inclusive), compared with
   * the same-length period before it. Business figures, so dashboard.business; phone
   * numbers only with members.contact.view.
   */
  @Get('analytics')
  @RequirePermission('dashboard.business')
  @ApiOperation({ summary: 'Analytics for a date range, as the desktop Analytics page shows it' })
  async getAnalytics(
    @Request() req: { user: AuthUser },
    @Query('from') from: string,
    @Query('to') to: string,
  ): Promise<AnalyticsDashboard> {
    return this.analyticsService.dashboard(from, to, can(req.user, 'members.contact.view'));
  }

  /** Who joined or renewed in the range, optionally for one package (0 = none). */
  @Get('analytics/people')
  @RequirePermission('dashboard.business')
  @ApiOperation({ summary: 'Members who joined or renewed in a date range' })
  async getAnalyticsPeople(
    @Request() req: { user: AuthUser },
    @Query('kind') kind: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @Query('q') q?: string,
    @Query('plan') plan?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ): Promise<AnalyticsPeoplePage> {
    if (kind !== 'new' && kind !== 'renewed') throw new BadRequestException("kind must be 'new' or 'renewed'");
    const int = (v: string | undefined, name: string): number | undefined => {
      if (v == null || v === '') return undefined;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0) throw new BadRequestException(`${name} must be a whole number`);
      return n;
    };
    return this.analyticsService.people(kind, from, to, {
      q,
      plan: int(plan, 'plan') ?? null,
      page: int(page, 'page'),
      pageSize: int(pageSize, 'pageSize'),
      showContact: can(req.user, 'members.contact.view'),
    });
  }

  @Get('stats')
  @RequirePermission('dashboard.operational', 'dashboard.business')
  @ApiOperation({
    summary: 'Get dashboard overview',
    description: 'Returns key metrics for the dashboard including members, revenue, and attendance',
  })
  @ApiResponse({
    status: 200,
    description: 'Dashboard overview statistics',
    type: DashboardOverviewDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  async getOverview(@Request() req: { user: AuthUser }): Promise<DashboardOverviewDto> {
    const overview = await this.dashboardService.getOverview();
    // Business figures (member totals, active members, growth, revenue) need
    // dashboard.business; without it the overview keeps only the day-to-day numbers.
    if (!can(req.user, 'dashboard.business')) {
      return {
        ...overview,
        totalMembers: null,
        activeMembers: null,
        newMembersThisMonth: null,
        totalRevenue: null,
        revenueThisMonth: null,
      };
    }
    return overview;
  }

  @Get('revenue')
  @RequirePermission('dashboard.business')
  @ApiOperation({
    summary: 'Get revenue breakdown',
    description: 'Returns detailed revenue statistics including trends and comparisons',
  })
  @ApiResponse({
    status: 200,
    description: 'Revenue breakdown',
    type: RevenueBreakdownDto,
  })
  async getRevenue(): Promise<RevenueBreakdownDto> {
    return this.dashboardService.getRevenue();
  }

  @Get('attendance-trends')
  @RequirePermission('dashboard.operational', 'attendance.view')
  @ApiOperation({
    summary: 'Get attendance trends',
    description: 'Returns attendance statistics and trends over time',
  })
  @ApiResponse({
    status: 200,
    description: 'Attendance trends',
    type: AttendanceTrendsDto,
  })
  async getAttendanceTrends(): Promise<AttendanceTrendsDto> {
    return this.dashboardService.getAttendanceTrends();
  }

  @Get('member-growth')
  @RequirePermission('dashboard.business')
  @ApiOperation({
    summary: 'Get member growth',
    description: 'Returns member registration trends and growth statistics',
  })
  @ApiResponse({
    status: 200,
    description: 'Member growth statistics',
    type: MemberGrowthDto,
  })
  async getMemberGrowth(): Promise<MemberGrowthDto> {
    return this.dashboardService.getMemberGrowth();
  }
}















