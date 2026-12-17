'use client';

import { KeyRound } from 'lucide-react';
import { motion } from 'motion/react';
import { CopyButton } from './CopyButton';
import { MessageSummary } from './types';

interface Props {
  message: MessageSummary;
  onCopied?: () => void;
}

export function OtpCard({ message, onCopied }: Props) {
  if (!message.code) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3.5"
    >
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[8px] bg-[var(--accent)] text-white">
          <KeyRound className="h-4 w-4" />
        </span>
        <div>
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">
            Verification code · {message.from || 'Sender'}
          </div>
          <div className="font-mono text-[28px] font-semibold leading-tight tracking-[0.12em] text-[var(--text-primary)] tabular-nums sm:text-[32px]">
            {message.code}
          </div>
        </div>
      </div>
      <CopyButton text={message.code} label="Copy Code" copiedLabel="Copied" onCopied={onCopied} />
    </motion.div>
  );
}
