import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/adminAuth';
import { store } from '@/lib/store';

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  }
  const [accounts, aliases] = await Promise.all([store.getAccounts(), store.getActiveAliases()]);
  const now = Date.now();
  return NextResponse.json({
    accounts: accounts.length,
    connected: accounts.filter((a) => a.status === 'connected').length,
    paused: accounts.filter((a) => a.paused).length,
    activeAliases: aliases.length,
    allocationsLastHour: aliases.filter((a) => a.createdAt > now - 3600_000).length,
    backend: store.isSupabase() ? 'supabase' : 'memory',
  });
}
