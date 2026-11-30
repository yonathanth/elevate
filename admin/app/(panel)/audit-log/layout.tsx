'use client';

import RequireRole from '@/components/auth/RequireRole';

/** Admins only; the API refuses supervisors too. */
export default function AuditLogLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={['admin']}>
      {children}
    </RequireRole>
  );
}
