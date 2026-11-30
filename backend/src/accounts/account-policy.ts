import type { Role } from '../auth/roles';

interface Actor {
  id: number;
  role: Role;
}
interface Target {
  id: number;
  role: string;
}

/**
 * Roles a supervisor may see and reset (with the right permissions). Never admins:
 * a supervisor who could reset an admin could sign in as that admin.
 */
export const SUPERVISOR_MANAGES: Role[] = ['supervisor'];

/** Whether the actor may see this account in the accounts list. */
export function canView(actor: Actor, target: Target): boolean {
  if (actor.role === 'admin') return true;
  if (actor.role === 'supervisor')
    return (SUPERVISOR_MANAGES as string[]).includes(target.role);
  return false;
}

/**
 * Whether the actor may set a new temporary password on the target. Nobody resets
 * their own (they change it instead); admins reset anyone else, supervisors reset
 * other supervisors.
 */
export function canResetPassword(actor: Actor, target: Target): boolean {
  if (actor.id === target.id) return false;
  return canView(actor, target);
}

/** Activating and deactivating accounts is an admin action, never on oneself. */
export function canSetStatus(actor: Actor, target: Target): boolean {
  return actor.role === 'admin' && actor.id !== target.id;
}

/** Changing another account's details (name, email, phone, role) is an admin action; your own are on your profile. */
export function canEdit(actor: Actor, target: Target): boolean {
  return actor.role === 'admin' && actor.id !== target.id;
}
