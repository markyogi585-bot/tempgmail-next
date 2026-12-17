import { NextResponse } from 'next/server';
import { config } from '@/lib/config';
import { ALIAS_TYPES } from '@/lib/mailbox';
import { store } from '@/lib/store';

export async function GET() {
  return NextResponse.json({
    mode: config.imap.mock ? 'demo' : 'live',
    backend: store.isSupabase() ? 'supabase' : 'memory',
    types: ALIAS_TYPES,
    ttlMinutes: config.ttlMinutes,
    browserCheckSiteKey: config.turnstile.siteKey,
  });
}
