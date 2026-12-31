import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, And, MoreThanOrEqual, LessThan } from 'typeorm';
import { Attendance } from '../entities/attendance.entity';
import { AttendanceQueryDto } from './dto/attendance-query.dto';
import { AttendanceStatsDto, TodayAttendanceDto } from './dto/attendance-response.dto';
import { PaginatedResponseDto, createPaginatedResponse } from '../common/dto/pagination.dto';
import { recordTimeSql } from '../common/brought-by';
import { addDays, gymDay, gymDayRange, gymDayStart, gymMonthStart, gymTimeZone } from '../common/gym-time';

/** A day's visit; `again` is when they checked in further times that day. */
export type Visit = Attendance & { again: Date[] };

@Injectable()
export class AttendanceService {
  constructor(
    @InjectRepository(Attendance)
    private attendanceRepository: Repository<Attendance>,
  ) {}

  async findAll(query: AttendanceQueryDto): Promise<PaginatedResponseDto<Visit>> {
    const { page = 1, limit = 20, sortBy = 'date', sortOrder = 'DESC', memberId, date, startDate, endDate } = query;

    const queryBuilder = this.attendanceRepository.createQueryBuilder('attendance')
      .leftJoinAndSelect('attendance.member', 'member')
      .leftJoin('member.service', 'service')
      .addSelect(['service.id', 'service.name']);

    // Member filter
    if (memberId) {
      queryBuilder.andWhere('attendance.memberId = :memberId', { memberId });
    }

    // Dates are the gym's calendar days (common/gym-time), one day or a range.
    const ymd = (v: string | Date) => (typeof v === 'string' ? v : v.toISOString()).slice(0, 10);
    const { start, end } = date
      ? gymDayRange(ymd(date), ymd(date))
      : gymDayRange(startDate ? ymd(startDate) : undefined, endDate ? ymd(endDate) : undefined);
    if (start) queryBuilder.andWhere('attendance.date >= :rangeStart', { rangeStart: start });
    if (end) queryBuilder.andWhere('attendance.date < :rangeEnd', { rangeEnd: end });

    // Sorting
    const validSortFields = ['date', 'createdAt'];
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'date';
    queryBuilder.orderBy(`attendance.${sortField}`, sortOrder);

    // Get total count
    const total = await queryBuilder.getCount();

    // Pagination
    const skip = (page - 1) * limit;
    queryBuilder.skip(skip).take(limit);

    const attendance = await this.withRepeats(await queryBuilder.getMany());

    return createPaginatedResponse(attendance, total, page, limit);
  }

  /** The gym app keeps one attendance row a day and any further check-ins apart. */
  private async withRepeats(rows: Attendance[]): Promise<Visit[]> {
    if (rows.length === 0) return [];
    const day = (column: string) => `(${column} AT TIME ZONE $2)::date`;
    const at = recordTimeSql("r.data->>'date'");
    const found: { id: number; at: Date }[] = await this.attendanceRepository.query(
      `SELECT a.id, ${at} AS at FROM attendance a
         JOIN sync_record r ON r.entity = 'repeat_check_in' AND r."deletedAt" IS NULL AND r."memberLocalId" = a."memberLocalId"
        WHERE a.id = ANY($1) AND ${day(at)} = ${day('a.date')} ORDER BY 2`,
      [rows.map((r) => r.id), gymTimeZone()],
    );
    return rows.map((r) => Object.assign(r, { again: found.filter((f) => f.id === r.id).map((f) => f.at) }));
  }

  async findOne(id: number): Promise<Attendance | null> {
    return this.attendanceRepository.findOne({
      where: { id },
      relations: ['member'],
    });
  }

  async findByMember(memberId: number, query: AttendanceQueryDto): Promise<PaginatedResponseDto<Visit>> {
    return this.findAll({ ...query, memberId });
  }

  async getToday(): Promise<TodayAttendanceDto> {
    // Today in the gym, not in UTC.
    const day = gymDay();
    const today = gymDayStart(day);
    const tomorrow = gymDayStart(addDays(day, 1));

    const attendanceRecords = await this.attendanceRepository
      .createQueryBuilder('attendance')
      .leftJoinAndSelect('attendance.member', 'member')
      .where('attendance.date >= :today', { today })
      .andWhere('attendance.date < :tomorrow', { tomorrow })
      .orderBy('attendance.date', 'DESC')
      .getMany();

    return {
      count: attendanceRecords.length,
      checkIns: attendanceRecords.map(a => ({
        id: a.id,
        memberId: a.memberId,
        memberName: a.member?.fullName || 'Unknown',
        checkInTime: a.date.toISOString(),
      })),
    };
  }

  async getStats(): Promise<AttendanceStatsDto> {
    // Gym days, weeks and months (common/gym-time), not UTC ones.
    const day = gymDay();
    const today = gymDayStart(day);
    const tomorrow = gymDayStart(addDays(day, 1));

    // Start of week (Sunday = 0), as before.
    const dayOfWeek = new Date(`${day}T00:00:00Z`).getUTCDay();
    const startOfWeek = gymDayStart(addDays(day, -dayOfWeek));

    const startOfMonth = gymMonthStart();

    const [total, todayCount, thisWeekCount, thisMonthCount] = await Promise.all([
      this.attendanceRepository.count(),
      this.attendanceRepository.count({
        where: {
          // End-exclusive: a check-in at the next midnight belongs to tomorrow.
          date: And(MoreThanOrEqual(today), LessThan(tomorrow)),
        },
      }),
      this.attendanceRepository.count({
        where: {
          date: MoreThanOrEqual(startOfWeek),
        },
      }),
      this.attendanceRepository.count({
        where: {
          date: MoreThanOrEqual(startOfMonth),
        },
      }),
    ]);

    // Get last 7 days breakdown
    const last7Days: { date: string; count: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const label = addDays(day, -i);
      const count = await this.attendanceRepository
        .createQueryBuilder('attendance')
        .where('attendance.date >= :from AND attendance.date < :to', {
          from: gymDayStart(label),
          to: gymDayStart(addDays(label, 1)),
        })
        .getCount();

      last7Days.push({ date: label, count });
    }

    // Calculate average daily (last 30 days)
    const thirtyDaysAgo = gymDayStart(addDays(day, -30));
    const last30DaysCount = await this.attendanceRepository.count({
      where: {
        date: MoreThanOrEqual(thirtyDaysAgo),
      },
    });
    const averageDaily = Math.round((last30DaysCount / 30) * 10) / 10;

    return {
      total,
      today: todayCount,
      thisWeek: thisWeekCount,
      thisMonth: thisMonthCount,
      averageDaily,
      last7Days,
    };
  }
}










