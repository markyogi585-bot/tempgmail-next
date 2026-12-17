'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mail, Moon, ShieldCheck, Sparkles, Sun, Zap } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { AddressCommandBar } from '@/components/AddressCommandBar';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ConnectionBadge } from '@/components/ConnectionBadge';
import { ErrorRecoveryCard } from '@/components/ErrorRecoveryCard';
import { InboxList } from '@/components/InboxList';
import { MessageReader } from '@/components/MessageReader';
import { OtpCard } from '@/components/OtpCard';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Toast } from '@/components/Toast';
import { AliasMode, ConnectionState, MessageFull, MessageSummary, SessionItem } from '@/components/types';

const SESSIONS_KEY = 'tempgmail.next.sessions.v3';
const THEME_KEY = 'tempgmail.theme';

export default function HomePage() {
  const [dark, setDark] = useState(true);
  const [mode, setMode] = useState<AliasMode>('dot');
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [messages, setMessages] = useState<MessageSummary[]>([]);
  const [connState, setConnState] = useState<ConnectionState>('idle');
  const [syncMs, setSyncMs] = useState<number | null>(null);
  const [errorState, setErrorState] = useState<{ title: string; description: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [openMsg, setOpenMsg] = useState<MessageFull | null>(null);

  const activeSession = useMemo(
    () => (activeIndex >= 0 && activeIndex < sessions.length ? sessions[activeIndex] : null),
    [sessions, activeIndex],
  );
  const activeRef = useRef<SessionItem | null>(null);
  activeRef.current = activeSession;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2000);
  }, []);

  const persistSessions = useCallback((next: SessionItem[], nextIdx: number) => {
    const valid = next.slice(0, 5);
    setSessions(valid);
    setActiveIndex(valid.length ? Math.min(Math.max(nextIdx, 0), valid.length - 1) : -1);
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(valid));
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem(THEME_KEY);
    const isDark = stored ? stored === 'dark' : true;
    setDark(isDark);
    document.documentElement.classList.toggle('dark', isDark);

    try {
      const raw = JSON.parse(localStorage.getItem(SESSIONS_KEY) || '[]');
      if (Array.isArray(raw)) {
        const valid = raw
          .filter((s: SessionItem) => s && s.alias && s.token && (s.type === 'dot' || s.type === 'normal'))
          .slice(0, 5);
        setSessions(valid);
        setActiveIndex(valid.length ? 0 : -1);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMsg(null);
        setConfirmDelete(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
  };

  const fetchMessages = useCallback(async (manual = false) => {
    const current = activeRef.current;
    if (!current) return;
    if (manual) setRefreshing(true);
    const t0 = performance.now();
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
        setConnState('expired');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      if (activeRef.current?.alias === current.alias) {
        setMessages(data.messages || []);
        setSyncMs(Math.round(performance.now() - t0));
        setConnState('live');
      }
    } catch {
      setConnState('retrying');
    } finally {
      setLoadingInbox(false);
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setOpenMsg(null);
    if (!activeSession) {
      setMessages([]);
      setSyncMs(null);
      setConnState('idle');
      return;
    }

    setConnState('connecting');
    setLoadingInbox(true);

    const qs = new URLSearchParams({ alias: activeSession.alias, token: activeSession.token });
    const es = new EventSource(`/api/messages/stream?${qs.toString()}`);

    es.addEventListener('messages', (event) => {
      try {
        const data = JSON.parse(event.data);
        setMessages(data.messages || []);
        if (typeof data.syncMs === 'number') setSyncMs(data.syncMs);
        setConnState('live');
        setLoadingInbox(false);
      } catch {
        /* ignore */
      }
    });

    es.onerror = () => {
      setConnState('retrying');
    };

    return () => {
      es.close();
    };
  }, [activeSession?.alias]);

  async function createInbox() {
    setBusy(true);
    setErrorState(null);
    try {
      const res = await fetch('/api/alias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        const title =
          data.code === 'NO_CAPACITY'
            ? 'Mailboxes temporarily unavailable'
            : data.code === 'POOL_EXHAUSTED'
              ? 'All matching addresses are in use'
              : 'Unable to allocate inbox';
        setErrorState({
          title,
          description: data.error || 'Please try again in a moment.',
        });
        setConnState('degraded');
        return;
      }
      const nextItem: SessionItem = {
        alias: data.alias,
        token: data.token,
        expiresAt: data.expiresAt,
        type: mode,
      };
      persistSessions([nextItem, ...sessions.filter((s) => s.alias !== data.alias)], 0);
      setOpenMsg(null);
      showToast('Inbox ready');
    } catch {
      setErrorState({
        title: 'Connection error',
        description: 'Could not reach the server. Check your connection and retry.',
      });
    } finally {
      setBusy(false);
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
    setConfirmDelete(false);
    showToast('Inbox deleted');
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

  const latestOtpMsg = useMemo(() => messages.find((m) => m.code) || null, [messages]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)] transition-colors duration-200">
        <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          {/* Compact Header */}
          <header className="flex h-14 items-center justify-between border-b border-[var(--border)]">
            <Link href="/" className="flex items-center gap-2.5 text-[18px] font-bold tracking-[-0.02em] sm:text-[20px]">
              <span className="grid h-7 w-7 place-items-center rounded-[7px] bg-[var(--accent)] text-white">
                <Mail className="h-4 w-4" />
              </span>
              <span>TempGmail</span>
            </Link>

            <div className="flex items-center gap-2">
              <ConnectionBadge state={connState} syncMs={syncMs} />
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--text-primary)]"
              >
                {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </header>

          {/* Workspace */}
          <div className="mt-5 space-y-4">
            <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06)] sm:p-5">
              <div className="mb-3.5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h1 className="text-[20px] font-semibold tracking-[-0.02em] sm:text-[22px]">
                    Instant @gmail.com Inbox
                  </h1>
                  <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                    Real connected Gmail mailboxes · Dot &amp; Non-Dot modes · No expiry timer
                  </p>
                </div>
                <div className="w-full sm:w-[280px]">
                  <SegmentedControl value={mode} onChange={setMode} />
                </div>
              </div>

              <AddressCommandBar
                mode={mode}
                activeSession={activeSession}
                sessions={sessions}
                activeIndex={activeIndex}
                busy={busy}
                refreshing={refreshing}
                onGenerate={createInbox}
                onRefresh={() => fetchMessages(true)}
                onDeleteRequest={() => setConfirmDelete(true)}
                onSelectSession={setActiveIndex}
                onRemoveSession={(item) => deleteInbox(item)}
                onCopied={() => showToast('Address copied')}
              />
            </section>

            {errorState && (
              <ErrorRecoveryCard
                title={errorState.title}
                description={errorState.description}
                retrying={busy}
                onRetry={createInbox}
              />
            )}

            {latestOtpMsg && (
              <OtpCard message={latestOtpMsg} onCopied={() => showToast('Verification code copied')} />
            )}

            {/* Split-Pane Inbox & Reader */}
            <main className="grid grid-cols-1 gap-4 lg:grid-cols-[400px_1fr]">
              <InboxList
                messages={messages}
                selectedId={openMsg?.id || null}
                loading={loadingInbox}
                hasSession={Boolean(activeSession)}
                onSelect={readMessage}
                onRefresh={() => fetchMessages(true)}
                refreshing={refreshing}
                onCopiedOtp={() => showToast('OTP copied')}
              />

              <MessageReader
                message={openMsg}
                onClose={() => setOpenMsg(null)}
                onCopiedOtp={() => showToast('OTP copied')}
              />
            </main>

            {/* Compact Bento Feature Strip */}
            <section className="grid grid-cols-1 gap-3 pt-1 md:grid-cols-3" aria-label="Capabilities">
              <div className="flex items-start gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-[13px] font-semibold">Dot &amp; Non-Dot Mapping</h2>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    Every address maps to a real connected Gmail mailbox with zero fabricated domains.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Zap className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-[13px] font-semibold">Instant OTP Extraction</h2>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    Numeric and alphanumeric verification codes are parsed automatically for 1-tap copy.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-[var(--accent-soft)] text-[var(--accent)]">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-[13px] font-semibold">Privacy Sandbox</h2>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    HTML emails render in a strict sandbox with remote tracking pixels blocked by default.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>

        <ConfirmDialog
          open={confirmDelete}
          title="Delete this inbox?"
          description="This releases the address and clears its session immediately."
          onConfirm={() => deleteInbox()}
          onCancel={() => setConfirmDelete(false)}
        />

        <Toast message={toast} />
      </div>
    </MotionConfig>
  );
}
