'use client';

import { Clock, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CopyButton } from './CopyButton';
import { AliasMode, SessionItem } from './types';

interface Props {
  mode: AliasMode;
  activeSession: SessionItem | null;
  sessions: SessionItem[];
  activeIndex: number;
  timerText: string;
  busy: boolean;
  refreshing: boolean;
  onGenerate: () => void;
  onRefresh: () => void;
  onDeleteRequest: () => void;
  onSelectSession: (idx: number) => void;
  onRemoveSession: (item: SessionItem) => void;
  onCopied?: () => void;
}

export function AddressCommandBar({
  mode,
  activeSession,
  sessions,
  activeIndex,
  timerText,
  busy,
  refreshing,
  onGenerate,
  onRefresh,
  onDeleteRequest,
  onSelectSession,
  onRemoveSession,
  onCopied,
}: Props) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-2 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 px-2 py-1">
          <AnimatePresence mode="wait" initial={false}>
            {activeSession ? (
              <motion.span
                key={activeSession.alias}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="min-w-0 truncate font-mono text-[15px] font-medium text-[var(--text-primary)] sm:text-[17px]"
              >
                {activeSession.alias}
              </motion.span>
            ) : (
              <motion.span
                key="empty-addr"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-[14px] text-[var(--text-secondary)]"
              >
                Generate a {mode === 'dot' ? 'Dot Gmail' : 'Non-Dot Gmail'} address...
              </motion.span>
            )}
          </AnimatePresence>

          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--text-secondary)] tabular-nums">
            <Clock className="h-3 w-3" />
            {timerText}
          </span>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {activeSession && (
            <CopyButton text={activeSession.alias} label="Copy" copiedLabel="Copied" onCopied={onCopied} />
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.09 }}
            disabled={busy}
            onClick={onGenerate}
            className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] px-3.5 text-[13px] font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
              activeSession
                ? 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--muted)]'
                : 'w-full bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] sm:w-auto'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{busy ? 'Generating...' : activeSession ? 'Generate New' : 'Generate Email'}</span>
          </motion.button>

          {activeSession && (
            <>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.09 }}
                onClick={onRefresh}
                aria-label="Refresh messages"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--text-primary)]"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.09 }}
                onClick={onDeleteRequest}
                aria-label="Delete active inbox"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-500"
              >
                <Trash2 className="h-4 w-4" />
              </motion.button>
            </>
          )}
        </div>
      </div>

      {sessions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            Active
          </span>
          {sessions.map((s, idx) => (
            <div
              key={s.alias}
              className={`inline-flex items-center overflow-hidden rounded-full border text-[12px] transition-colors ${
                idx === activeIndex
                  ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--text-primary)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectSession(idx)}
                className="flex h-7 cursor-pointer items-center gap-1.5 px-2.5 font-mono font-medium"
              >
                <span className="max-w-[180px] truncate">{s.alias}</span>
                <span className="rounded bg-[var(--muted)] px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase">
                  {s.type === 'dot' ? 'Dot' : 'Non-Dot'}
                </span>
              </button>
              <button
                type="button"
                aria-label={`Remove ${s.alias}`}
                onClick={() => onRemoveSession(s)}
                className="grid h-7 w-6 cursor-pointer place-items-center border-l border-[var(--border)] hover:bg-red-500/10 hover:text-red-500"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
