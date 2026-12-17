'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';

interface Props {
  title: string;
  description: string;
  onRetry: () => void;
  retrying?: boolean;
}

export function ErrorRecoveryCard({ title, description, onRetry, retrying }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      role="alert"
      className="flex flex-col justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] p-4 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <AlertCircle className="h-4 w-4" />
        </span>
        <div>
          <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">{title}</h3>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">{description}</p>
        </div>
      </div>
      <button
        type="button"
        disabled={retrying}
        onClick={onRetry}
        className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--muted)] disabled:opacity-50"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} />
        <span>{retrying ? 'Retrying...' : 'Retry'}</span>
      </button>
    </motion.div>
  );
}
