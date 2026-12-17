'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type AliasType = 'dot' | 'normal' | 'plus' | 'googlemail';

interface SessionItem {
  alias: string;
  token: string;
  expiresAt: number;
  type: AliasType;
}

interface MessageSummary {
  id: string;
  from: string;
  subject: string;
  date: string;
  preview: string;
  code: string | null;
}

interface MessageFull extends MessageSummary {
  html: string;
  text: string;
}

const SESSIONS_KEY = 'tempgmail.next.sessions';
const THEME_KEY = 'tempgmail.theme';

const MODES: { id: AliasType; label: string; example: string }[] = [
  { id: 'dot', label: 'Dot', example: 'u.s.e.r@gmail.com' },
  { id: 'normal', label: 'Non-Dot', example: 'user@gmail.com' },
  { id: 'plus', label: '+ Tag', example: 'user+a1b2@gmail.com' },
  { id: 'googlemail', label: 'G-Mail', example: 'user@googlemail.com' },
];

export default function HomePage() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [selectedType, setSelectedType] = useState<AliasType>('dot');
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [messages, setMessages] = useState<MessageSummary[]>([]);
  const [status, setStatus] = useState<{ text: string; tone: '' | 'live' | 'warn' }>({ text: 'idle', tone: '' });
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>({
    text: 'Choose Dot, Non-Dot, +Tag, or G-Mail and generate your disposable inbox.',
  });
  const [busy, setBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [openMsg, setOpenMsg] = useState<MessageFull | null>(null);

  const activeSession = useMemo(
    () => (activeIndex >= 0 && activeIndex < sessions.length ? sessions[activeIndex] : null),
    [sessions, activeIndex],
  );
  const activeRef = useRef<SessionItem | null>(null);
  activeRef.current = activeSession;

  const persistSessions = useCallback((next: SessionItem[], nextIdx: number) => {
    const valid = next.filter((s) => s.expiresAt > Date.now()).slice(0, 5);
    setSessions(valid);
    setActiveIndex(valid.length ? Math.min(Math.max(nextIdx, 0), valid.length - 1) : -1);
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(valid));
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    setTheme(savedTheme);
    document.documentElement.setAttribute('data-theme', savedTheme);

    try {
      const raw = JSON.parse(localStorage.getItem(SESSIONS_KEY) || '[]');
      if (Array.isArray(raw)) {
        const valid = raw.filter((s: SessionItem) => s && s.alias && s.token && s.expiresAt > Date.now()).slice(0, 5);
        setSessions(valid);
        setActiveIndex(valid.length ? 0 : -1);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMsg(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
  };

  const fetchMessages = useCallback(async () => {
    const current = activeRef.current;
    if (!current) return;
    try {
      const res = await fetch('/api/messages', {
        headers: { 'x-alias': current.alias, 'x-token': current.token },
      });
      if (res.status === 401) {
        setSessions((prev) => {
          const next = prev.filter((s) => s.alias !== current.alias);
          localStorage.setItem(SESSIONS_KEY, JSON.stringify(next));
          setActiveIndex(next.length ? 0 : -1);
          return next;
        });
        setMessages([]);
        setStatus({ text: 'expired', tone: 'warn' });
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error');
      if (activeRef.current?.alias === current.alias) {
        setMessages(data.messages || []);
        setStatus({ text: 'live', tone: 'live' });
      }
    } catch {
      setStatus({ text: 'retrying', tone: 'warn' });
    }
  }, []);

  useEffect(() => {
    if (!activeSession) {
      setMessages([]);
      setStatus({ text: 'idle', tone: '' });
      return;
    }
    setStatus({ text: 'checking', tone: 'warn' });
    fetchMessages();
    const timer = setInterval(fetchMessages, 3500);
    return () => clearInterval(timer);
  }, [activeSession?.alias, fetchMessages]);

  async function createInbox() {
    setBusy(true);
    setNotice({ text: 'Allocating disposable inbox...' });
    try {
      const res = await fetch('/api/alias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: selectedType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create inbox');
      const nextItem: SessionItem = {
        alias: data.alias,
        token: data.token,
        expiresAt: data.expiresAt,
        type: selectedType,
      };
      persistSessions([nextItem, ...sessions.filter((s) => s.alias !== data.alias)], 0);
      setNotice({ text: 'Inbox active. Checking for OTPs automatically.' });
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : 'Failed to create inbox.', error: true });
    } finally {
      setBusy(false);
    }
  }

  async function extendInbox() {
    if (!activeSession) return;
    const res = await fetch('/api/alias/extend', {
      method: 'POST',
      headers: { 'x-alias': activeSession.alias, 'x-token': activeSession.token },
    });
    const data = await res.json();
    if (res.ok && data.expiresAt) {
      const updated = sessions.map((s, idx) => (idx === activeIndex ? { ...s, expiresAt: data.expiresAt } : s));
      persistSessions(updated, activeIndex);
    }
  }

  async function deleteInbox(target?: SessionItem) {
    const item = target || activeSession;
    if (!item) return;
    await fetch('/api/alias', {
      method: 'DELETE',
      headers: { 'x-alias': item.alias, 'x-token': item.token },
    }).catch(() => {});
    const remaining = sessions.filter((s) => s.alias !== item.alias);
    persistSessions(remaining, 0);
  }

  async function readMessage(id: string) {
    if (!activeSession) return;
    const res = await fetch(`/api/messages/${encodeURIComponent(id)}`, {
      headers: { 'x-alias': activeSession.alias, 'x-token': activeSession.token },
    });
    if (res.ok) {
      setOpenMsg(await res.json());
    }
  }

  function copy(text: string, key: string) {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1200);
  }

  const timerText = useMemo(() => {
    if (!activeSession) return 'Ready';
    const left = Math.max(0, activeSession.expiresAt - now);
    const m = Math.floor(left / 60000);
    const s = Math.floor((left % 60000) / 1000);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }, [activeSession, now]);

  const latestOtp = useMemo(() => messages.find((m) => m.code), [messages]);
  const activeMode = useMemo(() => MODES.find((m) => m.id === selectedType) || MODES[0], [selectedType]);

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
          TempGmail
        </Link>
        <div className="topbar-actions">
          <button className="icon-btn" type="button" onClick={toggleTheme} aria-label="Toggle color theme">
            {theme === 'dark' ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </header>

      <section className="hero-strip">
        <div>
          <h1 className="hero-title">Disposable Gmail &amp; Instant OTP Inbox</h1>
          <p className="hero-sub">Switch effortlessly between Dot, Non-Dot, +Tag, and Googlemail aliases with zero signup.</p>
        </div>
        <span className={`pill${status.tone ? ` pill-${status.tone}` : ''}`}>
          <span className="live-dot" aria-hidden="true" />
          {status.text === 'live' ? 'Real-Time Sync Active' : status.text}
        </span>
      </section>

      <main className="layout">
        <section className="card" aria-labelledby="addrHeading">
          <div className="card-head">
            <h2 className="card-title" id="addrHeading">Address Switcher</h2>
            <span className="pill" aria-live="polite">{timerText}</span>
          </div>

          <div className="switch-label">
            <span>Alias Format</span>
            <span className="switch-preview">{activeMode.example}</span>
          </div>
          <div className="mode-switch" role="group" aria-label="Gmail address type">
            {MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className="mode-btn"
                aria-pressed={selectedType === mode.id}
                onClick={() => setSelectedType(mode.id)}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {!activeSession ? (
            <button className="btn btn-primary" type="button" disabled={busy} onClick={createInbox}>
              {busy ? 'Allocating...' : `Generate ${activeMode.label} Inbox`}
            </button>
          ) : (
            <div>
              <div className="address-box">
                <span className="address-text">{activeSession.alias}</span>
                <button className="icon-btn" type="button" onClick={() => copy(activeSession.alias, 'addr')}>
                  {copiedKey === 'addr' ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <div className="btn-grid">
                <button className="btn" type="button" disabled={busy} onClick={createInbox}>
                  {busy ? 'Creating...' : `New ${activeMode.label}`}
                </button>
                <button className="btn" type="button" onClick={fetchMessages}>Check Now</button>
                <button className="btn" type="button" onClick={extendInbox}>Extend +60m</button>
                <button className="btn btn-danger" type="button" onClick={() => deleteInbox()}>Delete</button>
              </div>
            </div>
          )}

          <p className={`hint${notice.error ? ' hint-error' : ''}`}>{notice.text}</p>

          {sessions.length > 0 && (
            <div className="saved-wrap">
              <div className="switch-label">
                <span>Active Inboxes ({sessions.length}/5)</span>
              </div>
              <div className="saved-list">
                {sessions.map((s, idx) => (
                  <div key={s.alias} className="saved-row">
                    <button
                      type="button"
                      className={`saved-item${idx === activeIndex ? ' active' : ''}`}
                      onClick={() => setActiveIndex(idx)}
                    >
                      <span className="saved-addr">{s.alias}</span>
                      <span className="pill">{s.type}</span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Remove ${s.alias}`}
                      onClick={() => deleteInbox(s)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="card" aria-labelledby="inboxHeading">
          <div className="card-head">
            <h2 className="card-title" id="inboxHeading">
              Inbox <span className="pill">{messages.length}</span>
            </h2>
            <span className={`pill${status.tone ? ` pill-${status.tone}` : ''}`}>
              <span className="live-dot" aria-hidden="true" />
              {status.text}
            </span>
          </div>

          {latestOtp && (
            <div className="otp-banner">
              <div>
                <div className="otp-meta">OTP from {latestOtp.from || 'sender'}</div>
                <div className="otp-code">{latestOtp.code}</div>
              </div>
              <button
                className="btn btn-primary"
                type="button"
                style={{ width: 'auto' }}
                onClick={() => copy(latestOtp.code || '', 'otp')}
              >
                {copiedKey === 'otp' ? 'Copied!' : 'Copy OTP'}
              </button>
            </div>
          )}

          {messages.length > 0 ? (
            <ul className="messages">
              {messages.map((msg) => (
                <li key={msg.id}>
                  <button type="button" className="msg" onClick={() => readMessage(msg.id)}>
                    <div>
                      <div className="msg-from">{msg.from}</div>
                      <div className="msg-subject">{msg.subject}</div>
                      <div className="msg-preview">{msg.preview}</div>
                    </div>
                    <div className="msg-right">
                      {msg.code && <span className="msg-code">{msg.code}</span>}
                      <span className="msg-time">
                        {msg.date ? new Date(msg.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty">
              Select an Alias Format and click Generate Inbox to receive verification codes instantly.
            </div>
          )}
        </section>
      </main>

      {openMsg && (
        <div
          className="sheet"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpenMsg(null);
          }}
        >
          <div className="sheet-body">
            <div className="sheet-head">
              <div>
                <h3>{openMsg.subject || '(no subject)'}</h3>
                <div className="sheet-meta">
                  {openMsg.from} · {new Date(openMsg.date).toLocaleString()}
                </div>
              </div>
              <button className="icon-btn" type="button" onClick={() => setOpenMsg(null)}>Close</button>
            </div>
            <iframe
              className="sheet-frame"
              title="Email content"
              sandbox="allow-same-origin allow-popups"
              srcDoc={
                openMsg.html ||
                `<pre style="font:14px/1.6 system-ui,sans-serif;white-space:pre-wrap;margin:16px">${openMsg.text || ''}</pre>`
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
