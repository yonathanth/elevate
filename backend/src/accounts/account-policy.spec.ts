import { canEdit, canResetPassword, canSetStatus, canView } from './account-policy';

const admin = { id: 1, role: 'admin' as const };
const supervisor = { id: 2, role: 'supervisor' as const };
const otherAdmin = { id: 5, role: 'admin' as const };
const otherSupervisor = { id: 6, role: 'supervisor' as const };

describe('account policy', () => {
  it('lets admins reset anyone but themselves', () => {
    for (const t of [otherAdmin, supervisor]) expect(canResetPassword(admin, t)).toBe(true);
    expect(canResetPassword(admin, admin)).toBe(false);
  });

  it('lets supervisors reset other supervisors, never admins or themselves', () => {
    expect(canResetPassword(supervisor, otherSupervisor)).toBe(true);
    expect(canResetPassword(supervisor, admin)).toBe(false);
    expect(canResetPassword(supervisor, supervisor)).toBe(false);
  });

  it('hides admins from supervisors', () => {
    expect(canView(supervisor, admin)).toBe(false);
    expect(canView(supervisor, otherSupervisor)).toBe(true);
    expect(canView(admin, otherAdmin)).toBe(true);
  });

  it('keeps status changes and edits with admins, never on themselves', () => {
    expect(canSetStatus(admin, supervisor)).toBe(true);
    expect(canSetStatus(admin, otherAdmin)).toBe(true);
    expect(canSetStatus(admin, admin)).toBe(false);
    expect(canEdit(admin, supervisor)).toBe(true);
    expect(canEdit(admin, admin)).toBe(false);
    for (const t of [otherSupervisor, admin]) {
      expect(canSetStatus(supervisor, t)).toBe(false);
      expect(canEdit(supervisor, t)).toBe(false);
    }
  });
});
