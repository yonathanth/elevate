'use client';

import { useCallback, useEffect, useState, FormEvent } from 'react';
import Link from 'next/link';
import DataTable, { Column, Pagination } from '@/components/admin/DataTable';
import { useAuth } from '@/contexts/AuthContext';
import { accountsApi, Account, AccountInput, ApiError } from '@/lib/api';
import { ROLE_LABELS, Role } from '@/lib/roles';
import Icon from '@/components/ui/Icon';
import { GYM_TZ } from '@/lib/dates';

const MIN_PASSWORD = 8;

const inputClass =
  'h-10 px-3 bg-surface-dark-lighter border border-surface-dark-lighter rounded-lg text-white text-sm placeholder:text-white/40 focus:outline-none focus:border-primary/50 transition-colors';

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-GB', {
    timeZone: GYM_TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function errorText(err: unknown, fallback: string) {
  return err instanceof ApiError || err instanceof Error ? err.message : fallback;
}

/**
 * Management logins. Only admins create accounts (admins or supervisors), edit them,
 * turn them on and off, and set a supervisor's permissions. A supervisor granted the
 * permission can see other supervisors and set a new temporary password for them.
 * The API enforces all of this.
 */
export default function AccountsPage() {
  const { user, can } = useAuth();
  const isAdmin = user?.role === 'admin' && can('accounts.create');

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [role, setRole] = useState<Role | ''>('');
  const [status, setStatus] = useState<'' | 'active' | 'inactive'>('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [resetting, setResetting] = useState<Account | null>(null);

  const fetchAccounts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await accountsApi.list({
        page,
        limit: 20,
        role: role || undefined,
        status: status || undefined,
        search: search || undefined,
      });
      setAccounts(res.data);
      setTotal(res.total);
      setTotalPages(Math.max(1, res.totalPages));
    } catch (err) {
      setError(errorText(err, 'Failed to load accounts'));
      setAccounts([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, role, status, search]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const replace = (updated: Account) => setAccounts((list) => list.map((a) => (a.id === updated.id ? updated : a)));

  const toggleStatus = async (account: Account) => {
    setBusyId(account.id);
    setError(null);
    try {
      replace(await accountsApi.setStatus(account.id, !account.isActive));
    } catch (err) {
      setError(errorText(err, 'Could not change status'));
    } finally {
      setBusyId(null);
    }
  };

  const columns: Column<Account>[] = [
    {
      key: 'name',
      header: 'Account',
      render: (a) => (
        <div>
          <p className="text-white font-medium">
            {a.name}
            {a.id === user?.id && <span className="ml-2 text-xs text-white/40">(you)</span>}
          </p>
          <p className="text-white/40 text-xs">{[a.email, a.phone].filter(Boolean).join(' · ') || '—'}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (a) => (
        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
            a.role === 'admin' ? 'bg-primary/15 text-primary' : 'bg-white/5 text-white/70'
          }`}
        >
          {ROLE_LABELS[a.role] ?? a.role}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) => (
        <div className="flex flex-col gap-1">
          <span className={`text-sm ${a.isActive ? 'text-emerald-400' : 'text-red-400'}`}>
            {a.isActive ? 'Active' : 'Deactivated'}
          </span>
          {a.mustChangePassword && <span className="text-xs text-orange-400">Temporary password</span>}
          {a.lockedUntil && <span className="text-xs text-red-400">Locked until {formatDate(a.lockedUntil)}</span>}
        </div>
      ),
    },
    {
      key: 'lastLogin',
      header: 'Last sign-in',
      render: (a) => <span className="text-white/60 text-sm">{formatDate(a.lastLoginAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (a) => (
        <div className="flex flex-wrap justify-end gap-x-4 gap-y-1">
          {a.canEdit && (
            <button type="button" onClick={() => setEditing(a)} className="text-primary hover:text-primary/80 text-sm font-medium">
              Edit
            </button>
          )}
          {a.canManagePermissions && (
            <Link href={`/accounts/${a.id}/permissions`} className="text-primary hover:text-primary/80 text-sm font-medium">
              Permissions
            </Link>
          )}
          {a.canResetPassword && (
            <button
              type="button"
              disabled={busyId === a.id}
              onClick={() => setResetting(a)}
              className="text-primary hover:text-primary/80 text-sm font-medium disabled:opacity-50"
            >
              Reset password
            </button>
          )}
          {a.canSetStatus && (
            <button
              type="button"
              disabled={busyId === a.id}
              onClick={() => toggleStatus(a)}
              className={`text-sm font-medium disabled:opacity-50 ${
                a.isActive ? 'text-red-400 hover:text-red-300' : 'text-emerald-400 hover:text-emerald-300'
              }`}
            >
              {a.isActive ? 'Deactivate' : 'Activate'}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-white text-2xl font-bold">Accounts</h1>
          <p className="text-white/60 mt-1">
            {isAdmin
              ? 'Everyone who can sign in to manage the gym. Admins have full control; supervisors see what their permissions allow.'
              : 'Supervisor logins. Set a new temporary password when someone forgets theirs.'}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowCreate(true)}
            className="h-10 px-5 bg-primary text-black font-medium rounded-lg transition-colors inline-flex items-center gap-2"
          >
            <Icon name="person_add" className="text-lg" />
            New account
          </button>
        )}
      </div>

      {notice && (
        <div className="flex items-start justify-between gap-4 p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-sm">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-emerald-300/70 hover:text-emerald-200" aria-label="Dismiss">
            <Icon name="close" className="text-lg" />
          </button>
        </div>
      )}
      {error && (
        <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 text-sm" role="alert">
          {error}
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-3">
        <form
          className="flex-1 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
        >
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search name, phone or email"
            className={`${inputClass} flex-1`}
          />
          <button type="submit" className="h-10 px-4 bg-surface-dark-lighter text-white/80 rounded-lg hover:text-white">
            Search
          </button>
        </form>
        {isAdmin && (
          <select
            value={role}
            onChange={(e) => {
              setPage(1);
              setRole(e.target.value as Role | '');
            }}
            className={inputClass}
          >
            <option value="">All roles</option>
            <option value="admin">Admins</option>
            <option value="supervisor">Supervisors</option>
          </select>
        )}
        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value as '' | 'active' | 'inactive');
          }}
          className={inputClass}
        >
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
        </select>
      </div>

      <DataTable columns={columns} data={accounts} keyExtractor={(a) => a.id} isLoading={isLoading} emptyMessage="No accounts match" />
      <div className="flex items-center justify-between">
        <p className="text-white/40 text-sm">{total} accounts</p>
        {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />}
      </div>

      {showCreate && (
        <AccountModal
          onClose={() => setShowCreate(false)}
          onSaved={(a) => {
            setShowCreate(false);
            setNotice(
              `${a.name} can now sign in with ${a.email ?? a.phone}. Give them the password you set; they will choose their own at first sign-in.`,
            );
            fetchAccounts();
          }}
        />
      )}
      {editing && (
        <AccountModal
          account={editing}
          onClose={() => setEditing(null)}
          onSaved={(a) => {
            setEditing(null);
            replace(a);
            setNotice(`Saved ${a.name}.`);
          }}
        />
      )}
      {resetting && (
        <ResetPasswordModal
          account={resetting}
          onClose={() => setResetting(null)}
          onDone={(a) => {
            setResetting(null);
            replace(a);
            setNotice(`${a.name} is signed out everywhere and must choose a new password at their next sign-in.`);
          }}
        />
      )}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0c100c] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <h2 className="text-white text-lg font-bold mb-4">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  ...props
}: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="block text-white/60 text-xs mb-1">{label}</span>
      <input {...props} className={`${inputClass} w-full`} />
      {hint && <span className="mt-1 block text-white/40 text-xs">{hint}</span>}
    </label>
  );
}

/** Create a new account, or edit one (no password here: use Reset password). */
function AccountModal({
  account,
  onClose,
  onSaved,
}: {
  account?: Account;
  onClose: () => void;
  onSaved: (a: Account) => void;
}) {
  const [form, setForm] = useState({
    name: account?.name ?? '',
    role: (account?.role ?? 'supervisor') as Role,
    email: account?.email ?? '',
    phone: account?.phone ?? '',
    password: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [key]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.email.trim() && !form.phone.trim()) {
      setError('Give the account an email or a phone number to sign in with.');
      return;
    }
    setSaving(true);
    try {
      if (account) {
        onSaved(
          await accountsApi.update(account.id, {
            name: form.name.trim(),
            role: form.role,
            email: form.email.trim(),
            phone: form.phone.trim(),
          }),
        );
      } else {
        const input: AccountInput = {
          name: form.name.trim(),
          role: form.role,
          password: form.password,
          ...(form.email.trim() ? { email: form.email.trim() } : {}),
          ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
        };
        onSaved(await accountsApi.create(input));
      }
    } catch (err) {
      setError(errorText(err, account ? 'Could not save the account' : 'Could not create the account'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={account ? `Edit ${account.name}` : 'New account'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Full name" required maxLength={255} value={form.name} onChange={set('name')} />
        <label className="block">
          <span className="block text-white/60 text-xs mb-1">Role</span>
          <select value={form.role} onChange={set('role')} className={`${inputClass} w-full`}>
            <option value="supervisor">Supervisor: sees what their permissions allow</option>
            <option value="admin">Admin: full control</option>
          </select>
        </label>
        <Field label="Email" type="email" autoComplete="off" placeholder="name@elevategym.com" value={form.email} onChange={set('email')} />
        <Field
          label="Phone number"
          inputMode="tel"
          placeholder="09XX XXX XXX"
          value={form.phone}
          onChange={set('phone')}
          hint="They sign in with the email or the phone number. At least one is needed."
        />
        {!account && (
          <Field
            label="Initial password"
            type="password"
            required
            minLength={MIN_PASSWORD}
            autoComplete="new-password"
            value={form.password}
            onChange={set('password')}
            hint={`At least ${MIN_PASSWORD} characters. They must change it at their first sign-in.`}
          />
        )}
        {error && (
          <p className="text-red-400 text-sm" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="h-10 px-4 bg-surface-dark-lighter text-white/60 rounded-lg hover:text-white">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="h-10 px-5 bg-primary text-black font-medium rounded-lg disabled:opacity-50">
            {saving ? 'Saving…' : account ? 'Save' : 'Create account'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPasswordModal({
  account,
  onClose,
  onDone,
}: {
  account: Account;
  onClose: () => void;
  onDone: (a: Account) => void;
}) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      onDone(await accountsApi.resetPassword(account.id, password));
    } catch (err) {
      setError(errorText(err, 'Reset failed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Set a new temporary password" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-white/70 text-sm">
          <span className="text-white font-medium">{account.name}</span> is signed out everywhere and must choose their own
          password at their next sign-in. Tell them this one in person.
        </p>
        <Field
          label="Temporary password"
          type="password"
          required
          minLength={MIN_PASSWORD}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p className="text-red-400 text-sm" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="h-10 px-4 bg-surface-dark-lighter text-white/60 rounded-lg hover:text-white">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="h-10 px-5 bg-primary text-black font-medium rounded-lg disabled:opacity-50">
            {saving ? 'Saving…' : 'Set password'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
