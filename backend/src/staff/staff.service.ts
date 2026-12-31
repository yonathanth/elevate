import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { Staff } from '../entities/staff.entity';
import { StaffAttendance } from '../entities/staff-attendance.entity';
import { StaffQueryDto } from './dto/staff-query.dto';
import { PaginatedResponseDto, createPaginatedResponse } from '../common/dto/pagination.dto';
import { memberBroughtBySql, recordTimeSql } from '../common/brought-by';
import { addDays, gymDay, gymDayRange, gymTimeZone } from '../common/gym-time';
import { SiteSettingsService } from '../site-settings/site-settings.service';
import { StaffPaySetup } from '../entities/staff-pay-setup.entity';
import {
  attendance,
  Attendance,
  DEFAULT_WORK_DAYS,
  isSalesRole,
  Level,
  salesLevel,
} from './staff-metrics';

export interface StaffOverviewRow {
  id: number;
  localId: number;
  fullName: string;
  phoneNumber: string | null;
  role: string | null;
  status: string | null;
  /** Still working here */
  active: boolean;
  attendance: Attendance;
  /** Usual first check-in in these days, minutes after midnight in the gym */
  usualIn: number | null;
  /** First and last scan today, and how many there were */
  today: { first: string; last: string; scans: number } | null;
  isSales: boolean;
  /** People they brought in these days; members count from the day they joined */
  brought: { members: number; prospects: number; membersEver: number; level: Level | null };
}

