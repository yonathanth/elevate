import { BadRequestException, Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Auth } from '../auth/auth.decorator';
import { AuditEntry, AuditLogService, AuditSource, type AuditSummary } from './audit-log.service';

function toSource(value: string | undefined): AuditSource | undefined {
  if (value == null || value === '' || value === 'all') return undefined;
  if (value === 'app' || value === 'web') return value;
  throw new BadRequestException('source must be app, web or all');
}

/** A gym day, YYYY-MM-DD, or nothing. */
function toDay(value: string | undefined, name: string): string | undefined {
  if (value == null || value === '') return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
    throw new BadRequestException(`${name} must be a date, YYYY-MM-DD`);
  }
  return value;
}

function toInt(value: string | undefined): number | undefined {
  if (value == null || value === '') return undefined;
  const n = parseInt(value, 10);
  if (isNaN(n)) throw new BadRequestException(`Not a number: ${value}`);
  return n;
}

@ApiTags('audit-log')
@Controller('api/audit-log')
@Auth('admin')
@ApiBearerAuth('bearer')
export class AuditLogController {
  constructor(private readonly auditLog: AuditLogService) {}

  @Get()
  @ApiOperation({ summary: 'Who did what in the desktop app and on the website, newest first' })
  @ApiQuery({ name: 'source', required: false, enum: ['all', 'app', 'web'] })
  @ApiQuery({ name: 'area', required: false, example: 'member' })
  @ApiQuery({ name: 'action', required: false, example: 'plan_change' })
  @ApiQuery({ name: 'actor', required: false, description: 'Desktop username' })
  @ApiQuery({ name: 'search', required: false, description: 'Text in the summary or username' })
  @ApiQuery({ name: 'entityType', required: false, example: 'member' })
  @ApiQuery({ name: 'entityId', required: false, description: 'Desktop id of what it is about' })
  @ApiQuery({ name: 'from', required: false, description: 'First gym day, YYYY-MM-DD' })
  @ApiQuery({ name: 'to', required: false, description: 'Last gym day, YYYY-MM-DD' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  list(
    @Query('source') source?: string,
    @Query('area') area?: string,
    @Query('action') action?: string,
    @Query('actor') actor?: string,
    @Query('search') search?: string,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<{ data: AuditEntry[]; total: number; page: number; limit: number }> {
    return this.auditLog.list({
      from: toDay(from, 'from'),
      to: toDay(to, 'to'),
      source: toSource(source),
      area: area || undefined,
      action: action || undefined,
      actor: actor || undefined,
      search: search?.trim() || undefined,
      entityType: entityType || undefined,
      entityId: toInt(entityId),
      page: toInt(page),
      limit: toInt(limit),
    });
  }

  @Get('filters')
  @ApiOperation({ summary: 'The areas, actions and people in the audit log' })
  filters(): Promise<{ areas: string[]; actions: string[]; actors: string[] }> {
    return this.auditLog.filters();
  }

  // Before ':id', which would otherwise take "summary" for an id.
  @Get('summary')
  @ApiOperation({ summary: 'Door openings, hand-made start-date and package changes, and active accounts in a period' })
  @ApiQuery({ name: 'from', required: false, description: 'First gym day, YYYY-MM-DD' })
  @ApiQuery({ name: 'to', required: false, description: 'Last gym day, YYYY-MM-DD' })
  summary(@Query('from') from?: string, @Query('to') to?: string): Promise<AuditSummary> {
    return this.auditLog.summary(toDay(from, 'from'), toDay(to, 'to'));
  }

  @Get(':id')
  @ApiOperation({ summary: 'One audit entry, by its desktop id (or website id with source=web)' })
  @ApiQuery({ name: 'source', required: false, enum: ['app', 'web'] })
  get(@Param('id', ParseIntPipe) id: number, @Query('source') source?: string): Promise<AuditEntry> {
    return this.auditLog.get(id, toSource(source) ?? 'app');
  }
}
