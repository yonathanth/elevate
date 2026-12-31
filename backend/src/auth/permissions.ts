import { SetMetadata } from '@nestjs/common';
import type { Role } from './roles';

/**
 * What a website account may see and do, finer than its role.
 *
 * The role still fences each route; permissions then decide, within that fence, which screens, actions and sensitive
 * fields an account gets. Each role has defaults; an admin can grant or deny single
 * permissions per account. Admins always hold every permission, so nobody can lock
 * the gym out of its own panel.
 *
 * Website-only: the desktop app keeps its own permissions and nothing here is synced.
 */

export type PermissionAction =
  'view' | 'create' | 'edit' | 'delete' | 'approve' | 'manage';

export interface PermissionDef {
  key: string;
  label: string;
  area: string;
  action: PermissionAction;
  /** Admin-only and never grantable to anyone else. */
  adminOnly?: boolean;
  /** Roles an admin may grant this to (ignored when adminOnly). */
  grantableTo: Role[];
}

const SUPERVISOR: Role[] = ['supervisor'];

export const PERMISSIONS: readonly PermissionDef[] = [
  {
    key: 'dashboard.operational',
    area: 'Dashboard',
    action: 'view',
    label: "Operational dashboard (active members, today's check-ins)",
    grantableTo: SUPERVISOR,
  },
  {
    key: 'dashboard.business',
    area: 'Dashboard',
    action: 'view',
    label: 'Business figures and Analytics (total members, growth, revenue)',
    grantableTo: SUPERVISOR,
  },

  {
    key: 'members.view',
    area: 'Members',
    action: 'view',
    label: 'Member list, details, history and attendance',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'members.stats.view',
    area: 'Members',
    action: 'view',
    label: 'Member count totals',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'members.contact.view',
    area: 'Members',
    action: 'view',
    label: 'Member phone, email and emergency contact',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'members.health.view',
    area: 'Members',
    action: 'view',
    label: 'Member health records',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'members.payments.view',
    area: 'Members',
    action: 'view',
    label: 'Member payment history',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'members.progress.edit',
    area: 'Members',
    action: 'edit',
    label: 'Set member goals and training schedules',
    grantableTo: SUPERVISOR,
  },

  {
    key: 'services.view',
    area: 'Services',
    action: 'view',
    label: 'Services and catalog (managed on the desktop app)',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'catalog.money.view',
    area: 'Services',
    action: 'view',
    label: 'Drop-in amounts paid, add-on subscriptions, discount usage',
    grantableTo: SUPERVISOR,
  },

  {
    key: 'attendance.view',
    area: 'Attendance',
    action: 'view',
    label: 'Member attendance',
    grantableTo: SUPERVISOR,
  },

  {
    key: 'staff.view',
    area: 'Staff',
    action: 'view',
    label: 'Staff list, attendance and schedule',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'staff.contact.view',
    area: 'Staff',
    action: 'view',
    label: 'Staff phone numbers',
    grantableTo: SUPERVISOR,
  },

  {
    key: 'prospects.view',
    area: 'Prospects',
    action: 'view',
    label: 'Potential customers',
    grantableTo: SUPERVISOR,
  },

  {
    key: 'finance.view',
    area: 'Finance',
    action: 'view',
    label: 'Transactions and financial totals',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'finance.export',
    area: 'Finance',
    action: 'manage',
    label: 'Export transactions',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'finance.settings',
    area: 'Finance',
    action: 'manage',
    label: 'Finance start date',
    adminOnly: true,
    grantableTo: [],
  },


  {
    key: 'payroll.manage',
    area: 'Payroll',
    action: 'manage',
    label: 'Staff pay and payouts',
    adminOnly: true,
    grantableTo: [],
  },

  {
    key: 'inventory.view',
    area: 'Inventory',
    action: 'view',
    label: 'Stock, holders, handovers and assets',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'inventory.money.view',
    area: 'Inventory',
    action: 'view',
    label: 'Inventory money, sales and reports',
    grantableTo: SUPERVISOR,
  },

  {
    key: 'accounts.view',
    area: 'Accounts',
    action: 'view',
    label: 'Management accounts (supervisors)',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'accounts.reset_password',
    area: 'Accounts',
    action: 'edit',
    label: 'Reset supervisor passwords',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'accounts.create',
    area: 'Accounts',
    action: 'create',
    label: 'Create admin and supervisor accounts',
    adminOnly: true,
    grantableTo: [],
  },
  {
    key: 'accounts.status',
    area: 'Accounts',
    action: 'manage',
    label: 'Activate and deactivate accounts',
    adminOnly: true,
    grantableTo: [],
  },
  {
    key: 'accounts.permissions.manage',
    area: 'Accounts',
    action: 'manage',
    label: 'Manage permissions',
    adminOnly: true,
    grantableTo: [],
  },

  {
    key: 'sms.send',
    area: 'Messaging',
    action: 'create',
    label: 'Send SMS to a member',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'sms.bulk',
    area: 'Messaging',
    action: 'create',
    label: 'Bulk SMS and outreach',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'sms.history.view',
    area: 'Messaging',
    action: 'view',
    label: 'SMS history and templates',
    grantableTo: SUPERVISOR,
  },
  {
    key: 'notifications.send',
    area: 'Messaging',
    action: 'create',
    label: 'Send notifications',
    grantableTo: SUPERVISOR,
  },

  {
    key: 'audit.view',
    area: 'Audit',
    action: 'view',
    label: 'Audit log',
    adminOnly: true,
    grantableTo: [],
  },
];