export interface StaffOverview {
  from: string;
  to: string;
  days: number;
  /** New members expected of a sales person in 30 days */
  salesTarget: number;
  staff: StaffOverviewRow[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 366;

/** Checks a from/to pair and returns it with its length in days, both ends counted. */
function dayRange(from: string, to: string): { from: string; to: string; days: number } {
  if (!DATE.test(from) || !DATE.test(to) || isNaN(Date.parse(from)) || isNaN(Date.parse(to)))
    throw new BadRequestException('Enter dates as YYYY-MM-DD');
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
  if (days < 1) throw new BadRequestException('The first day is after the last');
  if (days > MAX_DAYS) throw new BadRequestException(`Choose at most ${MAX_DAYS} days`);
  return { from, to, days };
}

@Injectable()
export class StaffService {
  constructor(
    @InjectRepository(Staff)
    private staffRepository: Repository<Staff>,
    @InjectRepository(StaffAttendance)
    private staffAttendanceRepository: Repository<StaffAttendance>,
    @InjectRepository(StaffPaySetup)
    private paySetups: Repository<StaffPaySetup>,
    private siteSettings: SiteSettingsService,
  ) {}

  /** Everyone with their attendance and, for sales, who they brought, over some days. */
  async overview(fromDay?: string, toDay?: string): Promise<StaffOverview> {
    const today = gymDay();
    const last = toDay || today;
    const { from, to, days } = dayRange(fromDay || addDays(last, -29), last);
    const tz = gymTimeZone();
    const scanDay = `("scannedAt" AT TIME ZONE $1)::date`;
    const [people, setups, salesTarget, scans, todayScans, firsts, members, prospects] = await Promise.all([
      this.staffRepository.find({ order: { fullName: 'ASC' } }),
      this.paySetups.find(),
      this.siteSettings.salesTarget(),
      this.staffRepository.query(
        `SELECT "staffLocalId" AS staff, to_char(${scanDay}, 'YYYY-MM-DD') AS day,
                EXTRACT(EPOCH FROM MIN("scannedAt" AT TIME ZONE $1)::time)::float / 60 AS "firstMinute"
           FROM staff_attendance
          WHERE "deletedAt" IS NULL AND ${scanDay} BETWEEN $2::date AND $3::date
          GROUP BY 1, 2`,
        [tz, from, to],
      ) as Promise<{ staff: number; day: string; firstMinute: number }[]>,
      this.staffRepository.query(
        `SELECT "staffLocalId" AS staff, MIN("scannedAt") AS first, MAX("scannedAt") AS last, COUNT(*)::int AS scans
           FROM staff_attendance WHERE "deletedAt" IS NULL AND ${scanDay} = $2::date GROUP BY 1`,
        [tz, today],
      ) as Promise<{ staff: number; first: Date; last: Date; scans: number }[]>,
      this.staffRepository.query(
        `SELECT "staffLocalId" AS staff, to_char(MIN(${scanDay}), 'YYYY-MM-DD') AS day
           FROM staff_attendance WHERE "deletedAt" IS NULL GROUP BY 1`,
        [tz],
      ) as Promise<{ staff: number; day: string }[]>,
      this.staffRepository.query(
        `SELECT x.staff, COUNT(*)::int AS ever, COUNT(*) FILTER (WHERE x.day BETWEEN $2::date AND $3::date)::int AS joined
           FROM (SELECT ${memberBroughtBySql('m')} AS staff, (m."firstRegisteredAt" AT TIME ZONE $1)::date AS day
                   FROM member m WHERE m."deletedAt" IS NULL) x
          WHERE x.staff IS NOT NULL GROUP BY 1`,
        [tz, from, to],
      ) as Promise<{ staff: number; ever: number; joined: number }[]>,
      this.staffRepository.query(
        `SELECT (p.data->>'brought_by_staff_id')::int AS staff, COUNT(*)::int AS n
           FROM sync_record p
          WHERE p.entity = 'prospect' AND p."deletedAt" IS NULL AND p.data->>'brought_by_staff_id' IS NOT NULL
            AND (${recordTimeSql("p.data->>'registered_at'")} AT TIME ZONE $1)::date BETWEEN $2::date AND $3::date
          GROUP BY 1`,
        [tz, from, to],
      ) as Promise<{ staff: number; n: number }[]>,
    ]);

    const daysIn = new Map<number, Set<string>>();
    const minutes = new Map<number, number[]>();
    for (const s of scans) {
      daysIn.set(s.staff, (daysIn.get(s.staff) ?? new Set()).add(s.day));
      minutes.set(s.staff, [...(minutes.get(s.staff) ?? []), s.firstMinute]);
    }
    const by = <T extends { staff: number }>(rows: T[]) => new Map(rows.map((r) => [r.staff, r]));
    const setupOf = new Map(setups.map((s) => [s.staffLocalId, s]));
    const [todayOf, firstOf, membersOf, prospectsOf] = [by(todayScans), by(firsts), by(members), by(prospects)];

    return {
      from,
      to,
      days,
      salesTarget,
      staff: people.map((p) => {
        const id = p.localId;
        // Nobody is late for days before they were on the system.
        const added = gymDay(p.createdAt);
        const first = firstOf.get(id)?.day ?? added;
        const workDays = setupOf.get(id)?.workDays;
        const usual = minutes.get(id);
        const now = todayOf.get(id);
        const joined = membersOf.get(id)?.joined ?? 0;
        const active = !p.status || p.status === 'active';
        const isSales = isSalesRole(p.role);
        const came = attendance(daysIn.get(id) ?? new Set(), workDays?.length ? workDays : DEFAULT_WORK_DAYS, {
          from,
          to,
          today,
          since: first < added ? first : added,
        });
        return {
          id: p.id,
          localId: id,
          fullName: p.fullName,
          phoneNumber: p.phoneNumber,
          role: p.role,
          status: p.status,
          active,
          attendance: active ? came : { ...came, level: null },
          usualIn: usual ? Math.round(usual.reduce((a, b) => a + b, 0) / usual.length) : null,
          today: now ? { first: now.first.toISOString(), last: now.last.toISOString(), scans: now.scans } : null,
          isSales,
          brought: {
            members: joined,
            prospects: prospectsOf.get(id)?.n ?? 0,
            membersEver: membersOf.get(id)?.ever ?? 0,
            level: isSales && active ? salesLevel(joined, salesTarget, days) : null,
          },
        };
      }),
    };
  }

  /** Members who joined, and prospects who registered, in these days through one person. */
  async broughtBy(id: number, fromDay: string, toDay: string) {
    const person = await this.staffRepository.findOne({ where: { id } });
    if (!person) throw new NotFoundException(`Staff with ID ${id} not found`);
    const { from, to } = dayRange(fromDay, toDay);
    const args = [person.localId, gymTimeZone(), from, to];
    const [members, prospects] = await Promise.all([
      this.staffRepository.query(
        `SELECT m.id, m."fullName", m.status, m."firstRegisteredAt" AS "joinedAt", s.name AS "serviceName"
           FROM member m LEFT JOIN service s ON s.id = m."serviceId"
          WHERE m."deletedAt" IS NULL AND ${memberBroughtBySql('m')} = $1
            AND (m."firstRegisteredAt" AT TIME ZONE $2)::date BETWEEN $3::date AND $4::date
          ORDER BY m."firstRegisteredAt" DESC`,
        args,
      ) as Promise<{ id: number; fullName: string; status: string; joinedAt: Date; serviceName: string | null }[]>,
      this.staffRepository.query(
        `SELECT p."localId" AS id, p.data->>'full_name' AS "fullName", p.data->>'status' AS status,
                ${recordTimeSql("p.data->>'registered_at'")} AS "registeredAt"
           FROM sync_record p
          WHERE p.entity = 'prospect' AND p."deletedAt" IS NULL AND (p.data->>'brought_by_staff_id')::int = $1
            AND (${recordTimeSql("p.data->>'registered_at'")} AT TIME ZONE $2)::date BETWEEN $3::date AND $4::date
          ORDER BY 4 DESC`,
        args,
      ) as Promise<{ id: number; fullName: string; status: string; registeredAt: Date }[]>,
    ]);
    return { members, prospects };
  }

  async findAll(query: StaffQueryDto): Promise<PaginatedResponseDto<Staff>> {
    const { page = 1, limit = 20, search } = query;
    const qb = this.staffRepository.createQueryBuilder('staff');
    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      qb.andWhere(
        '(staff.fullName ILIKE :term OR staff.phoneNumber ILIKE :term OR staff.role ILIKE :term)',
        { term },
      );
    }
    qb.orderBy('staff.fullName', 'ASC');
    const total = await qb.getCount();
    const data = await qb.skip((page - 1) * limit).take(limit).getMany();
    return createPaginatedResponse(data, total, page, limit);
  }

  async findOne(id: number): Promise<Staff | null> {
    return this.staffRepository.findOne({ where: { id } });
  }

  async findAttendanceByStaff(
    staffId: number,
    fromDate: string,
    toDate: string,
  ): Promise<StaffAttendance[]> {
    const staff = await this.staffRepository.findOne({ where: { id: staffId } });
    if (!staff) return [];
    const range = dayRange(fromDate, toDate);
    const { start, end } = gymDayRange(range.from, range.to);
    return this.staffAttendanceRepository.find({
      where: {
        staffId,
        scannedAt: Between(start!, new Date(+end! - 1)),
      },
      relations: ['staff'],
      order: { scannedAt: 'ASC' },
    });
  }

  async findByDate(date: string): Promise<StaffAttendance[]> {
    const { from, to } = dayRange(date, date);
    const { start, end } = gymDayRange(from, to);
    return this.staffAttendanceRepository.find({
      where: {
        scannedAt: Between(start!, new Date(+end! - 1)),
      },
      relations: ['staff'],
      order: { scannedAt: 'ASC' },
    });
  }
}
