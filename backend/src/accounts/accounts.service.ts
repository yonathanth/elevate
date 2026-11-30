import {
  Optional,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { Admin } from '../entities/admin.entity';
import { AccountAudit } from '../entities/account-audit.entity';
import type { AuthUser } from '../auth/roles.guard';
import { can } from '../auth/permissions';
import { WebAuditService } from '../web-audit/web-audit.service';
import { normalizePhone } from './phone';
import { hashPassword } from './passwords';
import {
  SUPERVISOR_MANAGES,
  canEdit,
  canResetPassword,
  canSetStatus,
  canView,
} from './account-policy';
import {
  AccountDto,
  AccountQueryDto,
  CreateAccountDto,
  UpdateAccountDto,
} from './dto/account.dto';

/**
 * Management logins. Only an admin creates accounts (admins or supervisors); the
 * desktop app never creates, changes or removes them.
 */
@Injectable()
export class AccountsService {
  private readonly logger = new Logger(AccountsService.name);

  constructor(
    @InjectRepository(Admin) private accounts: Repository<Admin>,
    @InjectRepository(AccountAudit) private audit: Repository<AccountAudit>,
    @Optional() private webAudit?: WebAuditService,
  ) {}

  async list(actor: AuthUser, query: AccountQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const qb = this.accounts.createQueryBuilder('a');

    // Supervisors never see admin accounts.
    if (actor.role === 'supervisor')
      qb.andWhere('a.role IN (:...visible)', { visible: SUPERVISOR_MANAGES });
    if (query.role) qb.andWhere('a.role = :role', { role: query.role });
    if (query.status)
      qb.andWhere('a.isActive = :active', {
        active: query.status === 'active',
      });
    if (query.search) {
      const term = `%${query.search.trim()}%`;
      const phone = normalizePhone(query.search);
      qb.andWhere(
        new Brackets((w) => {
          w.where('a.name ILIKE :term', { term })
            .orWhere('a.email ILIKE :term', { term })
            .orWhere('a.phone ILIKE :term', { term });
          if (phone) w.orWhere('a.phone = :phone', { phone });
        }),
      );
    }

    const [rows, total] = await qb
      .orderBy('a.role', 'ASC')
      .addOrderBy('a.name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data: rows.map((a) => this.toDto(actor, a)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async get(actor: AuthUser, id: number): Promise<AccountDto> {
    return this.toDto(actor, await this.findVisible(actor, id));
  }

  /** A new admin or supervisor. The creator knows the password, so it must be changed at first sign-in. */
  async create(actor: AuthUser, dto: CreateAccountDto): Promise<AccountDto> {
    const { email, phone } = this.contact(dto.email, dto.phone);
    if (!email && !phone)
      throw new BadRequestException('Give the account an email or a phone number to sign in with');
    await this.assertUnique(email, phone);

    const account = this.accounts.create({
      name: dto.name.trim(),
      role: dto.role,
      email,
      phone,
      password: await hashPassword(dto.password),
      mustChangePassword: true,
      isActive: true,
      createdById: actor.id,
    });
    await this.accounts.save(account);
    await this.log(
      actor,
      'account_created',
      account.id,
      { role: account.role },
      `Created ${account.role} account ${account.name}`,
    );

    this.logger.log(`Account created: ${account.id} (${account.role}) by ${actor.id}`);
    return this.toDto(actor, account);
  }

  async update(actor: AuthUser, id: number, dto: UpdateAccountDto): Promise<AccountDto> {
    const target = await this.findVisible(actor, id);
    if (!canEdit(actor, target)) throw new ForbiddenException('You cannot change this account');

    const changes: Record<string, unknown> = {};
    if (dto.name !== undefined && dto.name.trim() !== target.name) {
      target.name = dto.name.trim();
      changes.name = target.name;
    }

    if (dto.email !== undefined || dto.phone !== undefined) {
      const next = this.contact(
        dto.email !== undefined ? dto.email : target.email,
        dto.phone !== undefined ? dto.phone : target.phone,
      );
      if (!next.email && !next.phone)
        throw new BadRequestException('An account needs an email or a phone number to sign in with');
      await this.assertUnique(
        next.email !== target.email ? next.email : null,
        next.phone !== target.phone ? next.phone : null,
      );
      if (next.email !== target.email) changes.email = next.email;
      if (next.phone !== target.phone) changes.phone = next.phone;
      target.email = next.email;
      target.phone = next.phone;
    }

    if (dto.role !== undefined && dto.role !== target.role) {
      if (target.role === 'admin') await this.assertNotLastAdmin();
      target.role = dto.role;
      changes.role = dto.role;
      // The old token carries the old role.
      target.tokenVersion += 1;
    }

    if (Object.keys(changes).length === 0) return this.toDto(actor, target);
    await this.accounts.save(target);
    await this.log(actor, 'account_updated', target.id, changes, `Updated the account of ${target.name}`);
    return this.toDto(actor, target);
  }

  /** A new temporary password; the holder must choose their own at next sign-in. */
  async resetPassword(actor: AuthUser, id: number, password: string): Promise<AccountDto> {
    const target = await this.findVisible(actor, id);
    if (!canResetPassword(actor, target)) {
      throw new ForbiddenException(
        actor.id === target.id
          ? 'Use change password for your own account'
          : 'You cannot reset this account',
      );
    }

    target.password = await hashPassword(password);
    target.mustChangePassword = true;
    target.tokenVersion += 1;
    target.failedLoginAttempts = 0;
    target.lockedUntil = null;
    await this.accounts.save(target);
    await this.log(
      actor,
      'password_reset',
      target.id,
      { role: target.role },
      `Reset the password of ${target.name} (${target.role})`,
    );

    this.logger.log(`Password reset: account ${target.id} by ${actor.id}`);
    return this.toDto(actor, target);
  }

  async setStatus(actor: AuthUser, id: number, isActive: boolean): Promise<AccountDto> {
    const target = await this.findVisible(actor, id);
    if (!canSetStatus(actor, target)) {
      throw new ForbiddenException(
        actor.id === target.id
          ? 'You cannot change your own status'
          : 'You cannot change this account',
      );
    }
    if (target.isActive === isActive) return this.toDto(actor, target);
    if (!isActive && target.role === 'admin') await this.assertNotLastAdmin();

    target.isActive = isActive;
    if (!isActive) target.tokenVersion += 1;
    await this.accounts.save(target);
    await this.log(
      actor,
      isActive ? 'activated' : 'deactivated',
      target.id,
      null,
      `${isActive ? 'Activated' : 'Deactivated'} the account of ${target.name} (${target.role})`,
    );

    return this.toDto(actor, target);
  }

  async recentAudit(actor: AuthUser, targetId: number) {
    await this.findVisible(actor, targetId);
    return this.audit.find({
      where: { targetId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  /** Normalised sign-in details; an empty string means none. */
  private contact(rawEmail: string | null | undefined, rawPhone: string | null | undefined) {
    const email = rawEmail?.trim().toLowerCase() || null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new BadRequestException('Enter a valid email address');
    let phone: string | null = null;
    if (rawPhone?.trim()) {
      phone = normalizePhone(rawPhone);
      if (!phone) throw new BadRequestException('Enter a valid Ethiopian mobile number');
    }
    return { email, phone };
  }

  private async assertUnique(email: string | null, phone: string | null): Promise<void> {
    if (email && (await this.accounts.findOne({ where: { email } })))
      throw new ConflictException('An account with this email already exists');
    if (phone && (await this.accounts.findOne({ where: { phone } })))
      throw new ConflictException('An account with this phone number already exists');
  }

  private async assertNotLastAdmin(): Promise<void> {
    const activeAdmins = await this.accounts.count({ where: { role: 'admin', isActive: true } });
    if (activeAdmins <= 1)
      throw new BadRequestException('The gym must keep at least one active admin');
  }

  /** 404 rather than 403 for accounts the actor may not see, so ids are not probed. */
  private async findVisible(actor: AuthUser, id: number): Promise<Admin> {
    const account = await this.accounts.findOne({ where: { id } });
    if (!account || !canView(actor, account))
      throw new NotFoundException('Account not found');
    return account;
  }

  private toDto(actor: AuthUser, a: Admin): AccountDto {
    return {
      id: a.id,
      name: a.name,
      role: a.role,
      email: a.email,
      phone: a.phone,
      isActive: a.isActive,
      mustChangePassword: a.mustChangePassword,
      lastLoginAt: a.lastLoginAt,
      lockedUntil:
        a.lockedUntil && a.lockedUntil > new Date() ? a.lockedUntil : null,
      createdAt: a.createdAt,
      canResetPassword:
        can(actor, 'accounts.reset_password') && canResetPassword(actor, a),
      canSetStatus: canSetStatus(actor, a),
      canEdit: canEdit(actor, a),
      canManagePermissions: actor.role === 'admin' && a.role === 'supervisor',
    };
  }

  /** Recorded on the account's own history and in the website audit log. */
  private async log(
    actor: AuthUser,
    action: string,
    targetId: number | null,
    detail: Record<string, unknown> | null,
    summary: string,
  ): Promise<void> {
    await this.audit.save(
      this.audit.create({ actorId: actor.id, action, targetId, detail }),
    );
    await this.webAudit?.record(actor, 'accounts', action, summary, { ...(detail ?? {}), targetId });
  }
}
