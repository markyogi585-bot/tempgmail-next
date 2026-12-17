'use client';

import { FileText, ShieldAlert, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { CopyButton } from './CopyButton';
import { MessageFull } from './types';

interface Props {
  message: MessageFull | null;
  onClose: () => void;
  onCopiedOtp?: () => void;
}

export function MessageReader({ message, onClose, onCopiedOtp }: Props) {
  const [showRemoteImages, setShowRemoteImages] = useState(false);

  const renderedHtml = message?.html
    ? showRemoteImages
      ? message.html.replace(/data-blocked-src=(["'])(https?:\/\/[^"']+)\1/gi, 'src=$1$2$1')
      : message.html
    : `<pre style="font:14px/1.6 system-ui,sans-serif;white-space:pre-wrap;margin:16px;color:#111113">${message?.text || ''}</pre>`;

  const hasBlockedImages = Boolean(message?.html && /data-blocked-src=/i.test(message.html));

  return (
    <>
      {/* Desktop Split-Pane */}
      <section
        aria-label="Message preview"
        className="hidden min-h-[460px] flex-col rounded-[12px] border border-[var(--border)] bg-[var(--surface)] lg:flex"
      >
        {message ? (
          <>
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4">
              <div className="min-w-0">
                <h2 className="truncate text-[16px] font-semibold text-[var(--text-primary)]">
                  {message.subject || '(no subject)'}
                </h2>
                <div className="mt-1 text-[12px] text-[var(--text-secondary)]">
                  {message.from} · {new Date(message.date).toLocaleString()}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {message.code && (
                  <CopyButton
                    text={message.code}
                    label={`Copy ${message.code}`}
                    variant="primary"
                    onCopied={onCopiedOtp}
                  />
                )}
              </div>
            </div>

            {hasBlockedImages && !showRemoteImages && (
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--muted)] px-5 py-2 text-[12px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Remote tracking images blocked for privacy.
                </span>
                <button
                  type="button"
                  onClick={() => setShowRemoteImages(true)}
                  className="cursor-pointer font-medium text-[var(--accent)] hover:underline"
                >
                  Load images
                </button>
              </div>
            )}

            <div className="flex-1 p-4">
              <iframe
                className="h-full min-h-[360px] w-full rounded-[8px] border border-[var(--border)] bg-white"
                title="Email content"
                sandbox="allow-popups"
                srcDoc={renderedHtml}
              />
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-8 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-[10px] border border-[var(--border)] bg-[var(--muted)] text-[var(--text-secondary)]">
              <FileText className="h-4 w-4" />
            </span>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Select a message to inspect its content and extracted verification code.
            </p>
          </div>
        )}
      </section>

      {/* Mobile Bottom Sheet */}
      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 lg:hidden"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
              className="flex max-h-[88vh] w-full flex-col rounded-t-[16px] border-t border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border)]" />
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-[16px] font-semibold text-[var(--text-primary)]">
                    {message.subject || '(no subject)'}
                  </h3>
                  <div className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    {message.from} · {new Date(message.date).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close message"
                  className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-[8px] border border-[var(--border)] hover:bg-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {message.code && (
                <div className="mb-3">
                  <CopyButton
                    text={message.code}
                    label={`Copy OTP ${message.code}`}
                    variant="primary"
                    onCopied={onCopiedOtp}
                  />
                </div>
              )}
              <iframe
                className="h-[55vh] w-full rounded-[8px] border border-[var(--border)] bg-white"
                title="Email content"
                sandbox="allow-popups"
                srcDoc={renderedHtml}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
