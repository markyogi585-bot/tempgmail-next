import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/adminAuth';
import { testImapConnection } from '@/lib/imap';
import { store } from '@/lib/store';

const GMAIL_RE = /^[a-z0-9](?:[a-z0-9.+_-]*[a-z0-9])?@(gmail|googlemail)\.com$/i;

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  }
  const [accounts, aliases] = await Promise.all([store.getAccounts(), store.getActiveAliases()]);
  return NextResponse.json({
    accounts: accounts.map((a) => ({
      id: a.id,
      email: a.email,
      status: a.paused ? 'paused' : a.status,
      paused: a.paused,
      lastError: a.lastError,
      lastSeenAt: a.lastSeenAt,
      lastUsedAt: a.lastUsedAt,
      activeAliases: aliases.filter((x) => x.accountId === a.id).length,
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '').replace(/\s+/g, '');
  if (!GMAIL_RE.test(email)) {
    return NextResponse.json({ error: 'Enter a valid Gmail address.' }, { status: 400 });
  }
  if (!/^[a-z]{16}$/i.test(password)) {
    return NextResponse.json({ error: 'App password must be 16 letters (spaces optional).' }, { status: 400 });
  }
  const res = await store.addAccount(email, password);
  if (res.created) {
    await testImapConnection(res.account);
  }
  return NextResponse.json({
    created: res.created,
    account: { id: res.account.id, email: res.account.email, status: res.account.status },
  });
}
