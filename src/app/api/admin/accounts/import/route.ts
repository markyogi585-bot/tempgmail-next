import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/adminAuth';
import { store } from '@/lib/store';

const GMAIL_RE = /^[a-z0-9](?:[a-z0-9.+_-]*[a-z0-9])?@(gmail|googlemail)\.com$/i;

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const lines = String(body.text || '').split(/\r?\n/);
  const valid: { email: string; password: string }[] = [];
  const invalid: { raw: string; error: string }[] = [];
  const seen = new Set<string>();

  for (const [idx, raw] of lines.entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const compact = line.replace(/\s+/g, '');
    const at = compact.indexOf('@');
    let email = '';
    let password = '';
    if (at !== -1) {
      const cut = compact.indexOf(':', at);
      if (cut !== -1) {
        email = compact.slice(0, cut).toLowerCase();
        password = compact.slice(cut + 1);
      } else {
        email = compact.slice(0, -16).toLowerCase();
        password = compact.slice(-16);
      }
    }
    const label = GMAIL_RE.test(email) ? email : `Line ${idx + 1}`;
    if (!GMAIL_RE.test(email)) {
      invalid.push({ raw: label, error: 'Not a valid Gmail address.' });
      continue;
    }
    if (!/^[a-z]{16}$/i.test(password)) {
      invalid.push({ raw: label, error: 'App password must be 16 letters.' });
      continue;
    }
    if (seen.has(email)) {
      invalid.push({ raw: label, error: 'Duplicate account in list.' });
      continue;
    }
    seen.add(email);
    valid.push({ email, password });
  }

  let created = 0;
  for (const entry of valid) {
    const res = await store.addAccount(entry.email, entry.password);
    if (res.created) created += 1;
  }

  return NextResponse.json({ created, skipped: valid.length - created, invalid });
}
