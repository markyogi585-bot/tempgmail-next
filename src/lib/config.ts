function num(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function list(value: string | undefined, fallback = ''): string[] {
  return String(value ?? fallback)
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export const config = {
  ttlMinutes: num(process.env.TTL_MINUTES, 10),
  extendMinutes: num(process.env.EXTEND_MINUTES, 60),
  maxInboxesPerHour: num(process.env.MAX_INBOXES_PER_HOUR, 30),

  adminPassword: process.env.ADMIN_PASSWORD || 'testpass123',
  sessionSecret: process.env.SESSION_SECRET || 'dev-session-secret',
  appSecret: process.env.APP_SECRET || '',

  turnstile: {
    siteKey: process.env.TURNSTILE_SITE_KEY || '',
    secret: process.env.TURNSTILE_SECRET || '',
  },

  imap: {
    host: process.env.IMAP_HOST || 'imap.gmail.com',
    port: num(process.env.IMAP_PORT, 993),
    secure: true,
    historyOnConnect: 20,
    keepMessages: 100,
    mock: /^(1|true|yes)$/i.test(String(process.env.IMAP_MOCK || '')),
  },

  hideDomains: list(
    process.env.HIDE_DOMAINS,
    'chase.com,bankofamerica.com,wellsfargo.com,paypal.com,coinbase.com,binance.com,irs.gov,google.com',
  ),

  supabase: {
    url: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  },

  isVercel: Boolean(process.env.VERCEL),
};
