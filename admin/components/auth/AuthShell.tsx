import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import { WEBSITE_URL } from '@/lib/site';
import './auth.css';

interface AuthShellProps {
  eyebrow?: string;
  title: ReactNode;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  fullscreen?: boolean;
}

export default function AuthShell({ eyebrow, title, description, children, footer, fullscreen = false }: AuthShellProps) {
  return (
    <div className={`elevate-auth${fullscreen ? ' elevate-auth--fullscreen' : ''}`}>
      {!fullscreen && (
        <header className="ta-header">
          <BrandLogo tag="Management" />
          <a className="ta-back" href={WEBSITE_URL}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to website</span>
          </a>
        </header>
      )}
      <main className="ta-layout">
        <section className="ta-workspace" aria-labelledby="auth-heading">
          <div className="ta-form-content">
            {fullscreen && (
              <span className="ta-inline-brand">
                <BrandLogo tag="Management" />
              </span>
            )}
            {eyebrow && <span className="ta-eyebrow">{eyebrow}</span>}
            <h1 id="auth-heading">{title}</h1>
            <p className="ta-description">{description}</p>
            {children}
            {footer && <div className="ta-form-footer">{footer}</div>}
          </div>
        </section>
      </main>
      {!fullscreen && (
        <footer className="ta-footer">
          <span>Elevate Gym</span>
          <span>The biggest gym in Ethiopia &amp; East Africa</span>
        </footer>
      )}
    </div>
  );
}
