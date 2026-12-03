'use client';

import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowUpRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import AuthShell from './AuthShell';
import PasswordField from './PasswordField';

/** Management sign-in: email or phone number. Accounts are created by an admin. */
export default function LoginForm() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login } = useAuth();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    setError('');
    setIsSubmitting(true);
    try {
      // Signing in updates the shared session; the login page then takes the user on.
      // Navigating from here too raced that redirect and could leave both cancelled.
      await login(identifier, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell fullscreen title={<>Welcome <em>back.</em></>} description="Sign in to manage Elevate Gym. Accounts are created by an admin.">
      <form className="ta-form" onSubmit={handleSubmit} aria-label="Sign in" aria-busy={isSubmitting}>
        {error && <div id="login-error" className="ta-alert" role="alert"><AlertCircle size={17} aria-hidden="true" /><span>{error}</span></div>}
        <div className="ta-field">
          <label htmlFor="identifier">Email or phone number</label>
          <input id="identifier" name="identifier" type="text" value={identifier} onChange={(event) => setIdentifier(event.target.value)} required autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="you@elevateplc.com or 09…" aria-describedby={error ? 'login-error' : undefined} />
        </div>
        <PasswordField id="password" name="password" label="Password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" placeholder="Enter your password" aria-describedby={error ? 'login-error' : undefined} />
        <button type="submit" disabled={isSubmitting} className="ta-primary">
          {isSubmitting ? <><span className="ta-spinner" aria-hidden="true" />Signing in…</> : <>Sign in<ArrowUpRight size={19} aria-hidden="true" /></>}
        </button>
      </form>
      <div className="ta-help"><strong>Forgot your password?</strong><p>Ask an admin to set a new temporary password for you.</p></div>
    </AuthShell>
  );
}
