'use client';

import { CheckCircle2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface Props {
  message: string | null;
}

export function Toast({ message }: Props) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{ duration: 0.18 }}
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--text-primary)] shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          <span>{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
