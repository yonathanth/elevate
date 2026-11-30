import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HealthMetric } from '../entities/health-metric.entity';
import { Member } from '../entities/member.entity';
import { SyncRecord } from '../entities/sync-record.entity';
import { ProgressGoal, ProgressSchedule } from '../entities/progress.entity';
import type { AuthUser } from '../auth/roles.guard';

/** Measurements a goal can be set for. */
export const GOAL_METRICS = ['weight', 'body_fat_percent', 'muscle_mass', 'bmi'];
/** How often a member can be asked to come for a check. */
export const CHECK_INTERVALS = [7, 14, 28, 30];

const METRIC_FIELDS = [
  'weight',
  'bmi',
  'bodyFatPercent',
  'heartRate',
  'muscleMass',
  'leanBodyMass',
  'boneMass',
  'skeletalMuscleMass',
  'visceralFat',
  'subcutaneousFatPercent',
  'proteinPercent',
  'bmr',
  'bodyAge',
] as const;

export type Viewer = AuthUser;

/**
 * A member's progress for the management app: measurements (synced from the gym
 * app), goals and how often they should come for a check. Admins and supervisors
 * only; members have no website login.
 */
@Injectable()
export class ProgressService {
  constructor(
    @InjectRepository(Member) private readonly members: Repository<Member>,
    @InjectRepository(HealthMetric) private readonly metrics: Repository<HealthMetric>,
    @InjectRepository(SyncRecord) private readonly records: Repository<SyncRecord>,
    @InjectRepository(ProgressGoal) private readonly goals: Repository<ProgressGoal>,
    @InjectRepository(ProgressSchedule) private readonly schedules: Repository<ProgressSchedule>,
  ) {}

  private async member(memberId: number): Promise<Member> {
    const member = await this.members.findOne({ where: { id: memberId } });
    if (!member) throw new NotFoundException('Member not found');
    return member;
  }

  async progress(memberId: number) {
    const member = await this.member(memberId);
    const [rows, goals, schedule, standards] = await Promise.all([
      this.metrics.find({ where: { memberLocalId: member.localId }, order: { measuredAt: 'ASC' }, take: 500 }),
      this.goals.find({ where: { memberLocalId: member.localId } }),
      this.schedules.findOne({ where: { memberLocalId: member.localId } }),
      this.records.find({ where: { entity: 'health_metric_standards' } }),
    ]);
    const last = rows.at(-1)?.measuredAt ?? null;
    const nextDue =
      schedule && last ? new Date(last.getTime() + schedule.intervalDays * 86_400_000).toISOString() : null;
    return {
      member: { id: member.id, fullName: member.fullName, gender: member.gender ?? null, age: member.age ?? null },
      measurements: rows.map((m) => ({
        id: m.id,
        measuredAt: m.measuredAt.toISOString(),
        bodyType: m.bodyType,
        ...Object.fromEntries(METRIC_FIELDS.map((f) => [f, m[f] == null ? null : Number(m[f])])),
      })),
      goals: goals.map((g) => ({ metric: g.metric, target: g.target, setByName: g.setByName })),
      schedule: schedule ? { intervalDays: schedule.intervalDays, setByName: schedule.setByName, nextDue } : null,
      standards: standards.map((r) => r.data),
    };
  }

  async setGoal(viewer: Viewer, memberId: number, metric: string, target: number | null) {
    if (!GOAL_METRICS.includes(metric)) throw new BadRequestException('Goals can be set for weight, body fat, muscle mass or BMI');
    const member = await this.member(memberId);
    if (target == null) {
      await this.goals.delete({ memberLocalId: member.localId, metric });
      return { metric, target: null };
    }
    if (!Number.isFinite(target) || target <= 0 || target > 1000) throw new BadRequestException('Enter a sensible target');
    await this.goals.upsert(
      { memberLocalId: member.localId, metric, target, setById: viewer.id, setByName: viewer.name },
      ['memberLocalId', 'metric'],
    );
    return { metric, target };
  }

  async setSchedule(viewer: Viewer, memberId: number, intervalDays: number | null) {
    const member = await this.member(memberId);
    if (intervalDays == null) {
      await this.schedules.delete({ memberLocalId: member.localId });
      return { intervalDays: null };
    }
    if (!CHECK_INTERVALS.includes(intervalDays)) throw new BadRequestException('Choose every 1, 2 or 4 weeks, or monthly');
    await this.schedules.upsert(
      { memberLocalId: member.localId, intervalDays, setById: viewer.id, setByName: viewer.name },
      ['memberLocalId'],
    );
    return { intervalDays };
  }
}
