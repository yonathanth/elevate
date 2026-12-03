import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { revenueRowRaw, signedRevenueRaw } from '../common/finance';

/**
 * The Analytics page: the desktop's Analytics dashboard (src-tauri/src/service/dashboard.rs)
 * over the synced data, rule for rule, so the website and the desk show the same numbers.
 *
 * Differences from the desktop, all deliberate:
 * - Days and hours are the gym's (APP_TIMEZONE), where the desktop uses the PC's local time.
 * - Soft-deleted rows (deleted on the desktop, kept here as tombstones) never count.
 * - Money also honours the website's "Count finances from" date, as every other money
 *   figure on the website does.
 * - Revenue is net: paid income minus income reversals (refunds), each reversal on the
 *   day it was made (common/finance.ts). The desktop dashboard shows paid income only.
 * - Packages are identified by their desktop id (serviceLocalId), as the desktop does, so
 *   a package's count and the list behind it always agree.
 */

/** A synced desktop timestamp from a JSON column: with a zone as given, without one UTC
 *  (SQLite's datetime('now') format). Same rule as the audit log. */
function recordTs(expr: string): string {
  return `(CASE
    WHEN ${expr} ~ '(Z|[+-][0-9]{2}:?[0-9]{2})$' THEN (${expr})::timestamptz
    WHEN ${expr} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' THEN (${expr})::timestamp AT TIME ZONE 'UTC'
  END)`;
}

/** The gym's calendar day of a timestamptz. $3 is always the gym's time zone. */
const day = (ts: string) => `((${ts}) AT TIME ZONE $3)::date`;
const IN_RANGE = (ts: string) => `${day(ts)} BETWEEN $1::date AND $2::date`;

const FINANCE_SINCE = `COALESCE((SELECT ss."value"::timestamptz FROM site_setting ss WHERE ss."key" = 'finance_start_at'), '-infinity'::timestamptz)`;

/** Income that counts: paid (not cancelled, refunded or pending), not deleted, and on or
 *  after the website's finance start. */
const PAID_INCOME = `t."deletedAt" IS NULL AND t."transactionType" = 'income'
  AND COALESCE(t."paymentStatus", 'paid') NOT IN ('cancelled', 'refunded', 'pending')
  AND t."transactionDate" >= ${FINANCE_SINCE}`;

/** Net revenue rows: paid income and income reversals; sum SIGNED over them. */
const REVENUE = `t."deletedAt" IS NULL AND ${revenueRowRaw('t')}`;
const SIGNED = signedRevenueRaw('t');

/** For a reversal, the payment it reverses: what it was for when the reversal lacks it. */
const ORIGINAL_JOIN = `LEFT JOIN "transaction" o ON t."transactionType" = 'negative_return'
  AND o."localId" = t."referenceTransactionId" AND o."deletedAt" IS NULL`;

/** The desktop's income category of a transaction, by its desktop id. */
const INCOME_CATEGORY_JOIN = `LEFT JOIN sync_record ic ON ic.entity = 'income_category'
  AND ic."localId" = t."incomeCategoryId" AND ic."deletedAt" IS NULL`;

/** A membership renewal: a Renewal-category payment not tied to an add-on. */
const IS_RENEWAL = `ic.data->>'name' = 'Renewal' AND t."additionalServiceLocalId" IS NULL`;

/** When a member joined: the registration date the desk recorded, not the row's. */
const JOINED = `COALESCE(m."firstRegisteredAt", m."createdAt")`;

/** The package of a new member (theirs) or of a renewal (the one paid for, else theirs);
 *  0 for none. The people lists filter with the same expressions. */
const NEW_PLAN = `COALESCE(m."serviceLocalId", 0)`;
const RENEWAL_PLAN = `COALESCE(t."serviceLocalId", m."serviceLocalId", 0)`;
const planLabel = (id: string) => `COALESCE(
  (SELECT s.name FROM service s WHERE s."localId" = ${id} AND s."deletedAt" IS NULL),
  CASE WHEN ${id} = 0 THEN 'No package' ELSE 'Removed package' END)`;

const MAS = `sync_record mas`;
const MAS_LIVE = `mas.entity = 'member_additional_subscription' AND mas."deletedAt" IS NULL`;
const MAS_END = recordTs(`mas.data->>'end_date'`);
const MAS_NOT_FROZEN = `COALESCE(NULLIF(mas.data->>'frozen', ''), '0') IN ('0', 'false')`;

