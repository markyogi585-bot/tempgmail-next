import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/adminAuth';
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
  await store.updateAccount(id, { paused: true, status: 'paused' });
  return NextResponse.json({ ok: true });
}
