// Management roles. The backend enforces access; these only shape navigation and UI.
export type Role = 'admin' | 'supervisor';

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  supervisor: 'Supervisor',
};

/** Roles that use the management app (all of them). */
export const PANEL_ROLES: Role[] = ['admin', 'supervisor'];

/** Where each role lands after signing in. */
export function homeFor(role: Role | string | undefined): string {
  return role === 'admin' || role === 'supervisor' ? '/dashboard' : '/login';
}
