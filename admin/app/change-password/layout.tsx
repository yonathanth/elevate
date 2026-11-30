import type { Metadata, Viewport } from 'next';
import AuthFrame from '@/components/brand/AuthFrame';

export const metadata: Metadata = {
  title: 'Change password',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#070907' };

export default function ChangePasswordLayout({ children }: { children: React.ReactNode }) {
  return <AuthFrame>{children}</AuthFrame>;
}
