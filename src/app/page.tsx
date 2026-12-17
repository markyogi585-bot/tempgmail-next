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
  { id: 'dot', label: 'Dot Gmail', example: 'u.s.e.r@gmail.com' },
  { id: 'normal', label: 'Non-Dot', example: 'user@gmail.com' },
  { id: 'plus', label: '+ Tag', example: 'user+tag@gmail.com' },
  { id: 'googlemail', label: 'Googlemail', example: 'user@googlemail.com' },
];

export default function HomePage() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [selectedType, setSelectedType] = useState<AliasType>('dot');
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [messages, setMessages] = useState<MessageSummary[]>([]);
  const [status, setStatus] = useState<{ text: string; tone: '' | 'live' | 'warn' }>({ text: 'idle', tone: '' });
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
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
        setOpenMsg(null);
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
    setOpenMsg(null);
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

  async function createInbox(overrideType?: AliasType) {
    const typeToUse = overrideType || selectedType;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/alias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: typeToUse }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create inbox');
      const nextItem: SessionItem = {
        alias: data.alias,
        token: data.token,
        expiresAt: data.expiresAt,
        type: typeToUse,
      };
      persistSessions([nextItem, ...sessions.filter((s) => s.alias !== data.alias)], 0);
      setOpenMsg(null);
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
    if (item.alias === activeSession?.alias) setOpenMsg(null);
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
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1400);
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
        <div className="topbar-right">
          <span className={`pill${status.tone ? ` pill-${status.tone}` : ''}`}>
            <span className="live-dot" aria-hidden="true" />
            {status.text === 'live' ? 'Live Sync' : status.text}
          </span>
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

      <section className="hero-box">
        <div className="hero-head">
          <h1 className="hero-title">Temporary @gmail.com Inbox</h1>
          <p className="hero-sub">
            Switch between Dot, Non-Dot, +Tag, and Googlemail addresses. Instant OTP extraction with zero registration.
          </p>
        </div>

        <div className="mode-bar">
          <div className="mode-switch" role="group" aria-label="Gmail address mode switch">
            {MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className="mode-btn"
                aria-pressed={selectedType === mode.id}
                onClick={() => setSelectedType(mode.id)}
              >
                <span className="mode-name">{mode.label}</span>
                <span className="mode-ex">{mode.example}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="addr-bar">
          <div className="addr-display">
            {activeSession ? (
              <span className="addr-value">{activeSession.alias}</span>
            ) : (
              <span className="addr-placeholder">Click Generate to create a {activeMode.label} address...</span>
            )}
            <span className="pill" aria-live="polite">{timerText}</span>
          </div>
          <div className="addr-actions">
            {activeSession && (
              <button className="btn btn-primary" type="button" onClick={() => copy(activeSession.alias, 'addr')}>
                {copiedKey === 'addr' ? 'Copied!' : 'Copy'}
              </button>
            )}
            <button
              className={activeSession ? 'btn' : 'btn btn-primary'}
              type="button"
              disabled={busy}
              onClick={() => createInbox()}
            >
              {busy ? 'Creating...' : activeSession ? 'New' : `Generate ${activeMode.label}`}
            </button>
          </div>
        </div>

        {activeSession && (
          <div className="action-strip">
            <div className="action-group">
              <button className="btn btn-sm" type="button" onClick={fetchMessages}>Check Now</button>
              <button className="btn btn-sm" type="button" onClick={extendInbox}>Extend +60m</button>
              <button className="btn btn-sm btn-danger" type="button" onClick={() => deleteInbox()}>Delete</button>
            </div>
            <span className="hint" style={{ margin: 0 }}>Auto-checking every 3.5s</span>
          </div>
        )}

        {notice && (
          <p className={`hint${notice.error ? ' hint-error' : ''}`} style={{ textAlign: 'center', marginTop: 12 }}>
            {notice.text}
          </p>
        )}

        {sessions.length > 0 && (
          <div className="switcher-strip">
            <span className="switcher-label">Switch Inbox</span>
            {sessions.map((s, idx) => (
              <div key={s.alias} className={`inbox-chip${idx === activeIndex ? ' active' : ''}`}>
                <button
                  type="button"
                  className="inbox-chip-btn"
                  onClick={() => setActiveIndex(idx)}
                >
                  <span>{s.alias}</span>
                  <span className="pill">{s.type}</span>
                </button>
                <button
                  type="button"
                  className="inbox-chip-del"
                  aria-label={`Remove ${s.alias}`}
                  onClick={() => deleteInbox(s)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {latestOtp && (
        <div className="otp-banner">
          <div>
            <div className="otp-meta">Verification Code Detected · {latestOtp.from || 'Sender'}</div>
            <div className="otp-code">{latestOtp.code}</div>
          </div>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => copy(latestOtp.code || '', 'otp')}
          >
            {copiedKey === 'otp' ? 'Copied OTP!' : 'Copy OTP'}
          </button>
        </div>
      )}

      <main className="inbox-workspace">
        <section className="card" aria-labelledby="inboxHeading">
          <div className="card-head">
            <h2 className="card-title" id="inboxHeading">
              Inbox <span className="pill">{messages.length}</span>
            </h2>
            {activeSession && (
              <button className="btn btn-sm" type="button" onClick={fetchMessages}>Refresh</button>
            )}
          </div>

          {messages.length > 0 ? (
            <ul className="messages">
              {messages.map((msg) => {
                const initial = (msg.from || '?').trim()[0]?.toUpperCase() || '?';
                const isSelected = openMsg?.id === msg.id;
                return (
                  <li key={msg.id}>
                    <button
                      type="button"
                      className={`msg${isSelected ? ' active' : ''}`}
                      onClick={() => readMessage(msg.id)}
                    >
                      <span className="avatar" aria-hidden="true">{initial}</span>
                      <div className="msg-body">
                        <div className="msg-top">
                          <span className="msg-from">{msg.from}</span>
                          <span className="msg-time">
                            {msg.date ? new Date(msg.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                          </span>
                        </div>
                        <div className="msg-subject">{msg.subject}</div>
                        <div className="msg-preview">{msg.preview}</div>
                        {msg.code && <span className="msg-code">OTP: {msg.code}</span>}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="empty">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              <div>
                {activeSession
                  ? 'Waiting for incoming emails or OTPs...'
                  : 'Generate an inbox above to start receiving emails.'}
              </div>
            </div>
          )}
        </section>

        <section className="card reader-pane" aria-label="Email reader">
          {openMsg ? (
            <>
              <div className="card-head">
                <div>
                  <h2 className="card-title">{openMsg.subject || '(no subject)'}</h2>
                  <div className="sheet-meta">
                    {openMsg.from} · {new Date(openMsg.date).toLocaleString()}
                  </div>
                </div>
                {openMsg.code && (
                  <button
                    className="btn btn-primary btn-sm"
                    type="button"
                    onClick={() => copy(openMsg.code || '', 'readerOtp')}
                  >
                    {copiedKey === 'readerOtp' ? 'Copied!' : `Copy ${openMsg.code}`}
                  </button>
                )}
              </div>
              <iframe
                className="reader-frame"
                title="Email content"
                sandbox="allow-same-origin allow-popups"
                srcDoc={
                  openMsg.html ||
                  `<pre style="font:14px/1.6 system-ui,sans-serif;white-space:pre-wrap;margin:16px">${openMsg.text || ''}</pre>`
                }
              />
            </>
          ) : (
            <div className="empty" style={{ flex: 1, justifyContent: 'center' }}>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
                <path d="M16 13H8M16 17H8M10 9H8" />
              </svg>
              <div>Select a message from the inbox to read its full content here.</div>
            </div>
          )}
        </section>
      </main>

      <section className="bento-grid" aria-label="Features">
        <div className="bento-card">
          <div className="bento-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
            </svg>
          </div>
          <h3 className="bento-title">Dot &amp; Non-Dot Switch</h3>
          <p className="bento-desc">Instantly switch between dotted Gmail variants, clean non-dot addresses, +tags, and googlemail.com.</p>
        </div>
        <div className="bento-card">
          <div className="bento-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <h3 className="bento-title">Instant OTP Detection</h3>
          <p className="bento-desc">Verification codes are extracted automatically from incoming emails for one-click copying.</p>
        </div>
        <div className="bento-card">
          <div className="bento-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h3 className="bento-title">Auto-Expiring Sessions</h3>
          <p className="bento-desc">Addresses expire automatically after their timer ends, or can be extended anytime with one click.</p>
        </div>
      </section>

      {openMsg && (
        <div
          className="sheet mobile-only"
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
