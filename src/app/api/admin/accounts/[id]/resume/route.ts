import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/adminAuth';
import { testImapConnection } from '@/lib/imap';
import { store } from '@/lib/store';

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  }
  const { id } = await context.params;
  const account = await store.getAccount(id);
  if (!account) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
  await store.updateAccount(id, { paused: false, status: 'connecting' });
  await testImapConnection(account);
  return NextResponse.json({ ok: true });
}
