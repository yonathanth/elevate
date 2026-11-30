import { Body, Controller, Get, Param, ParseIntPipe, Put, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsNumber, IsOptional } from 'class-validator';
import { Auth } from '../auth/auth.decorator';
import { RequirePermission } from '../auth/permissions';
import { CHECK_INTERVALS, GOAL_METRICS, ProgressService, Viewer } from './progress.service';

export class GoalDto {
  @IsIn(GOAL_METRICS)
  metric: string;

  /** In the units shown (kg for masses); null removes the goal */
  @IsOptional()
  @IsNumber()
  target?: number | null;
}

export class ScheduleDto {
  /** Days between checks; null stops the reminders */
  @IsOptional()
  @IsInt()
  @IsIn(CHECK_INTERVALS)
  intervalDays?: number | null;
}

/** A member's measurements, goals and check schedule, for the management app. */
@ApiTags('progress')
@Controller('api/progress')
@Auth('admin', 'supervisor')
@ApiBearerAuth('bearer')
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get('member/:id')
  @RequirePermission('members.view')
  @ApiOperation({ summary: "A member's measurements, goals and check schedule" })
  ofMember(@Param('id', ParseIntPipe) id: number) {
    return this.progress.progress(id);
  }

  @Put('member/:id/goal')
  @RequirePermission('members.progress.edit')
  setGoal(@Request() req: { user: Viewer }, @Param('id', ParseIntPipe) id: number, @Body() body: GoalDto) {
    return this.progress.setGoal(req.user, id, body.metric, body.target ?? null);
  }

  @Put('member/:id/schedule')
  @RequirePermission('members.progress.edit')
  @ApiOperation({ summary: 'How often the member should come for a progress check' })
  setSchedule(@Request() req: { user: Viewer }, @Param('id', ParseIntPipe) id: number, @Body() body: ScheduleDto) {
    return this.progress.setSchedule(req.user, id, body.intervalDays ?? null);
  }
}
