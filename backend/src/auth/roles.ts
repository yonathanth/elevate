import { SetMetadata } from '@nestjs/common';

/**
 * The only roles the management app knows. Every account is created by an admin on
 * the website; the desktop app never creates or changes accounts.
 *
 * - admin: full control.
 * - supervisor: sees and does only what their permissions allow (role defaults
 *   plus per-account grants and denies, see permissions.ts).
 */
export const ROLES = ['admin', 'supervisor'] as const;
export type Role = (typeof ROLES)[number];

/** Every management role. */
export const STAFF_ROLES: Role[] = ['admin', 'supervisor'];

export const ROLES_KEY = 'roles';
export const ALLOW_PASSWORD_CHANGE_PENDING_KEY = 'allowPasswordChangePending';

export function isRole(value: unknown): value is Role {
  return (
    typeof value === 'string' && (ROLES as readonly string[]).includes(value)
  );
}

/** Roles allowed on a handler or controller. A JWT route without this is denied. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/**
 * Lets an account that still has to replace its temporary password call this route
 * (profile, change-password). Every other route refuses it until the change is made.
 */
export const AllowPasswordChangePending = () =>
  SetMetadata(ALLOW_PASSWORD_CHANGE_PENDING_KEY, true);
