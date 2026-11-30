'use client';

import RequireRole from '@/components/auth/RequireRole';

/** Needs finance.view (admins, or a supervisor an admin granted it); the API checks too. */
export default function TransactionsLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={['admin', 'supervisor']} permission="finance.view">
      {children}
    </RequireRole>
  );
}
