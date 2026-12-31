/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument -- reads decorator metadata from dynamically required controllers */
import * as fs from 'fs';
import * as path from 'path';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { ApiKeyGuard } from './api-key.guard';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ROLES_KEY } from './roles';
import { PERMISSIONS_KEY, isPermissionKey, permissionDef } from './permissions';

/**
 * Every route must be deliberately reachable: desktop API key, @Public, a JWT route
 * with roles, or one of the known unauthenticated endpoints below. A new endpoint
 * that forgets its guard fails this test instead of shipping open.
 */
const KNOWN_UNAUTHENTICATED = new Set([
  'AppController.getHello',
  'AuthController.login',
  'SiteController.getCatalog',
  'PotentialCustomersController.register',
]);

function controllerFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return controllerFiles(full);
    return entry.name.endsWith('.controller.ts') ? [full] : [];
  });
}

interface RouteInfo {
  id: string;
  guards: unknown[];
  roles: string[] | undefined;
  permissions: string[] | undefined;
  isPublic: boolean;
}

function routes(): RouteInfo[] {
  const found: RouteInfo[] = [];
  for (const file of controllerFiles(path.join(__dirname, '..'))) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require(file);
    for (const exported of Object.values(mod)) {
      if (
        typeof exported !== 'function' ||
        Reflect.getMetadata(PATH_METADATA, exported) === undefined
      ) {
        continue;
      }
      const ctrl = exported as {
        name: string;
        prototype: Record<string, unknown>;
      };
      for (const key of Object.getOwnPropertyNames(ctrl.prototype)) {
        const handler = ctrl.prototype[key];
        if (key === 'constructor' || typeof handler !== 'function') continue;
        if (Reflect.getMetadata(PATH_METADATA, handler) === undefined) continue;
        found.push({
          id: `${ctrl.name}.${key}`,
          guards: [
            ...(Reflect.getMetadata(GUARDS_METADATA, ctrl) ?? []),
            ...(Reflect.getMetadata(GUARDS_METADATA, handler) ?? []),
          ],
          roles:
            Reflect.getMetadata(ROLES_KEY, handler) ??
            Reflect.getMetadata(ROLES_KEY, ctrl),
          permissions:
            Reflect.getMetadata(PERMISSIONS_KEY, handler) ??
            Reflect.getMetadata(PERMISSIONS_KEY, ctrl),
          isPublic: !!(
            Reflect.getMetadata(IS_PUBLIC_KEY, handler) ??
            Reflect.getMetadata(IS_PUBLIC_KEY, ctrl)
          ),
        });
      }
    }
  }
  return found;
}

describe('route access', () => {
  const all = routes();

  it('finds the controllers', () => {
    expect(all.length).toBeGreaterThan(50);
  });

  it.each(all.map((r) => [r.id, r] as const))(
    '%s is deliberately reachable',
    (_id, route) => {
      if (route.guards.includes(ApiKeyGuard)) return;
      if (route.guards.includes(JwtAuthGuard)) {
        if (route.isPublic) return;
        expect(route.guards).toContain(RolesGuard);
        expect(route.roles?.length).toBeGreaterThan(0);
        return;
      }
      expect(KNOWN_UNAUTHENTICATED).toContain(route.id);
    },
  );

  it('puts transactions and the revenue breakdown behind finance permissions', () => {
    const transactions = all.filter((x) => x.id.startsWith('TransactionsController.'));
    expect(transactions.length).toBeGreaterThan(0);
    for (const r of transactions) {
      expect(r.roles).toEqual(['admin', 'supervisor']);
      expect(r.permissions).toContain('finance.view');
    }
    const byMember = transactions.find((r) => r.id === 'TransactionsController.findByMember');
    expect(byMember?.permissions).toEqual(['finance.view', 'members.payments.view']);
    for (const id of [
      'DashboardController.getRevenue',
      'DashboardController.getMemberGrowth',
      'DashboardController.getAnalytics',
      'DashboardController.getAnalyticsPeople',
    ]) {
      expect(all.find((x) => x.id === id)?.permissions).toEqual(['dashboard.business']);
    }
  });

  it('puts inventory money behind its permission and stock behind inventory.view', () => {
    const money = ['InventoryController.sales', 'InventoryController.report'];
    for (const id of money) {
      expect(all.find((x) => x.id === id)?.permissions).toEqual(['inventory.money.view']);
    }
    const stock = all.filter((x) => x.id.startsWith('InventoryController.') && !money.includes(x.id));
    expect(stock.length).toBeGreaterThan(0);
    for (const r of stock) {
      expect(r.roles).toEqual(['admin', 'supervisor']);
      expect(r.permissions).toEqual(['inventory.view']);
    }
  });

  it('only names permissions that exist', () => {
    for (const r of all.filter((x) => x.permissions)) {
      for (const key of r.permissions!) expect(isPermissionKey(key)).toBe(true);
    }
  });

  it('keeps admin-only permissions on admin-only routes', () => {
    for (const r of all.filter((x) => x.permissions)) {
      if (r.permissions!.every((k) => permissionDef(k)?.adminOnly)) {
        expect(r.roles).toEqual(['admin']);
      }
    }
  });

  it('keeps permission management admin-only', () => {
    const routes = all.filter((x) => x.id.startsWith('AccountPermissionsController.'));
    expect(routes.length).toBe(3);
    for (const r of routes) {
      expect(r.roles).toEqual(['admin']);
      expect(r.permissions).toEqual(['accounts.permissions.manage']);
    }
  });

  it('keeps the audit log admin-only', () => {
    for (const r of all.filter((x) => x.id.startsWith('AuditLogController.'))) {
      expect(r.roles).toEqual(['admin']);
    }
  });

  it('only knows the admin and supervisor roles', () => {
    for (const r of all.filter((x) => x.roles)) {
      for (const role of r.roles!) expect(['admin', 'supervisor']).toContain(role);
    }
  });

  it('keeps payroll admin-only', () => {
    const payroll = all.filter((x) => x.id.startsWith('PayrollController.'));
    expect(payroll.length).toBe(5);
    for (const r of payroll) {
      expect(r.roles).toEqual(['admin']);
      expect(r.permissions).toEqual(['payroll.manage']);
    }
  });

  it('has no payslip, portal or online-payment routes', () => {
    expect(all.filter((r) => /^(Payslips|TrainerPortal|MemberPortal|OnlinePayments|PublicJoin|MyOnlinePayments)/.test(r.id))).toEqual([]);
  });

  it('lets only admins create, edit and (de)activate accounts', () => {
    for (const id of ['AccountsController.create', 'AccountsController.update', 'AccountsController.setStatus']) {
      expect(all.find((r) => r.id === id)?.roles).toEqual(['admin']);
    }
  });

  it('lets only admins and supervisors send notifications', () => {
    for (const id of ['NotificationsController.send', 'NotificationsController.audience']) {
      expect(all.find((r) => r.id === id)?.roles).toEqual(['admin', 'supervisor']);
    }
  });
});
