'use client';

import { Mail, RefreshCw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CopyButton } from './CopyButton';
import { MessageSummary } from './types';

interface Props {
  messages: MessageSummary[];
  selectedId?: string | null;
  loading: boolean;
  hasSession: boolean;
  onSelect: (id: string) => void;
  onRefresh: () => void;
  refreshing: boolean;
  onCopiedOtp?: () => void;
}

export function InboxList({
  messages,
  selectedId,
  loading,
  hasSession,
  onSelect,
  onRefresh,
  refreshing,
  onCopiedOtp,
}: Props) {
  return (
    <section
      aria-labelledby="inbox-heading"
      className="flex flex-col rounded-[12px] border border-[var(--border)] bg-[var(--surface)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 id="inbox-heading" className="text-[14px] font-semibold text-[var(--text-primary)]">
            Inbox
          </h2>
          <span className="rounded-full bg-[var(--muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] tabular-nums">
            {messages.length}
          </span>
        </div>
        {hasSession && (
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh inbox"
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--text-primary)]"
          >
            <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        )}
      </div>

      <div className="p-2" aria-busy={loading}>
        {loading && messages.length === 0 ? (
          <div className="space-y-2 p-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex animate-pulse items-start gap-3 rounded-[8px] border border-[var(--border)] p-3"
              >
                <div className="h-8 w-8 shrink-0 rounded-full bg-[var(--muted)]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/3 rounded bg-[var(--muted)]" />
                  <div className="h-3.5 w-3/4 rounded bg-[var(--muted)]" />
                  <div className="h-3 w-1/2 rounded bg-[var(--muted)]" />
                </div>
              </div>
            ))}
          </div>
        ) : messages.length > 0 ? (
          <ul className="space-y-1">
            <AnimatePresence initial={false}>
              {messages.map((msg) => {
                const initial = (msg.from || '?').trim()[0]?.toUpperCase() || '?';
                const active = selectedId === msg.id;
                return (
                  <motion.li
                    key={msg.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelect(msg.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelect(msg.id);
                        }
                      }}
                      className={`flex w-full cursor-pointer items-start gap-3 rounded-[8px] border p-3 text-left transition-colors duration-150 ${
                        active
                          ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]'
                          : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--muted)]'
                      }`}
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--border)] bg-[var(--muted)] text-[12px] font-semibold text-[var(--text-primary)]">
                        {initial}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[12px] font-medium text-[var(--text-secondary)]">
                            {msg.from}
                          </span>
                          <span className="shrink-0 text-[11px] text-[var(--text-secondary)] tabular-nums">
                            {msg.date
                              ? new Date(msg.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                              : ''}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[14px] font-medium text-[var(--text-primary)]">
                          {msg.subject}
                        </div>
                        <div className="truncate text-[12px] text-[var(--text-secondary)]">{msg.preview}</div>
                        {msg.code && (
                          <div className="mt-2">
                            <CopyButton
                              text={msg.code}
                              label={`OTP ${msg.code}`}
                              copiedLabel="Copied"
                              variant="compact"
                              onCopied={onCopiedOtp}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2.5 px-4 py-14 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-[10px] border border-[var(--border)] bg-[var(--muted)] text-[var(--text-secondary)]">
              <Mail className="h-4 w-4" />
            </span>
            <p className="max-w-[260px] text-[13px] text-[var(--text-secondary)]">
              {hasSession
                ? 'Listening for incoming emails. Verification codes will appear here automatically.'
                : 'Generate a Dot or Non-Dot Gmail address above to start receiving messages.'}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
