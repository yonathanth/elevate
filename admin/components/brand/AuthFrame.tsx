import type { ReactNode } from 'react';

/** Full-page screens outside the panel (sign-in, change password, errors). */
export default function AuthFrame({ children }: { children: ReactNode }) {
  return <div className="elevate-frame">{children}</div>;
}
