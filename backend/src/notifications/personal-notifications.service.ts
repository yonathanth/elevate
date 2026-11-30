import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource, In, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { Notification } from '../entities/notification.entity';
import { Admin } from '../entities/admin.entity';
import { PushService } from './push.service';
import { NotificationsService } from './notifications.service';
import { TextOptions } from './notification-text';
import { PERSONAL_TYPES } from './notification-access';
import { MessageAudience } from './dto/notification.dto';
import { AuditActor, WebAuditService } from '../web-audit/web-audit.service';

/** One notification for one account. */
export interface PersonalItem {
  recipientId: number;
  /** Unique per notification: the same item created twice is stored once. */
  eventUid: string;
  type: string;
  title: string;
  body: string;
  /** Page opened when it is clicked, in the recipient's part of the site */
  url: string;
  memberLocalId?: number | null;
  data?: Record<string, unknown>;
}

/** Only these are pushed to devices; older ones are in-app only. */
const PUSH_MAX_AGE_MS = 6 * 60 * 60 * 1000;
/** Daily notifications go out from this local hour. */
const DAILY_FROM_HOUR = 9;
/** Where a notification opens in the management app. */
const HOME = '/notifications';

function names(list: string[], max = 5): string {
  const shown = list.slice(0, max).join(', ');
  return list.length > max ? `${shown} and ${list.length - max} more` : shown;
}

/**
 * Notifications addressed to one management account (a message from an admin or
 * supervisor), and the daily desk summary. Desk notifications from sync stay in
 * NotificationsService. Members have no website login, so nothing here targets them.
 */
@Injectable()
export class PersonalNotificationsService {
  private readonly logger = new Logger(PersonalNotificationsService.name);
  private readonly textOptions: TextOptions;

  constructor(
    config: ConfigService,
    @InjectRepository(Notification) private readonly notifications: Repository<Notification>,
    @InjectRepository(Admin) private readonly accounts: Repository<Admin>,
    private readonly dataSource: DataSource,
    private readonly push: PushService,
    private readonly desk: NotificationsService,
    private readonly webAudit: WebAuditService,
  ) {
    this.textOptions = {
      timeZone: config.get<string>('APP_TIMEZONE') || 'Africa/Addis_Ababa',
      currency: config.get<string>('APP_CURRENCY') || 'ETB',
    };
  }

  /**
   * Stores the items (ones already stored are skipped) and pushes the new, recent ones
   * to the recipients' devices. Returns how many were new.
   */
  async create(items: PersonalItem[], occurredAt = new Date()): Promise<number> {
    const rows = items.filter((i) => (PERSONAL_TYPES as readonly string[]).includes(i.type));
    if (rows.length === 0) return 0;
    const result = await this.notifications
      .createQueryBuilder()
      .insert()
      .into(Notification)
      .values(
        rows.map((i) => ({
          eventUid: i.eventUid.slice(0, 64),
          type: i.type,
          title: i.title.slice(0, 255),
          body: i.body,
          recipientId: i.recipientId,
          memberLocalId: i.memberLocalId ?? null,
          transactionLocalId: null,
          data: { ...(i.data ?? {}), url: i.url },
          occurredAt,
        })) as QueryDeepPartialEntity<Notification>[],
      )
      .orIgnore()
      .returning(['id'])
      .execute();
    const ids = (result.raw as { id: number }[]).map((r) => r.id);
    if (ids.length && Date.now() - occurredAt.getTime() <= PUSH_MAX_AGE_MS) {
      await this.pushStored(ids);
    }
    return ids.length;
  }

  /** Pushes stored personal notifications to their recipients' devices. Never throws. */
  private async pushStored(ids: number[]): Promise<void> {
    try {
      const stored = await this.notifications.find({ where: { id: In(ids) } });
      const byType = new Map<string, Notification[]>();
      for (const n of stored) byType.set(n.type, [...(byType.get(n.type) ?? []), n]);
      for (const [type, list] of byType) {
        const subs = await this.push.subscriptionsOf([...new Set(list.map((n) => n.recipientId as number))], type);
        for (const n of list) {
          const mine = subs.filter((s) => s.adminId === n.recipientId);
          if (!mine.length) continue;
          await this.push.send(mine, {
            title: n.title,
            body: n.body,
            url: typeof n.data?.['url'] === 'string' ? (n.data['url'] as string) : '/',
            tag: `notification-${n.id}`,
            type: n.type,
            notificationId: n.id,
            timestamp: n.occurredAt.getTime(),
          });
        }
      }
    } catch (error) {
      this.logger.error(`Failed to push personal notifications: ${error instanceof Error ? error.message : error}`);
    }
  }

  // ---- Messages from staff --------------------------------------------------

