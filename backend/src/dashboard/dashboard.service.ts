import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThanOrEqual, Between, LessThan, And } from 'typeorm';
import { Member } from '../entities/member.entity';
import { Service } from '../entities/service.entity';
import { Attendance } from '../entities/attendance.entity';
import { Transaction } from '../entities/transaction.entity';
import { REVERSED_PAYMENT_JOIN, revenueRow, revenueSource, signedRevenue } from '../common/finance';
import { addDays, gymDay, gymDayStart, gymMonthStart } from '../common/gym-time';
import {
  DashboardOverviewDto,
  RevenueBreakdownDto,
  AttendanceTrendsDto,
  MemberGrowthDto,
} from './dto/dashboard-stats.dto';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Member)
    private memberRepository: Repository<Member>,
    @InjectRepository(Service)
    private serviceRepository: Repository<Service>,
    @InjectRepository(Attendance)
    private attendanceRepository: Repository<Attendance>,
    @InjectRepository(Transaction)
    private transactionRepository: Repository<Transaction>,
  ) {}

  async getOverview(): Promise<DashboardOverviewDto> {
    // The gym's day and month (common/gym-time), whatever the server's zone is.
    const day = gymDay();
    const today = gymDayStart(day);
    const tomorrow = gymDayStart(addDays(day, 1));
    const startOfMonth = gymMonthStart();
    const thirtyDaysAgo = gymDayStart(addDays(day, -30));

    const [
      totalMembers,
      activeMembers,
      totalServices,
      attendanceToday,
      newMembersThisMonth,
      last30DaysAttendance,
    ] = await Promise.all([
      this.memberRepository.count(),
      this.memberRepository.count({ where: { status: 'active' } }),
      this.serviceRepository.count({ where: { status: 'active' } }),
      this.attendanceRepository.count({
        where: { date: Between(today, tomorrow) },
      }),
      this.memberRepository.count({
        where: { firstRegisteredAt: MoreThanOrEqual(startOfMonth) },
      }),
      this.attendanceRepository.count({
        where: { date: MoreThanOrEqual(thirtyDaysAgo) },
      }),
    ]);

    // Get revenue
    const totalRevenueResult = await this.transactionRepository
      .createQueryBuilder('t')
      .select(`SUM(${signedRevenue('t')})`, 'total')
      .where(revenueRow('t'))
      .getRawOne();

    const revenueThisMonthResult = await this.transactionRepository
      .createQueryBuilder('t')
      .select(`SUM(${signedRevenue('t')})`, 'total')
      .where(revenueRow('t'))
      .andWhere('t.transactionDate >= :startOfMonth', { startOfMonth })
      .getRawOne();

    return {
      totalMembers,
      activeMembers,
      totalServices,
      attendanceToday,
      totalRevenue: parseFloat(totalRevenueResult?.total || '0'),
      revenueThisMonth: parseFloat(revenueThisMonthResult?.total || '0'),
      newMembersThisMonth,
      averageDailyAttendance: Math.round((last30DaysAttendance / 30) * 10) / 10,
    };
  }

  async getRevenue(): Promise<RevenueBreakdownDto> {
    const day = gymDay();
    const today = gymDayStart(day);
    const startOfMonth = gymMonthStart();
    const startOfLastMonth = gymMonthStart(1);
    const startOfYear = gymDayStart(`${day.slice(0, 4)}-01-01`);

    // This month revenue
    const thisMonthResult = await this.transactionRepository
      .createQueryBuilder('t')
      .select(`SUM(${signedRevenue('t')})`, 'total')
      .where(revenueRow('t'))
      .andWhere('t.transactionDate >= :start', { start: startOfMonth })
      .getRawOne();

    // Last month revenue
    const lastMonthResult = await this.transactionRepository
      .createQueryBuilder('t')
      .select(`SUM(${signedRevenue('t')})`, 'total')
      .where(revenueRow('t'))
      .andWhere('t.transactionDate >= :start', { start: startOfLastMonth })
      .andWhere('t.transactionDate < :end', { end: startOfMonth })
      .getRawOne();

    // This year revenue
    const thisYearResult = await this.transactionRepository
      .createQueryBuilder('t')
      .select(`SUM(${signedRevenue('t')})`, 'total')
      .where(revenueRow('t'))
      .andWhere('t.transactionDate >= :start', { start: startOfYear })
      .getRawOne();

    const thisMonth = parseFloat(thisMonthResult?.total || '0');
    const lastMonth = parseFloat(lastMonthResult?.total || '0');
    const thisYear = parseFloat(thisYearResult?.total || '0');

    // Calculate growth
    const monthOverMonthGrowth = lastMonth > 0 
      ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100 * 100) / 100 
      : 0;

    // Last 7 days breakdown
    const last7Days: { date: string; revenue: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const label = addDays(day, -i);
      const date = gymDayStart(label);
      const nextDate = gymDayStart(addDays(label, 1));

      const result = await this.transactionRepository
        .createQueryBuilder('t')
        .select(`SUM(${signedRevenue('t')})`, 'total')
        .where(revenueRow('t'))
        .andWhere('t.transactionDate >= :date', { date })
        .andWhere('t.transactionDate < :nextDate', { nextDate })
        .getRawOne();

      last7Days.push({
        date: label,
        revenue: parseFloat(result?.total || '0'),
      });
    }

    // Monthly breakdown (last 6 months)
    const byMonth: { month: string; revenue: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const monthStart = gymMonthStart(i);
      const monthEnd = gymMonthStart(i - 1);

      const result = await this.transactionRepository
        .createQueryBuilder('t')
        .select(`SUM(${signedRevenue('t')})`, 'total')
        .where(revenueRow('t'))
        .andWhere('t.transactionDate >= :start', { start: monthStart })
        .andWhere('t.transactionDate < :end', { end: monthEnd })
        .getRawOne();

      byMonth.push({
        month: gymDay(monthStart).slice(0, 7),
        revenue: parseFloat(result?.total || '0'),
      });
    }

    // Revenue by source (this month), net of reversals: add-ons and drop-ins by what was
    // sold, memberships by their category; a reversal comes out of its original's source.
    const categoryRevenue = await this.transactionRepository
      .createQueryBuilder('t')
      .leftJoin(Transaction, 'o', REVERSED_PAYMENT_JOIN('t', 'o'))
      .leftJoin('t.service', 's')
      .select(revenueSource('t', 's', 'o'), 'category')
      .addSelect(`SUM(${signedRevenue('t')})`, 'revenue')
      .where(revenueRow('t'))
      .andWhere('t.transactionDate >= :start', { start: startOfMonth })
      .groupBy('1')
      .orderBy('revenue', 'DESC')
      .getRawMany();

    const byCategory = categoryRevenue.map((item) => ({
      category: item.category || 'Uncategorized',
      revenue: parseFloat(item.revenue || '0'),
    }));

    return {
      thisMonth,
      lastMonth,
      monthOverMonthGrowth,
      thisYear,
      byMonth,
      last7Days,
      byCategory,
    };
  }

  async getAttendanceTrends(): Promise<AttendanceTrendsDto> {
    const day = gymDay();
    const today = gymDayStart(day);
    const tomorrow = gymDayStart(addDays(day, 1));
    const startOfWeek = gymDayStart(addDays(day, -new Date(`${day}T00:00:00Z`).getUTCDay()));
    const startOfMonth = gymMonthStart();
    const thirtyDaysAgo = gymDayStart(addDays(day, -30));

    const [todayCount, thisWeek, thisMonth, last30DaysTotal] = await Promise.all([
      this.attendanceRepository.count({ where: { date: And(MoreThanOrEqual(today), LessThan(tomorrow)) } }),
      this.attendanceRepository.count({ where: { date: MoreThanOrEqual(startOfWeek) } }),
      this.attendanceRepository.count({ where: { date: MoreThanOrEqual(startOfMonth) } }),
      this.attendanceRepository.count({ where: { date: MoreThanOrEqual(thirtyDaysAgo) } }),
    ]);

    // Last 30 days breakdown
    const last30Days: { date: string; count: number }[] = [];
    for (let i = 0; i < 30; i++) {
      // The gym's day, so weekday labels match the day the desk saw.
      const label = addDays(day, -i);
      const count = await this.attendanceRepository.count({
        where: { date: And(MoreThanOrEqual(gymDayStart(label)), LessThan(gymDayStart(addDays(label, 1)))) },
      });

      last30Days.push({
        date: label,
        count,
      });
    }

    // Average by day of week
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const byDayOfWeek: { dayOfWeek: string; average: number }[] = [];
    
    for (let dow = 0; dow < 7; dow++) {
      const daysWithThisDayOfWeek = last30Days.filter((_, i) => {
        return new Date(`${addDays(day, -i)}T00:00:00Z`).getUTCDay() === dow;
      });
      
      const totalForDay = daysWithThisDayOfWeek.reduce((sum, d) => sum + d.count, 0);
      const average = daysWithThisDayOfWeek.length > 0 
        ? Math.round((totalForDay / daysWithThisDayOfWeek.length) * 10) / 10 
        : 0;

      byDayOfWeek.push({
        dayOfWeek: dayNames[dow],
        average,
      });
    }

    return {
      today: todayCount,
      thisWeek,
      thisMonth,
      averageDaily: Math.round((last30DaysTotal / 30) * 10) / 10,
      last30Days,
      byDayOfWeek,
    };
  }

  async getMemberGrowth(): Promise<MemberGrowthDto> {
    const startOfMonth = gymMonthStart();
    const startOfLastMonth = gymMonthStart(1);

    const [total, newThisMonth, newLastMonth] = await Promise.all([
      this.memberRepository.count(),
      this.memberRepository.count({
        where: { firstRegisteredAt: MoreThanOrEqual(startOfMonth) },
      }),
      this.memberRepository.count({
        where: {
          firstRegisteredAt: Between(startOfLastMonth, startOfMonth),
        },
      }),
    ]);

    const monthOverMonthGrowth = newLastMonth > 0 
      ? Math.round(((newThisMonth - newLastMonth) / newLastMonth) * 100 * 100) / 100 
      : 0;

    // Monthly breakdown (last 6 months)
    const byMonth: { month: string; newMembers: number; totalAtEndOfMonth: number }[] = [];
    let runningTotal = total;

    for (let i = 0; i < 6; i++) {
      const monthStart = gymMonthStart(i);
      const monthEnd = gymMonthStart(i - 1);

      const newMembers = await this.memberRepository.count({
        where: {
          firstRegisteredAt: Between(monthStart, monthEnd),
        },
      });

      byMonth.push({
        month: gymDay(monthStart).slice(0, 7),
        newMembers,
        totalAtEndOfMonth: runningTotal,
      });

      runningTotal -= newMembers;
    }

    return {
      total,
      newThisMonth,
      newLastMonth,
      monthOverMonthGrowth,
      byMonth,
    };
  }
}









