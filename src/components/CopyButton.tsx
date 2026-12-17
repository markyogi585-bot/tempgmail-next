'use client';

import { Check, Copy } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';

interface Props {
  text: string;
  label?: string;
  copiedLabel?: string;
  variant?: 'primary' | 'ghost' | 'compact';
  onCopied?: () => void;
}

export function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  variant = 'primary',
  onCopied,
}: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopied(true);
    onCopied?.();
    setTimeout(() => setCopied(false), 1400);
  };

  const base =
    variant === 'primary'
      ? 'h-10 px-4 bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] rounded-[8px] text-[13px] font-medium'
      : variant === 'compact'
        ? 'h-7 px-2 bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90 rounded-[6px] text-[12px] font-mono font-medium'
        : 'h-9 px-3 border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--muted)] rounded-[8px] text-[13px] font-medium';

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.09 }}
      onClick={handleCopy}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 transition-colors duration-150 ${base}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span
            key="check"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="inline-flex items-center gap-1.5"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{copiedLabel}</span>
          </motion.span>
        ) : (
          <motion.span
            key="copy"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="inline-flex items-center gap-1.5"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{label}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
