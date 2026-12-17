'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';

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
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [loggedIn, setLoggedIn] = useState(false);
  const [password, setPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');

  const [stats, setStats] = useState<Stats>({ accounts: 0, connected: 0, paused: 0, activeAliases: 0, backend: 'memory' });
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  const [addEmail, setAddEmail] = useState('');
  const [addPass, setAddPass] = useState('');
  const [addStatus, setAddStatus] = useState('');

  const [bulkText, setBulkText] = useState('');
  const [importStatus, setImportStatus] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    setTheme(saved);
    document.documentElement.setAttribute('data-theme', saved);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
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
    <div className="wrap">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="16" x="2" y="4" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
          </span>
          TempGmail Admin
        </Link>
        <div className="topbar-actions">
          <button className="icon-btn" type="button" onClick={toggleTheme}>
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <Link className="icon-btn" href="/">Inbox</Link>
          {loggedIn && (
            <button className="icon-btn" type="button" onClick={onLogout}>Logout</button>
          )}
        </div>
      </header>

      {!loggedIn ? (
        <section className="card" style={{ maxWidth: 420, margin: '48px auto' }}>
          <div className="card-head">
            <h1 className="card-title">Admin Sign In</h1>
          </div>
          <form onSubmit={onLogin}>
            <div className="field">
              <label htmlFor="pw">Admin Password</label>
              <input
                className="input"
                id="pw"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                required
              />
            </div>
            <button className="btn btn-primary" type="submit">Sign In</button>
            {loginErr && <p className="hint" style={{ color: 'var(--accent)' }}>{loginErr}</p>}
          </form>
        </section>
      ) : (
        <main>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-val">{stats.accounts}</div>
              <div className="stat-lbl">Total Accounts ({stats.backend})</div>
            </div>
            <div className="stat-card">
              <div className="stat-val">{stats.connected}</div>
              <div className="stat-lbl">Connected</div>
            </div>
            <div className="stat-card">
              <div className="stat-val">{stats.paused}</div>
              <div className="stat-lbl">Paused</div>
            </div>
            <div className="stat-card">
              <div className="stat-val">{stats.activeAliases}</div>
              <div className="stat-lbl">Active Aliases</div>
            </div>
          </div>

          <div className="admin-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <section className="card">
                <div className="card-head">
                  <h2 className="card-title">Add Gmail Account</h2>
                </div>
                <form onSubmit={onAddAccount}>
                  <div className="field">
                    <label htmlFor="addEmail">Gmail Address</label>
                    <input
                      className="input"
                      id="addEmail"
                      type="email"
                      value={addEmail}
                      onChange={(e) => setAddEmail(e.target.value)}
                      placeholder="example@gmail.com"
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="addPass">16-Letter App Password</label>
                    <input
                      className="input"
                      id="addPass"
                      type="text"
                      value={addPass}
                      onChange={(e) => setAddPass(e.target.value)}
                      placeholder="abcd efgh ijkl mnop"
                      required
                    />
                  </div>
                  <button className="btn btn-primary" type="submit">Add Account</button>
                  {addStatus && <p className="hint">{addStatus}</p>}
                </form>
              </section>

              <section className="card">
                <div className="card-head">
                  <h2 className="card-title">Bulk Import</h2>
                </div>
                <div className="field">
                  <label htmlFor="bulkText">One per line: email:apppassword</label>
                  <textarea
                    className="textarea"
                    id="bulkText"
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={'user1@gmail.com:abcdefghijklmnop\nuser2@gmail.com:abcdefghijklmnop'}
                  />
                </div>
                <button className="btn" type="button" style={{ width: '100%' }} onClick={onBulkImport}>
                  Import Pool
                </button>
                {importStatus && <p className="hint">{importStatus}</p>}
              </section>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <section className="card">
                <div className="card-head">
                  <h2 className="card-title">Gmail Pool</h2>
                  <button className="btn btn-sm" type="button" onClick={loadDashboard}>Refresh</button>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Email</th>
                        <th>Status</th>
                        <th>Aliases</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accounts.map((acc) => (
                        <tr key={acc.id}>
                          <td>
                            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8125rem' }}>{acc.email}</div>
                            {acc.lastError && (
                              <div style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>{acc.lastError}</div>
                            )}
                          </td>
                          <td>
                            <span
                              className={`pill ${
                                acc.status === 'connected'
                                  ? 'pill-live'
                                  : acc.status === 'paused' || acc.status === 'connecting' || acc.status === 'pending'
                                    ? 'pill-warn'
                                    : 'pill-err'
                              }`}
                            >
                              {acc.status}
                            </span>
                          </td>
                          <td>{acc.activeAliases}</td>
                          <td>
                            <div className="row-actions">
                              <button className="btn btn-sm" type="button" onClick={() => accountAction(acc.id, 'test')}>
                                Test
                              </button>
                              <button
                                className="btn btn-sm"
                                type="button"
                                onClick={() => accountAction(acc.id, acc.paused ? 'resume' : 'pause')}
                              >
                                {acc.paused ? 'Resume' : 'Pause'}
                              </button>
                              <button
                                className="btn btn-sm btn-danger"
                                type="button"
                                onClick={() => accountAction(acc.id, 'delete')}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="card">
                <div className="card-head">
                  <h2 className="card-title">Active Guest Sessions</h2>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Alias</th>
                        <th>Mode</th>
                        <th>Expires In</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((s) => (
                        <tr key={s.alias}>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8125rem' }}>{s.alias}</td>
                          <td><span className="pill">{s.type}</span></td>
                          <td>{s.expiresIn}s</td>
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
  );
}
