'use client';

import RequireRole from '@/components/auth/RequireRole';

/** Business figures: needs dashboard.business. The API enforces the same on every call. */
export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={['admin', 'supervisor']} permission="dashboard.business">
      {children}
    </RequireRole>
  );
}