  /** The active accounts an audience covers. */
  async recipientsFor(audience: MessageAudience, accountIds: number[] = []): Promise<{ id: number; role: string }[]> {
    const byRole = (roles: string[]) =>
      this.accounts.find({ where: { isActive: true, role: In(roles) }, select: ['id', 'role'] });
    switch (audience) {
      case 'supervisors':
        return byRole(['supervisor']);
      case 'admins':
        return byRole(['admin']);
      case 'all_staff':
        return byRole(['admin', 'supervisor']);
      case 'accounts':
        if (!accountIds.length) return [];
        return this.accounts.find({ where: { isActive: true, id: In(accountIds) }, select: ['id', 'role'] });
    }
  }

  /** Sends a message from staff to an audience, in-app and to their devices. */
  async sendMessage(
    actor: AuditActor,
    input: { title: string; body: string; audience: MessageAudience; accountIds?: number[] },
  ): Promise<{ recipients: number }> {
    const title = input.title.trim();
    const body = input.body.trim();
    if (!title || !body) throw new BadRequestException('Write a title and a message');
    const recipients = await this.recipientsFor(input.audience, input.accountIds);
    if (!recipients.length) throw new BadRequestException('Nobody is in that audience');
    const batch = `msg:${Date.now().toString(36)}:${actor.id}`;
    const created = await this.create(
      recipients.map((r) => ({
        recipientId: r.id,
        eventUid: `${batch}:${r.id}`,
        type: 'message',
        title,
        body,
        url: HOME,
        data: { from: actor.name, fromRole: actor.role },
      })),
    );
    await this.webAudit.record(
      actor,
      'notifications',
      'send',
      `Sent "${title}" to ${created} ${created === 1 ? 'person' : 'people'} (${input.audience.replace(/_/g, ' ')})`,
      { title, body, audience: input.audience, recipients: created },
    );
    return { recipients: created };
  }

  // ---- Daily notifications --------------------------------------------------

  /**
   * Hourly, from 9:00 gym time: a summary of memberships ending soon for the desk. Each is keyed by
   * the day, so running again (or after a restart) sends nothing twice.
   */
  @Cron(CronExpression.EVERY_HOUR)
  async daily(now = new Date()): Promise<void> {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: this.textOptions.timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    if (Number(get('hour')) < DAILY_FROM_HOUR) return;
    const date = `${get('year')}-${get('month')}-${get('day')}`;
    for (const [name, job] of [['expiring summary', () => this.expiringSummary(date)]] as const) {
      try {
        await job();
      } catch (error) {
        this.logger.error(`Daily ${name} failed: ${error instanceof Error ? error.message : error}`);
      }
    }
  }

  /** One desk notification a day listing memberships that end in the next week. */
  private async expiringSummary(date: string): Promise<void> {
    const rows: { name: string; daysLeft: number }[] = await this.dataSource.query(
      `SELECT m."fullName" AS name,
              (m."subscriptionEndDate" AT TIME ZONE $1)::date - (now() AT TIME ZONE $1)::date AS "daysLeft"
         FROM member m
        WHERE m."deletedAt" IS NULL AND m.status = 'active' AND COALESCE(m.frozen, 0) = 0
          AND (m."subscriptionEndDate" AT TIME ZONE $1)::date - (now() AT TIME ZONE $1)::date BETWEEN 0 AND 7
        ORDER BY 2, 1`,
      [this.textOptions.timeZone],
    );
    if (!rows.length) return;
    const today = rows.filter((r) => Number(r.daysLeft) === 0).length;
    await this.deskNotify([
      {
        eventUid: `expiring-summary:${date}`,
        type: 'expiring_summary',
        title: `${rows.length} membership${rows.length === 1 ? '' : 's'} end this week`,
        body: `${today ? `${today} end today. ` : ''}${names(rows.map((r) => r.name.trim()))}.`,
        url: '/sms',
      },
    ]);
  }

  /** Stores desk notifications (ones already stored are skipped) and pushes the new ones. */
  private async deskNotify(items: { eventUid: string; type: string; title: string; body: string; url: string }[]): Promise<void> {
    if (!items.length) return;
    const result = await this.notifications
      .createQueryBuilder()
      .insert()
      .into(Notification)
      .values(
        items.map((i) => ({
          eventUid: i.eventUid.slice(0, 64),
          type: i.type,
          title: i.title.slice(0, 255),
          body: i.body,
          recipientId: null,
          memberLocalId: null,
          transactionLocalId: null,
          data: { url: i.url },
          occurredAt: new Date(),
        })) as QueryDeepPartialEntity<Notification>[],
      )
      .orIgnore()
      .returning(['id'])
      .execute();
    const ids = (result.raw as { id: number }[]).map((r) => r.id);
    if (ids.length) await this.desk.pushCreated(await this.notifications.find({ where: { id: In(ids) } }));
  }
}
