'use client';

import { motion } from 'motion/react';
import { AliasMode } from './types';

interface Props {
  value: AliasMode;
  onChange: (mode: AliasMode) => void;
}

const OPTIONS: { id: AliasMode; label: string; hint: string }[] = [
  { id: 'dot', label: 'Dot Gmail', hint: 'u.s.e.r@gmail.com' },
  { id: 'normal', label: 'Non-Dot Gmail', hint: 'user@gmail.com' },
];

export function SegmentedControl({ value, onChange }: Props) {
  return (
    <div
      role="group"
      aria-label="Gmail address mode"
      className="relative grid grid-cols-2 rounded-[10px] border border-[var(--border)] bg-[var(--muted)] p-1"
    >
      {OPTIONS.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={`relative z-10 flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-[7px] px-3 text-[13px] font-medium transition-colors duration-150 ${
              active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {active && (
              <motion.span
                layoutId="segmented-pill"
                transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                className="absolute inset-0 -z-10 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
              />
            )}
            <span className="font-semibold">{opt.label}</span>
            <span className="hidden font-mono text-[11px] text-[var(--text-secondary)] sm:inline">
              {opt.hint}
            </span>
          </button>
        );
      })}
    </div>
  );
}
