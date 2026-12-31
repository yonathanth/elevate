import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  ROLE_DEFAULTS,
  canOverride,
  effectivePermissions,
} from './permissions';
import { loadOverrides } from './permission-overrides';

describe('effectivePermissions', () => {
  it('gives admins everything, whatever the overrides say', () => {
    expect(
      effectivePermissions('admin', [{ permission: 'audit.view', effect: 'deny' }]),
    ).toEqual([...ALL_PERMISSIONS]);
  });

  it('starts supervisors from the role defaults', () => {
    expect(new Set(effectivePermissions('supervisor'))).toEqual(
      new Set(ROLE_DEFAULTS.supervisor),
    );
  });

  it('adds grants and removes denies', () => {
    const result = effectivePermissions('supervisor', [
      { permission: 'finance.view', effect: 'grant' },
      { permission: 'sms.send', effect: 'deny' },
    ]);
    expect(result).toContain('finance.view');
    expect(result).not.toContain('sms.send');
  });

  it('never grants an admin-only permission', () => {
    for (const key of ['audit.view', 'accounts.create', 'accounts.permissions.manage', 'finance.settings']) {
      expect(
        effectivePermissions('supervisor', [{ permission: key, effect: 'grant' }]),
      ).not.toContain(key);
    }
  });

  it('ignores unknown keys', () => {
    expect(
      effectivePermissions('supervisor', [{ permission: 'made.up', effect: 'grant' }]),
    ).not.toContain('made.up');
  });

  it('keeps payroll to admins', () => {
    expect(effectivePermissions('supervisor', [{ permission: 'payroll.manage', effect: 'grant' }])).not.toContain('payroll.manage');
    expect(effectivePermissions('admin')).toContain('payroll.manage');
  });

  it('keeps business figures and money away from supervisors by default', () => {
    for (const key of [
      'dashboard.business',
      'members.stats.view',
      'members.payments.view',
      'catalog.money.view',
      'staff.contact.view',
      'finance.view',
      'inventory.money.view',
      'accounts.view',
    ]) {
      expect(ROLE_DEFAULTS.supervisor).not.toContain(key);
    }
  });

  it('only lists real keys in role defaults', () => {
    for (const keys of Object.values(ROLE_DEFAULTS)) {
      for (const k of keys) expect(ALL_PERMISSIONS).toContain(k);
    }
  });

  it('lets an admin grant every non-admin-only permission to supervisors, and none of the others', () => {
    for (const p of PERMISSIONS) {
      expect(canOverride('supervisor', p.key)).toBe(!p.adminOnly);
      expect(canOverride('admin', p.key)).toBe(false);
    }
  });
});

describe('loadOverrides', () => {
  it('falls back to role defaults when the table is not there yet', async () => {
    const repo = {
      find: () =>
        Promise.reject(Object.assign(new Error('relation does not exist'), { code: '42P01' })),
    };
    await expect(loadOverrides(repo as never, 2)).resolves.toEqual([]);
  });

  it('does not hide other database errors', async () => {
    const repo = { find: () => Promise.reject(new Error('connection refused')) };
    await expect(loadOverrides(repo as never, 2)).rejects.toThrow('connection refused');
  });
});
