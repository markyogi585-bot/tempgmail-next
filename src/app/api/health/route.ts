import { NextResponse } from 'next/server';
import { store } from '@/lib/store';

export async function GET() {
  try {
    const [accounts, aliases] = await Promise.all([store.getAccounts(), store.getActiveAliases()]);
    const healthy = accounts.filter((a) => !a.paused && a.status !== 'rejected').length;
    const connected = accounts.filter((a) => !a.paused && a.status === 'connected').length;
    return NextResponse.json({
      ok: healthy > 0,
      status: healthy > 0 ? 'operational' : 'degraded',
      healthyAccounts: healthy,
      connectedAccounts: connected,
      totalAccounts: accounts.length,
      activeSessions: aliases.length,
      backend: store.isSupabase() ? 'supabase' : 'memory',
      timestamp: Date.now(),
    });
  } catch {
    return NextResponse.json({ ok: false, status: 'error' }, { status: 500 });
  }
}