export interface AnalyticsTotals {
  /** Net: paid income minus income reversals. */
  revenue: number;
  /** Paid income before reversals. */
  revenue_gross: number;
  /** Income reversals (refunds), as a positive amount. */
  revenue_reversed: number;
  new_members: number;
  checkins: number;
  renewals: number;
  lapsed: number;
  dropins: number;
  addon_sales: number;
}

export interface AnalyticsPlanCount {
  plan_id: number;
  label: string;
  count: number;
  previous: number;
}

export interface AnalyticsPerson {
  /** Website member id, for the member page link. */
  id: number;
  full_name: string;
  /** Null without members.contact.view. */
  phone_number: string | null;
  plan: string | null;
  end_date: string;
}

export interface AnalyticsDashboard {
  range: {
    from: string;
    to: string;
    days: number;
    prev_from: string;
    prev_to: string;
  };
  current: AnalyticsTotals;
  previous: AnalyticsTotals;
  new_by_plan: AnalyticsPlanCount[];
  renewals_by_plan: Array<AnalyticsPlanCount & { amount: number }>;
  now: {
    active_members: number;
    frozen_members: number;
    pending_members: number;
    expiring_7d: number;
    active_addons: number;
  };
  revenue_by_day: Array<{ date: string; value: number }>;
  checkins_by_day: Array<{ date: string; value: number }>;
  new_members_by_day: Array<{ date: string; value: number }>;
  revenue_by_source: Array<{ label: string; value: number }>;
  revenue_by_method: Array<{ label: string; value: number }>;
  /** weekday 0 = Sunday, hour 0-23, gym time. */
  heatmap: Array<{ weekday: number; hour: number; count: number }>;
  plans: Array<{ label: string; active: number; total: number }>;
  addons: Array<{ label: string; active: number; expired: number }>;
  expiring: AnalyticsPerson[];
  lapsed: AnalyticsPerson[];
  top_attendees: Array<{ id: number; full_name: string; count: number }>;
}

export interface AnalyticsPeoplePage {
  total: number;
  /** Renewal payments behind the list ("renewed"); the same as total for "new". */
  events: number;
  page: number;
  page_size: number;
  items: Array<{
    id: number;
    full_name: string;
    phone_number: string | null;
    plan: string | null;
    date: string;
    status: string;
    count: number;
    amount: number | null;
  }>;
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;

function parseDay(s: string, name: string): Date {
  if (!YMD.test(s ?? ''))
    throw new BadRequestException(`${name} must be YYYY-MM-DD`);
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
    throw new BadRequestException(`${name} is not a real date`);
  }
  return d;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const num = (v: unknown) => Number(v ?? 0);
const iso = (v: unknown) =>
  v instanceof Date ? v.toISOString() : String(v ?? '');

@Injectable()
export class AnalyticsService {
  private readonly timeZone: string;

  constructor(
    private readonly dataSource: DataSource,
    config: ConfigService,
  ) {
    this.timeZone = config.get<string>('APP_TIMEZONE') || 'Africa/Addis_Ababa';
  }

  /** Validated, ordered range plus the same-length period just before it. */
  private range(fromS: string, toS: string) {
    let from = parseDay(fromS, 'from');
    let to = parseDay(toS, 'to');
    if (from > to) [from, to] = [to, from];
    const days = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
    if (days > 800)
      throw new BadRequestException('Pick a range of at most two years');
    const prevTo = addDays(from, -1);
    const prevFrom = addDays(prevTo, -(days - 1));
    return {
      from: ymd(from),
      to: ymd(to),
      days,
      prevFrom: ymd(prevFrom),
      prevTo: ymd(prevTo),
    };
  }

  /** Runs SQL that does not depend on the range ("right now" figures). */
  private raw<T = Record<string, unknown>>(sql: string): Promise<T[]> {
    return this.dataSource.query(sql);
  }

  /** Runs SQL whose $1/$2 are the range and $3 the gym's time zone. */
  private q<T = Record<string, unknown>>(
    sql: string,
    from: string,
    to: string,
    extra: unknown[] = [],
  ): Promise<T[]> {
    return this.dataSource.query(sql, [from, to, this.timeZone, ...extra]);
  }

