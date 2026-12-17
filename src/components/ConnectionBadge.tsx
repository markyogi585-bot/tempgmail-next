'use client';

import { ConnectionState } from './types';

interface Props {
  state: ConnectionState;
  syncMs?: number | null;
}

const LABELS: Record<ConnectionState, string> = {
  idle: 'Ready',
  connecting: 'Connecting',
  live: 'Live SSE',
  retrying: 'Reconnecting',
  expired: 'Expired',
  degraded: 'Degraded',
};

export function ConnectionBadge({ state, syncMs }: Props) {
  const isLive = state === 'live';
  const isWarn = state === 'connecting' || state === 'retrying';
  const isErr = state === 'expired' || state === 'degraded';

  const tone = isLive
    ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
    : isWarn
      ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20'
      : isErr
        ? 'text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/20'
        : 'text-[var(--text-secondary)] bg-[var(--muted)] border-[var(--border)]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium tabular-nums ${tone}`}
      aria-live="polite"
    >
      <span className="relative flex h-2 w-2">
        {isLive && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
        )}
        <span className="relative inline-flex h-2 w-2 rounded-full bg-current" />
      </span>
      <span>{LABELS[state]}</span>
      {isLive && typeof syncMs === 'number' && syncMs > 0 && (
        <span className="opacity-70">· {syncMs}ms</span>
      )}
    </span>
  );
}
