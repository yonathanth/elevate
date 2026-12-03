/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/require-await -- in-memory repository fakes */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import * as bcrypt from 'bcrypt';
import { JwtStrategy } from './jwt.strategy';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { Admin } from '../entities/admin.entity';
import { AccountAudit } from '../entities/account-audit.entity';
import { MembersController } from '../members/members.controller';
import { MembersService } from '../members/members.service';
import { AuditLogController } from '../records/audit-log.controller';
import { AuditLogService } from '../records/audit-log.service';
import { AccountsController } from '../accounts/accounts.controller';
import { AccountsService } from '../accounts/accounts.service';
import { AccountPermission } from '../entities/account-permission.entity';
import { AccountPermissionsController } from '../accounts/account-permissions.controller';
import { AccountPermissionsService } from '../accounts/account-permissions.service';
import { DashboardController } from '../dashboard/dashboard.controller';
import { DashboardService } from '../dashboard/dashboard.service';
import { AnalyticsService } from '../dashboard/analytics.service';

const SECRET = 'test-secret';
const PASSWORD = 'password1';

/**
 * Real controllers, guards and JWT strategy over an in-memory account table: checks
 * what each role can actually reach over HTTP.
 */
describe('RBAC over HTTP', () => {
  let app: INestApplication;
  let jwt: JwtService;
  let accounts: Partial<Admin>[] = [];
  let nextAccountId = 100;
  let overrides: Partial<AccountPermission>[] = [];
  let nextOverrideId = 1;

  const overrideRepo = {
    find: async ({ where }: { where: { accountId: number } }) =>
      overrides.filter((o) => o.accountId === where.accountId),
    insert: async (o: Partial<AccountPermission>) => {
      overrides.push({ ...o, id: nextOverrideId++ });
      return {};
    },
    update: async ({ id }: { id: number }, patch: Partial<AccountPermission>) => {
      overrides = overrides.map((o) => (o.id === id ? { ...o, ...patch } : o));
      return {};
    },
    delete: async ({ id }: { id: number }) => {
      overrides = overrides.filter((o) => o.id !== id);
      return {};
    },
  };

  const base = {
    email: null,
    isActive: true,
    mustChangePassword: false,
    tokenVersion: 0,
    failedLoginAttempts: 0,
    lockedUntil: null,
    phone: null,
  };

  const accountRepo = {
    findOne: async ({ where }: { where: Record<string, unknown> }) =>
      accounts.find((a) => Object.entries(where).every(([k, v]) => (a as any)[k] === v)) ?? null,
    create: (a: Partial<Admin>) => ({ ...base, tokenVersion: 0, ...a }),
    save: async (a: Partial<Admin>) => {
      if (a.id == null) {
        a.id = nextAccountId++;
        a.createdAt = new Date();
        accounts.push(a);
      }
      return a;
    },
    count: async () => accounts.filter((a) => a.role === 'admin' && a.isActive).length,
  };

  const token = (id: number, tv = 0) => `Bearer ${jwt.sign({ sub: id, role: 'x', tv })}`;

  beforeAll(async () => {
    const password = await bcrypt.hash(PASSWORD, 4);
    accounts = [
      { ...base, id: 1, role: 'admin', name: 'Admin', email: 'admin@gym.com', password },
      { ...base, id: 2, role: 'supervisor', name: 'Supervisor', phone: '+251911000002', password },
      { ...base, id: 3, role: 'supervisor', name: 'Other supervisor', phone: '+251911000003', password },
      {
        ...base,
        id: 5,
        role: 'supervisor',
        name: 'New supervisor',
        phone: '+251911000005',
        mustChangePassword: true,
        password,
      },
      { ...base, id: 6, role: 'supervisor', name: 'Reset supervisor', tokenVersion: 2, password },
    ];

    const moduleRef = await Test.createTestingModule({
      imports: [PassportModule, JwtModule.register({ secret: SECRET })],
      controllers: [
        AuthController,
        MembersController,
        AuditLogController,
        AccountsController,
        AccountPermissionsController,
        DashboardController,
      ],
      providers: [
        JwtStrategy,
        AuthService,
        AccountsService,
        AccountPermissionsService,
        { provide: getRepositoryToken(AccountPermission), useValue: overrideRepo },
        {
          provide: DashboardService,
          useValue: {
            getOverview: async () => ({
              totalMembers: 120,
              activeMembers: 80,
              totalServices: 5,
              attendanceToday: 30,
              totalRevenue: 99000,
              revenueThisMonth: 9000,
              newMembersThisMonth: 7,
              averageDailyAttendance: 25,
            }),
            getRevenue: async () => ({ thisMonth: 9000 }),
          },
        },
        {
          provide: AnalyticsService,
          useValue: {
            dashboard: async (_f: string, _t: string, showContact: boolean) => ({ showContact }),
            people: async () => ({ total: 0, events: 0, page: 1, page_size: 20, items: [] }),
          },
        },
        { provide: ConfigService, useValue: { get: () => SECRET } },
        { provide: getRepositoryToken(Admin), useValue: accountRepo },
        {
          provide: getRepositoryToken(AccountAudit),
          useValue: { insert: async () => ({}), save: async (x: unknown) => x, create: (x: unknown) => x },
        },
        { provide: MembersService, useValue: { findAll: async () => ({ data: [] }) } },
        { provide: AuditLogService, useValue: { list: async () => ({ data: [] }) } },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    jwt = moduleRef.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (path: string, id?: number) => {
    const req = request(app.getHttpServer()).get(path);
    return id ? req.set('Authorization', token(id)) : req;
  };
  const post = (path: string, id: number, body: object = {}) =>
    request(app.getHttpServer()).post(path).set('Authorization', token(id)).send(body);

  it('requires a login', async () => {
    await get('/api/members').expect(401);
  });

  it('lets admins and supervisors use the management API', async () => {
    await get('/api/members', 1).expect(200);
    await get('/api/members', 2).expect(200);
  });

  it('keeps the audit log for admins only', async () => {
    await get('/api/audit-log', 1).expect(200);
    await get('/api/audit-log', 2).expect(403);
  });

  it('allows only profile and change-password until a temporary password is replaced', async () => {
    await get('/api/members', 5).expect(403);
    const profile = await get('/api/auth/profile', 5).expect(200);
    expect(profile.body.mustChangePassword).toBe(true);
  });

  it('rejects tokens issued before a password reset', async () => {
    await get('/api/auth/profile').set('Authorization', token(6, 0)).expect(401);
    await get('/api/auth/profile').set('Authorization', token(6, 2)).expect(200);
  });

  it('signs in by phone in any format', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ phone: '0911 000 005', password: PASSWORD })
      .expect(200);
    expect(res.body.user.mustChangePassword).toBe(true);
    expect(res.body.user.role).toBe('supervisor');
  });

  it('signs in by email', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'ADMIN@gym.com', password: PASSWORD })
      .expect(200);
  });

  describe('accounts', () => {
    it('lets only admins create accounts', async () => {
      const body = { name: 'X', role: 'supervisor', phone: '0911000099', password: 'secret123' };
      await post('/api/accounts', 2, body).expect(403);
      const res = await post('/api/accounts', 1, body).expect(201);
      expect(res.body).toMatchObject({ role: 'supervisor', phone: '+251911000099', mustChangePassword: true });
    });

    it('refuses an account with no way to sign in, a bad role, or a duplicate', async () => {
      await post('/api/accounts', 1, { name: 'Y', role: 'supervisor', password: 'secret123' }).expect(400);
      await post('/api/accounts', 1, { name: 'Y', role: 'member', email: 'y@gym.com', password: 'secret123' }).expect(400);
      await post('/api/accounts', 1, { name: 'Y', role: 'admin', email: 'admin@gym.com', password: 'secret123' }).expect(409);
    });

    it('keeps the accounts list from supervisors unless granted', async () => {
      await get('/api/accounts/1', 2).expect(403); // accounts.view is not a supervisor default
    });

    it('lets a supervisor with permission reset other supervisors, never admins', async () => {
      overrides = [
        { id: 900, accountId: 2, permission: 'accounts.view', effect: 'grant' },
        { id: 901, accountId: 2, permission: 'accounts.reset_password', effect: 'grant' },
      ];
      await get('/api/accounts/1', 2).expect(404);
      await post('/api/accounts/1/reset-password', 2, { password: 'newpass123' }).expect(404);
      await post('/api/accounts/3/reset-password', 2, { password: 'newpass123' }).expect(200);
      overrides = [];
    });

    it('lets nobody reset their own password', async () => {
      await post('/api/accounts/1/reset-password', 1, { password: 'newpass123' }).expect(403);
    });

    it('does not let an admin demote themselves from the accounts page', async () => {
      await request(app.getHttpServer())
        .patch('/api/accounts/1')
        .set('Authorization', token(1))
        .send({ role: 'supervisor' })
        .expect(403);
    });

    it('lets an admin change a supervisor into an admin', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/accounts/3')
        .set('Authorization', token(1))
        .send({ role: 'admin' })
        .expect(200);
      expect(res.body.role).toBe('admin');
      await request(app.getHttpServer())
        .patch('/api/accounts/3')
        .set('Authorization', token(1))
        .send({ role: 'supervisor' })
        .expect(200);
    });
  });

  describe('permissions', () => {
    const put = (path: string, id: number, body: object) =>
      request(app.getHttpServer()).put(path).set('Authorization', token(id)).send(body);

    afterEach(() => {
      overrides = [];
    });

    it('returns the effective permissions with the profile', async () => {
      const admin = await get('/api/auth/profile', 1).expect(200);
      expect(admin.body.permissions).toContain('finance.view');
      const supervisor = await get('/api/auth/profile', 2).expect(200);
      expect(supervisor.body.permissions).toContain('members.view');
      expect(supervisor.body.permissions).not.toContain('finance.view');
    });

    it('keeps business figures out of the dashboard for supervisors', async () => {
      const admin = await get('/api/dashboard/stats', 1).expect(200);
      expect(admin.body.totalRevenue).toBe(99000);
      const supervisor = await get('/api/dashboard/stats', 2).expect(200);
      expect(supervisor.body.totalRevenue).toBeNull();
      expect(supervisor.body.totalMembers).toBeNull();
      expect(supervisor.body.attendanceToday).toBeDefined();
      await get('/api/dashboard/revenue', 2).expect(403);
    });

    it('keeps Analytics behind dashboard.business', async () => {
      const admin = await get('/api/dashboard/analytics?from=2026-11-01&to=2026-11-30', 1).expect(200);
      expect(admin.body.showContact).toBe(true);
      await get('/api/dashboard/analytics?from=2026-11-01&to=2026-11-30', 2).expect(403);
      await get('/api/dashboard/analytics/people?kind=new&from=2026-11-01&to=2026-11-30', 2).expect(403);
      await get('/api/dashboard/analytics/people?kind=new&from=2026-11-01&to=2026-11-30', 1).expect(200);
      await get('/api/dashboard/analytics/people?kind=everyone&from=2026-11-01&to=2026-11-30', 1).expect(400);
      await get('/api/dashboard/analytics/people?kind=new&from=2026-11-01&to=2026-11-30&plan=x', 1).expect(400);
    });

    it('applies a grant and a deny on the very next request', async () => {
      await get('/api/dashboard/revenue', 2).expect(403);
      await put('/api/accounts/2/permissions', 1, { overrides: { 'dashboard.business': 'grant' } }).expect(200);
      await get('/api/dashboard/revenue', 2).expect(200);

      await get('/api/members', 2).expect(200);
      await put('/api/accounts/2/permissions', 1, { overrides: { 'members.view': 'deny' } }).expect(200);
      await get('/api/members', 2).expect(403);
      await put('/api/accounts/2/permissions', 1, { overrides: { 'members.view': null } }).expect(200);
      await get('/api/members', 2).expect(200);
    });

    it('lets only admins manage permissions', async () => {
      await get('/api/accounts/3/permissions', 2).expect(403);
      await put('/api/accounts/3/permissions', 2, { overrides: {} }).expect(403);
      await get('/api/permissions/catalog', 2).expect(403);
      await get('/api/permissions/catalog', 1).expect(200);
    });

    it('refuses admin-only keys, admin targets, and unknown keys', async () => {
      await put('/api/accounts/2/permissions', 1, { overrides: { 'audit.view': 'grant' } }).expect(400);
      await put('/api/accounts/2/permissions', 1, { overrides: { 'nope.view': 'grant' } }).expect(400);
      await get('/api/accounts/1/permissions', 1).expect(400);
      expect(overrides).toHaveLength(0);
    });

    it('shows role default, override and effective per key', async () => {
      await put('/api/accounts/2/permissions', 1, { overrides: { 'sms.send': 'deny' } }).expect(200);
      const res = await get('/api/accounts/2/permissions', 1).expect(200);
      const row = res.body.permissions.find((p: any) => p.key === 'sms.send');
      expect(row).toMatchObject({ roleDefault: true, override: 'deny', effective: false, grantable: true });
      const audit = res.body.permissions.find((p: any) => p.key === 'audit.view');
      expect(audit).toMatchObject({ adminOnly: true, grantable: false, effective: false });
    });
  });
});