export type PermissionKey = string;

const BY_KEY = new Map(PERMISSIONS.map((p) => [p.key, p]));
export const ALL_PERMISSIONS: readonly string[] = PERMISSIONS.map((p) => p.key);

export function isPermissionKey(value: unknown): value is PermissionKey {
  return typeof value === 'string' && BY_KEY.has(value);
}

export function permissionDef(key: string): PermissionDef | undefined {
  return BY_KEY.get(key);
}

/** Defaults per role. Admin holds everything; a supervisor starts with these. */
export const ROLE_DEFAULTS: Record<Role, readonly string[]> = {
  admin: ALL_PERMISSIONS,
  supervisor: [
    'dashboard.operational',
    'members.view',
    'members.contact.view',
    'members.health.view',
    'members.progress.edit',
    'services.view',
    'attendance.view',
    'staff.view',
    'prospects.view',
    'inventory.view',
    'sms.send',
    'sms.history.view',
    'notifications.send',
  ],
};

export type PermissionEffect = 'grant' | 'deny';
export interface PermissionOverride {
  permission: string;
  effect: string;
}

/** Whether an admin may set an override for this key on an account with this role. */
export function canOverride(role: Role, key: string): boolean {
  const def = BY_KEY.get(key);
  return !!def && !def.adminOnly && def.grantableTo.includes(role);
}

/**
 * Role defaults, plus grants, minus denies. Overrides the role can't carry (unknown,
 * admin-only, or not grantable to that role) are ignored, so a stale row can never
 * widen access.
 */
export function effectivePermissions(
  role: Role,
  overrides: readonly PermissionOverride[] = [],
): string[] {
  if (role === 'admin') return [...ALL_PERMISSIONS];
  const result = new Set(ROLE_DEFAULTS[role]);
  for (const o of overrides) {
    if (!canOverride(role, o.permission)) continue;
    if (o.effect === 'grant') result.add(o.permission);
    else if (o.effect === 'deny') result.delete(o.permission);
  }
  return ALL_PERMISSIONS.filter((k) => result.has(k));
}

export const PERMISSIONS_KEY = 'permissions';

/**
 * Requires at least one of these permissions, on top of the route's roles. Checked
 * by RolesGuard, so it only works on routes that already use @Auth.
 */
export const RequirePermission = (...keys: PermissionKey[]) =>
  SetMetadata(PERMISSIONS_KEY, keys);

/** True when the signed-in account holds the permission. */
export function can(
  user: { permissions?: readonly string[] } | undefined,
  key: PermissionKey,
): boolean {
  return !!user?.permissions?.includes(key);
}