  private async totals(from: string, to: string): Promise<AnalyticsTotals> {
    const [r] = await this.q(
      `SELECT
        (SELECT COALESCE(SUM(${SIGNED}), 0) FROM "transaction" t
          WHERE ${REVENUE} AND ${IN_RANGE('t."transactionDate"')}) AS revenue,
        (SELECT COALESCE(SUM(t.amount), 0) FROM "transaction" t
          WHERE ${REVENUE} AND t."transactionType" = 'income' AND ${IN_RANGE('t."transactionDate"')}) AS revenue_gross,
        (SELECT COALESCE(SUM(t.amount), 0) FROM "transaction" t
          WHERE ${REVENUE} AND t."transactionType" = 'negative_return' AND ${IN_RANGE('t."transactionDate"')}) AS revenue_reversed,
        (SELECT COUNT(*) FROM member m
          WHERE m."deletedAt" IS NULL AND ${IN_RANGE(JOINED)}) AS new_members,
        (SELECT COUNT(*) FROM attendance a
          WHERE a."deletedAt" IS NULL AND ${IN_RANGE('a.date')}) AS checkins,
        (SELECT COUNT(*) FROM "transaction" t ${INCOME_CATEGORY_JOIN}
          WHERE ${PAID_INCOME} AND ${IS_RENEWAL} AND ${IN_RANGE('t."transactionDate"')}) AS renewals,
        (SELECT COUNT(*) FROM member m
          WHERE m."deletedAt" IS NULL AND m.status = 'inactive' AND ${IN_RANGE('m."subscriptionEndDate"')}) AS lapsed,
        (SELECT COUNT(*) FROM sync_record su
          WHERE su.entity = 'service_usage' AND su."deletedAt" IS NULL
            AND ${IN_RANGE(recordTs(`su.data->>'usage_date'`))}) AS dropins,
        (SELECT COUNT(*) FROM ${MAS}
          WHERE ${MAS_LIVE} AND ${IN_RANGE(recordTs(`mas.data->>'created_at'`))}) AS addon_sales`,
      from,
      to,
    );
    return {
      revenue: num(r.revenue),
      revenue_gross: num(r.revenue_gross),
      revenue_reversed: num(r.revenue_reversed),
      new_members: num(r.new_members),
      checkins: num(r.checkins),
      renewals: num(r.renewals),
      lapsed: num(r.lapsed),
      dropins: num(r.dropins),
      addon_sales: num(r.addon_sales),
    };
  }

  /** New members and membership renewals per package in a window. */
  private async byPlan(from: string, to: string) {
    const joined = await this.q<{ pid: number; label: string; c: string }>(
      `SELECT x.pid, ${planLabel('x.pid')} AS label, COUNT(*) AS c
         FROM (SELECT ${NEW_PLAN} AS pid FROM member m
                WHERE m."deletedAt" IS NULL AND ${IN_RANGE(JOINED)}) x
        GROUP BY x.pid ORDER BY 3 DESC, 2`,
      from,
      to,
    );
    // Same rows as the renewals total: a renewal without a member still counts.
    const renewed = await this.q<{
      pid: number;
      label: string;
      c: string;
      amount: string;
    }>(
      `SELECT x.pid, ${planLabel('x.pid')} AS label, COUNT(*) AS c, COALESCE(SUM(x.amount), 0) AS amount
         FROM (SELECT ${RENEWAL_PLAN} AS pid, t.amount
                 FROM "transaction" t ${INCOME_CATEGORY_JOIN}
                 LEFT JOIN member m ON m.id = t."memberId" AND m."deletedAt" IS NULL
                WHERE ${PAID_INCOME} AND ${IS_RENEWAL} AND ${IN_RANGE('t."transactionDate"')}) x
        GROUP BY x.pid ORDER BY 3 DESC, 2`,
      from,
      to,
    );
    return { joined, renewed };
  }

