'use client';

import { AnimatePresence, motion } from 'motion/react';

interface Props {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
}: Props) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCancel();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="w-full max-w-sm rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl"
          >
            <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">{title}</h3>
            <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">{description}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="h-9 cursor-pointer rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium hover:bg-[var(--muted)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="h-9 cursor-pointer rounded-[8px] bg-red-600 px-3.5 text-[13px] font-medium text-white hover:bg-red-700"
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
