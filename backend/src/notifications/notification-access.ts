/**
 * Who sees which notifications.
 *
 * Desk notifications (no recipient) are about the gym and go to the management app:
 * admins and supervisors. Personal notifications have one recipient account.
 */

/** About the gym, shown to admins and supervisors. */
export const DESK_TYPES = [
  'payment',
  'package_changed',
  'start_date_changed',
  /** Daily: memberships ending in the next week */
  'expiring_summary',
] as const;

/** Addressed to one account. */
export const PERSONAL_TYPES = [
  /** Written by an admin or supervisor */
  'message',
] as const;

export const ALL_NOTIFICATION_TYPES: readonly string[] = [...DESK_TYPES, ...PERSONAL_TYPES];

/**
 * Notification types only admins receive. Payment alerts carry amounts, and money is
 * admin-only by default; supervisors get the other alerts.
 */
export const ADMIN_ONLY_NOTIFICATION_TYPES: readonly string[] = ['payment'];

const ROLE_TYPES: Record<string, readonly string[]> = {
  admin: [...DESK_TYPES, 'message'],
  supervisor: [...DESK_TYPES.filter((t) => !ADMIN_ONLY_NOTIFICATION_TYPES.includes(t)), 'message'],
};

/** The types an account with this role can receive. */
export function typesForRole(role: string): string[] {
  return [...(ROLE_TYPES[role] ?? [])];
}

/** Whether the role sees desk notifications (those without a recipient). */
export function seesDesk(role: string): boolean {
  return role === 'admin' || role === 'supervisor';
}

/** Types hidden from an account with this role. */
export function hiddenNotificationTypes(role: string): string[] {
  const allowed = typesForRole(role);
  return ALL_NOTIFICATION_TYPES.filter((t) => !allowed.includes(t));
}
