import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'TempGmail — Disposable Dot & Non-Dot Gmail Inbox',
  description: 'Instant disposable Dot, Non-Dot, +Tag, and Googlemail inboxes with real-time OTP detection.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
