import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import AuthFrame from '@/components/brand/AuthFrame';
import AuthShell from '@/components/auth/AuthShell';

export default function NotFound() {
  return (
    <AuthFrame>
      <AuthShell eyebrow="404 · Page not found" title={<>A little<br /><em>off track.</em></>} description="This page may have moved, or the link might be a little off.">
        <div className="ta-state-actions"><Link className="ta-primary" href="/dashboard">Back to the dashboard<ArrowUpRight size={19} aria-hidden="true" /></Link></div>
      </AuthShell>
    </AuthFrame>
  );
}