  async dashboard(
    fromS: string,
    toS: string,
    showContact: boolean,
  ): Promise<AnalyticsDashboard> {
    const r = this.range(fromS, toS);
    const { from: f, to: t } = r;

    const [current, previous, now, before] = await Promise.all([
      this.totals(f, t),
      this.totals(r.prevFrom, r.prevTo),
      this.byPlan(f, t),
      this.byPlan(r.prevFrom, r.prevTo),
    ]);
    const beforeJoined = new Map(
      before.joined.map((p) => [Number(p.pid), num(p.c)]),
    );
    const beforeRenewed = new Map(
      before.renewed.map((p) => [Number(p.pid), num(p.c)]),
    );

    const [
      [state],
      revenueByDay,
      checkinsByDay,
      newByDay,
      bySource,
      byMethod,
      heatmap,
      plans,
      addons,
      expiring,
      lapsed,
      top,
    ] = await Promise.all([
      // Right now, independent of the range.
      this.raw(
        `SELECT
          (SELECT COUNT(*) FROM member WHERE "deletedAt" IS NULL AND status = 'active') AS active,
          (SELECT COUNT(*) FROM member WHERE "deletedAt" IS NULL AND status = 'frozen') AS frozen,
          (SELECT COUNT(*) FROM member WHERE "deletedAt" IS NULL AND status = 'pending') AS pending,
          (SELECT COUNT(*) FROM member WHERE "deletedAt" IS NULL AND status = 'active'
              AND "subscriptionEndDate" BETWEEN now() AND now() + interval '7 days') AS expiring,
          (SELECT COUNT(*) FROM ${MAS} WHERE ${MAS_LIVE} AND mas.data->>'status' = 'active'
              AND ${MAS_NOT_FROZEN} AND ${MAS_END} > now()) AS active_addons`,
      ),
      this.q<{ d: string; v: string }>(
        `SELECT to_char(${day('t."transactionDate"')}, 'YYYY-MM-DD') d, SUM(${SIGNED}) v
           FROM "transaction" t WHERE ${REVENUE} AND ${IN_RANGE('t."transactionDate"')}
          GROUP BY 1 ORDER BY 1`,
        f,
        t,
      ),
      this.q<{ d: string; v: string }>(
        `SELECT to_char(${day('a.date')}, 'YYYY-MM-DD') d, COUNT(*) v
           FROM attendance a WHERE a."deletedAt" IS NULL AND ${IN_RANGE('a.date')}
          GROUP BY 1 ORDER BY 1`,
        f,
        t,
      ),
      this.q<{ d: string; v: string }>(
        `SELECT to_char(${day(JOINED)}, 'YYYY-MM-DD') d, COUNT(*) v
           FROM member m WHERE m."deletedAt" IS NULL AND ${IN_RANGE(JOINED)}
          GROUP BY 1 ORDER BY 1`,
        f,
        t,
      ),
      // Add-ons, drop-ins and inventory by what was sold, since their payments sit under
      // the general Subscription/Renewal categories; the rest by income category. A
      // reversal comes out of its original payment's source.
      this.q<{ label: string; v: string }>(
        `SELECT CASE WHEN COALESCE(t."stockCountLocalId", o."stockCountLocalId") IS NOT NULL THEN 'Inventory'
                     WHEN COALESCE(t."additionalServiceLocalId", o."additionalServiceLocalId") IS NOT NULL THEN 'Add-ons'
                     WHEN COALESCE(t."usageServiceLocalId", o."usageServiceLocalId") IS NOT NULL THEN 'Drop-ins'
                     ELSE COALESCE(ric.data->>'name', 'Other') END AS label,
                SUM(${SIGNED}) v
           FROM "transaction" t ${ORIGINAL_JOIN}
           LEFT JOIN sync_record ric ON ric.entity = 'income_category' AND ric."deletedAt" IS NULL
                AND ric."localId" = COALESCE(t."incomeCategoryId", o."incomeCategoryId")
          WHERE ${REVENUE} AND ${IN_RANGE('t."transactionDate"')}
          GROUP BY 1 ORDER BY 2 DESC`,
        f,
        t,
      ),
      this.q<{ label: string; v: string }>(
        `SELECT COALESCE(pm.name, 'Unspecified') AS label, SUM(${SIGNED}) v
           FROM "transaction" t ${ORIGINAL_JOIN}
           LEFT JOIN payment_method pm ON pm."localId" = COALESCE(t."paymentMethodId", o."paymentMethodId")
          WHERE ${REVENUE} AND ${IN_RANGE('t."transactionDate"')}
          GROUP BY 1 ORDER BY 2 DESC`,
        f,
        t,
      ),
      this.q<{ w: number; h: number; c: string }>(
        `SELECT EXTRACT(DOW FROM a.date AT TIME ZONE $3)::int w, EXTRACT(HOUR FROM a.date AT TIME ZONE $3)::int h,
                COUNT(*) c
           FROM attendance a WHERE a."deletedAt" IS NULL AND ${IN_RANGE('a.date')}
          GROUP BY 1, 2`,
        f,
        t,
      ),
      // Packages and add-ons by who is on them now.
      this.raw<{ label: string; active: string; total: string }>(
        `SELECT s.name AS label, COUNT(*) FILTER (WHERE m.status = 'active') AS active, COUNT(m.id) AS total
           FROM service s JOIN member m ON m."serviceLocalId" = s."localId" AND m."deletedAt" IS NULL
          WHERE s."deletedAt" IS NULL
          GROUP BY s.id, s.name ORDER BY 2 DESC, 3 DESC
         LIMIT 50`,
      ),
      this.raw<{ label: string; active: string; expired: string }>(
        `SELECT ads.data->>'name' AS label,
                COUNT(*) FILTER (WHERE mas.data->>'status' = 'active' AND ${MAS_NOT_FROZEN} AND ${MAS_END} > now()) AS active,
                COUNT(*) FILTER (WHERE ${MAS_END} <= now() AND ${MAS_NOT_FROZEN}
                                   AND COALESCE(mas.data->>'status', '') <> 'canceled') AS expired
           FROM sync_record ads
           JOIN ${MAS} ON ${MAS_LIVE} AND (mas.data->>'additional_service_id')::int = ads."localId"
          WHERE ads.entity = 'additional_service' AND ads."deletedAt" IS NULL
          GROUP BY ads.id, 1 ORDER BY 2 DESC
         LIMIT 50`,
      ),
      // Lists to act on.
      this.raw(
        `SELECT m.id, m."fullName", m."phoneNumber", s.name AS plan, m."subscriptionEndDate" AS end_date
           FROM member m LEFT JOIN service s ON s."localId" = m."serviceLocalId" AND s."deletedAt" IS NULL
          WHERE m."deletedAt" IS NULL AND m.status = 'active'
            AND m."subscriptionEndDate" BETWEEN now() AND now() + interval '7 days'
          ORDER BY m."subscriptionEndDate"
         LIMIT 25`,
      ),
      this.q(
        `SELECT m.id, m."fullName", m."phoneNumber", s.name AS plan, m."subscriptionEndDate" AS end_date
           FROM member m LEFT JOIN service s ON s."localId" = m."serviceLocalId" AND s."deletedAt" IS NULL
          WHERE m."deletedAt" IS NULL AND m.status = 'inactive' AND ${IN_RANGE('m."subscriptionEndDate"')}
          ORDER BY m."subscriptionEndDate" DESC LIMIT 25`,
        f,
        t,
      ),
      this.q<{ id: number; fullName: string; c: string }>(
        `SELECT m.id, m."fullName", COUNT(*) c
           FROM attendance a JOIN member m ON m.id = a."memberId" AND m."deletedAt" IS NULL
          WHERE a."deletedAt" IS NULL AND ${IN_RANGE('a.date')}
          GROUP BY m.id, m."fullName" ORDER BY 3 DESC, 2 LIMIT 10`,
        f,
        t,
      ),
    ]);

    const person = (p: Record<string, unknown>): AnalyticsPerson => ({
      id: Number(p.id),
      full_name: String(p.fullName),
      phone_number: showContact ? String(p.phoneNumber ?? '') : null,
      plan: (p.plan as string | null) ?? null,
      end_date: iso(p.end_date),
    });

    return {
      range: {
        from: f,
        to: t,
        days: r.days,
        prev_from: r.prevFrom,
        prev_to: r.prevTo,
      },
      current,
      previous,
      new_by_plan: now.joined.map((p) => ({
        plan_id: Number(p.pid),
        label: p.label,
        count: num(p.c),
        previous: beforeJoined.get(Number(p.pid)) ?? 0,
      })),
      renewals_by_plan: now.renewed.map((p) => ({
        plan_id: Number(p.pid),
        label: p.label,
        count: num(p.c),
        amount: num(p.amount),
        previous: beforeRenewed.get(Number(p.pid)) ?? 0,
      })),
      now: {
        active_members: num(state.active),
        frozen_members: num(state.frozen),
        pending_members: num(state.pending),
        expiring_7d: num(state.expiring),
        active_addons: num(state.active_addons),
      },
      revenue_by_day: revenueByDay.map((x) => ({ date: x.d, value: num(x.v) })),
      checkins_by_day: checkinsByDay.map((x) => ({
        date: x.d,
        value: num(x.v),
      })),
      new_members_by_day: newByDay.map((x) => ({ date: x.d, value: num(x.v) })),
      revenue_by_source: bySource.map((x) => ({
        label: x.label,
        value: num(x.v),
      })),
      revenue_by_method: byMethod.map((x) => ({
        label: x.label,
        value: num(x.v),
      })),
      heatmap: heatmap.map((x) => ({
        weekday: Number(x.w),
        hour: Number(x.h),
        count: num(x.c),
      })),
      plans: plans.map((x) => ({
        label: x.label,
        active: num(x.active),
        total: num(x.total),
      })),
      addons: addons.map((x) => ({
        label: x.label ?? 'Add-on',
        active: num(x.active),
        expired: num(x.expired),
      })),
      expiring: expiring.map(person),
      lapsed: lapsed.map(person),
      top_attendees: top.map((x) => ({
        id: Number(x.id),
        full_name: x.fullName,
        count: num(x.c),
      })),
    };
  }

