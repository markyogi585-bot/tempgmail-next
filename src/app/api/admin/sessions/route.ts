import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/adminAuth';
import { store } from '@/lib/store';

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  }
  const now = Date.now();
  const aliases = await store.getActiveAliases();
  return NextResponse.json({
    sessions: aliases
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 200)
      .map((s) => ({
        alias: s.address,
        accountId: s.accountId,
        type: s.type,
        ip: s.ip,
        createdAt: s.createdAt,
        expiresIn: Math.max(0, Math.round((s.expiresAt - now) / 1000)),
      })),
  });
}
