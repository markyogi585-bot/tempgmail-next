'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { LogOut, Mail, Moon, Plus, RefreshCw, Shield, Sun, Trash2, Upload } from 'lucide-react';

interface AccountRow {
  id: string;
  email: string;
  status: string;
  paused: boolean;
  lastError: string | null;
  activeAliases: number;
}

interface SessionRow {
  alias: string;
  type: string;
  expiresIn: number;
}

interface Stats {
  accounts: number;
  connected: number;
  paused: number;
  activeAliases: number;
  backend: string;
}

const THEME_KEY = 'tempgmail.theme';

export default function AdminPage() {
  const [dark, setDark] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [password, setPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');

  const [stats, setStats] = useState<Stats>({ accounts: 0, connected: 0, paused: 0, activeAliases: 0, backend: 'supabase' });
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  const [addEmail, setAddEmail] = useState('');
  const [addPass, setAddPass] = useState('');
  const [addStatus, setAddStatus] = useState('');

  const [bulkText, setBulkText] = useState('');
  const [importStatus, setImportStatus] = useState('');

  useEffect(() => {
    const isDark = localStorage.getItem(THEME_KEY) === 'dark';
    setDark(isDark);
    document.documentElement.classList.toggle('dark', isDark);
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
  };

  const loadDashboard = useCallback(async () => {
    const [sRes, aRes, sessRes] = await Promise.all([
      fetch('/api/admin/stats'),
      fetch('/api/admin/accounts'),
      fetch('/api/admin/sessions'),
    ]);
    if (sRes.ok) setStats(await sRes.json());
    if (aRes.ok) setAccounts((await aRes.json()).accounts || []);
    if (sessRes.ok) setSessions((await sessRes.json()).sessions || []);
  }, []);

  useEffect(() => {
    fetch('/api/admin/me')
      .then((r) => r.json())
      .then((d) => {
        if (d.loggedIn) {
          setLoggedIn(true);
          loadDashboard();
        }
      })
      .catch(() => {});
  }, [loadDashboard]);

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setLoginErr('');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLoginErr(data.error || 'Login failed');
      return;
    }
    setLoggedIn(true);
    setPassword('');
    await loadDashboard();
  }

  async function onLogout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    setLoggedIn(false);
  }

  async function onAddAccount(e: FormEvent) {
    e.preventDefault();
    setAddStatus('Adding & testing IMAP...');
    const res = await fetch('/api/admin/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: addEmail, password: addPass }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setAddStatus(data.error || 'Failed');
      return;
    }
    setAddStatus(data.created ? 'Account added.' : 'Account already exists.');
    setAddEmail('');
    setAddPass('');
    await loadDashboard();
  }

  async function onBulkImport() {
    setImportStatus('Importing...');
    const res = await fetch('/api/admin/accounts/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: bulkText }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setImportStatus(data.error || 'Import failed');
      return;
    }
    setImportStatus(`Created: ${data.created}, Skipped: ${data.skipped}, Invalid: ${data.invalid?.length || 0}`);
    if (data.created > 0) setBulkText('');
    await loadDashboard();
  }

  async function accountAction(id: string, act: 'test' | 'pause' | 'resume' | 'delete') {
    const url = act === 'delete' ? `/api/admin/accounts/${id}` : `/api/admin/accounts/${id}/${act}`;
    await fetch(url, { method: act === 'delete' ? 'DELETE' : 'POST' });
    await loadDashboard();
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] transition-colors duration-150">
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">
        <header className="mb-8 flex items-center justify-between border-b border-[var(--border)] pb-4">
          <Link href="/" className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white">
              <Shield className="h-5 w-5" />
            </span>
            <span>TempGmail Admin</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-semibold hover:bg-[var(--muted)]"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span className="hidden sm:inline">{dark ? 'Light' : 'Dark'}</span>
            </button>
            <Link
              href="/"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-semibold hover:bg-[var(--muted)]"
            >
              <Mail className="h-4 w-4" />
              Inbox
            </Link>
            {loggedIn && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-semibold text-red-600 hover:bg-red-500/10"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            )}
          </div>
        </header>

        {!loggedIn ? (
          <section className="mx-auto mt-16 max-w-md rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-sm">
            <h1 className="mb-4 text-lg font-bold">Admin Sign In</h1>
            <form onSubmit={onLogin} className="space-y-4">
              <div>
                <label htmlFor="pw" className="mb-1.5 block text-xs font-semibold text-[var(--muted-fg)]">
                  Admin Password
                </label>
                <input
                  id="pw"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  required
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                className="h-11 w-full cursor-pointer rounded-xl bg-blue-600 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                Sign In
              </button>
              {loginErr && <p className="text-sm font-medium text-red-500">{loginErr}</p>}
            </form>
          </section>
        ) : (
          <main className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
                <div className="text-2xl font-extrabold">{stats.accounts}</div>
                <div className="text-xs text-[var(--muted-fg)]">Total Accounts ({stats.backend})</div>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
                <div className="text-2xl font-extrabold text-emerald-600">{stats.connected}</div>
                <div className="text-xs text-[var(--muted-fg)]">Connected</div>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
                <div className="text-2xl font-extrabold text-amber-600">{stats.paused}</div>
                <div className="text-xs text-[var(--muted-fg)]">Paused</div>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
                <div className="text-2xl font-extrabold text-blue-600">{stats.activeAliases}</div>
                <div className="text-xs text-[var(--muted-fg)]">Active Aliases</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
              <div className="space-y-6">
                <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm">
                  <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
                    <Plus className="h-4 w-4 text-blue-600" />
                    Add Gmail Account
                  </h2>
                  <form onSubmit={onAddAccount} className="space-y-3">
                    <div>
                      <label htmlFor="addEmail" className="mb-1 block text-xs font-semibold text-[var(--muted-fg)]">
                        Gmail Address
                      </label>
                      <input
                        id="addEmail"
                        type="email"
                        value={addEmail}
                        onChange={(e) => setAddEmail(e.target.value)}
                        placeholder="example@gmail.com"
                        required
                        className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label htmlFor="addPass" className="mb-1 block text-xs font-semibold text-[var(--muted-fg)]">
                        16-Letter App Password
                      </label>
                      <input
                        id="addPass"
                        type="text"
                        value={addPass}
                        onChange={(e) => setAddPass(e.target.value)}
                        placeholder="abcd efgh ijkl mnop"
                        required
                        className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-blue-600"
                      />
                    </div>
                    <button
                      type="submit"
                      className="h-11 w-full cursor-pointer rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                      Add Account
                    </button>
                    {addStatus && <p className="text-xs text-[var(--muted-fg)]">{addStatus}</p>}
                  </form>
                </section>

                <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm">
                  <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
                    <Upload className="h-4 w-4 text-blue-600" />
                    Bulk Import
                  </h2>
                  <textarea
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={'user1@gmail.com:abcdefghijklmnop\nuser2@gmail.com:abcdefghijklmnop'}
                    className="font-mono-code mb-3 h-28 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs outline-none focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={onBulkImport}
                    className="h-10 w-full cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm font-semibold hover:bg-[var(--muted)]"
                  >
                    Import Pool
                  </button>
                  {importStatus && <p className="mt-2 text-xs text-[var(--muted-fg)]">{importStatus}</p>}
                </section>
              </div>

              <div className="space-y-6">
                <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-base font-bold">Gmail Pool</h2>
                    <button
                      type="button"
                      onClick={loadDashboard}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold hover:bg-[var(--muted)]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Refresh
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--muted-fg)]">
                          <th className="py-2.5 pr-3">Email</th>
                          <th className="py-2.5 pr-3">Status</th>
                          <th className="py-2.5 pr-3">Aliases</th>
                          <th className="py-2.5">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {accounts.map((acc) => (
                          <tr key={acc.id} className="border-b border-[var(--border)] last:border-0">
                            <td className="py-3 pr-3">
                              <div className="font-mono-code text-xs font-semibold">{acc.email}</div>
                              {acc.lastError && <div className="text-xs text-red-500">{acc.lastError}</div>}
                            </td>
                            <td className="py-3 pr-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  acc.status === 'connected'
                                    ? 'bg-emerald-500/15 text-emerald-600'
                                    : acc.status === 'paused' || acc.status === 'connecting' || acc.status === 'pending'
                                      ? 'bg-amber-500/15 text-amber-600'
                                      : 'bg-red-500/15 text-red-600'
                                }`}
                              >
                                {acc.status}
                              </span>
                            </td>
                            <td className="py-3 pr-3">{acc.activeAliases}</td>
                            <td className="py-3">
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => accountAction(acc.id, 'test')}
                                  className="h-8 cursor-pointer rounded-lg border border-[var(--border)] px-2.5 text-xs font-semibold hover:bg-[var(--muted)]"
                                >
                                  Test
                                </button>
                                <button
                                  type="button"
                                  onClick={() => accountAction(acc.id, acc.paused ? 'resume' : 'pause')}
                                  className="h-8 cursor-pointer rounded-lg border border-[var(--border)] px-2.5 text-xs font-semibold hover:bg-[var(--muted)]"
                                >
                                  {acc.paused ? 'Resume' : 'Pause'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => accountAction(acc.id, 'delete')}
                                  className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-[var(--border)] px-2.5 text-xs font-semibold text-red-600 hover:bg-red-500/10"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm">
                  <h2 className="mb-3 text-base font-bold">Active Guest Sessions</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--muted-fg)]">
                          <th className="py-2 pr-3">Alias</th>
                          <th className="py-2 pr-3">Mode</th>
                          <th className="py-2">Expires</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sessions.map((s) => (
                          <tr key={s.alias} className="border-b border-[var(--border)] last:border-0">
                            <td className="font-mono-code py-2.5 pr-3 text-xs">{s.alias}</td>
                            <td className="py-2.5 pr-3">
                              <span className="rounded-full bg-[var(--muted)] px-2.5 py-0.5 text-xs font-semibold">
                                {s.type}
                              </span>
                            </td>
                            <td className="py-2.5 text-xs">{s.expiresIn}s</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