  /**
   * One page of members who joined ("new") or renewed their membership ("renewed") in the
   * range, newest first. `plan` narrows to one package (0 = none) as counted in
   * new_by_plan / renewals_by_plan, so a package's list holds exactly its count.
   */
  async people(
    kind: 'new' | 'renewed',
    fromS: string,
    toS: string,
    opts: {
      q?: string;
      plan?: number | null;
      page?: number;
      pageSize?: number;
      showContact: boolean;
    },
  ): Promise<AnalyticsPeoplePage> {
    const { from, to } = this.range(fromS, toS);
    const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 20));
    const page = Math.max(1, opts.page ?? 1);
    const like = `%${(opts.q ?? '').trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const plan = opts.plan ?? null;
    // $4 search, $5 package (null = all), $6 limit, $7 offset.
    const extra = [like, plan, pageSize, (page - 1) * pageSize];
    const contact = (p: Record<string, unknown>) =>
      opts.showContact ? String(p.phoneNumber ?? '') : null;

    if (kind === 'renewed') {
      const base = `FROM "transaction" t ${INCOME_CATEGORY_JOIN}
          JOIN member m ON m.id = t."memberId" AND m."deletedAt" IS NULL
         WHERE ${PAID_INCOME} AND ${IS_RENEWAL} AND ${IN_RANGE('t."transactionDate"')}
           AND (m."fullName" ILIKE $4 OR m."phoneNumber" ILIKE $4)
           AND ($5::int IS NULL OR ${RENEWAL_PLAN} = $5::int)`;
      const [[counts], rows] = await Promise.all([
        this.q(
          `SELECT COUNT(DISTINCT m.id) total, COUNT(*) events ${base}`,
          from,
          to,
          extra.slice(0, 2),
        ),
        this.q(
          `SELECT m.id, m."fullName", m."phoneNumber",
                  (SELECT s.name FROM service s WHERE s."localId" = m."serviceLocalId" AND s."deletedAt" IS NULL) AS plan,
                  MAX(t."transactionDate") AS date, m.status, COUNT(*) c, SUM(t.amount) amount
             ${base} GROUP BY m.id ORDER BY MAX(t."transactionDate") DESC LIMIT $6 OFFSET $7`,
          from,
          to,
          extra,
        ),
      ]);
      return {
        total: num(counts.total),
        events: num(counts.events),
        page,
        page_size: pageSize,
        items: rows.map((p) => ({
          id: Number(p.id),
          full_name: String(p.fullName),
          phone_number: contact(p),
          plan: (p.plan as string | null) ?? null,
          date: iso(p.date),
          status: String(p.status),
          count: num(p.c),
          amount: num(p.amount),
        })),
      };
    }

    const base = `FROM member m
       WHERE m."deletedAt" IS NULL AND ${IN_RANGE(JOINED)}
         AND (m."fullName" ILIKE $4 OR m."phoneNumber" ILIKE $4)
         AND ($5::int IS NULL OR ${NEW_PLAN} = $5::int)`;
    const [[counts], rows] = await Promise.all([
      this.q(`SELECT COUNT(*) total ${base}`, from, to, extra.slice(0, 2)),
      this.q(
        `SELECT m.id, m."fullName", m."phoneNumber",
                (SELECT s.name FROM service s WHERE s."localId" = m."serviceLocalId" AND s."deletedAt" IS NULL) AS plan,
                ${JOINED} AS date, m.status
           ${base} ORDER BY ${JOINED} DESC LIMIT $6 OFFSET $7`,
        from,
        to,
        extra,
      ),
    ]);
    return {
      total: num(counts.total),
      events: num(counts.total),
      page,
      page_size: pageSize,
      items: rows.map((p) => ({
        id: Number(p.id),
        full_name: String(p.fullName),
        phone_number: contact(p),
        plan: (p.plan as string | null) ?? null,
        date: iso(p.date),
        status: String(p.status),
        count: 1,
        amount: null,
      })),
    };
  }
}
