import type { Metadata } from 'next';
import AuthFrame from '@/components/brand/AuthFrame';
import LoginPage from './login/page';

export const metadata: Metadata = { title: 'Sign in' };

/** The management app opens on sign-in; signed-in users go straight to the dashboard. */
export default function Home() {
  return (
    <AuthFrame>
      <LoginPage />
    </AuthFrame>
  );
}
