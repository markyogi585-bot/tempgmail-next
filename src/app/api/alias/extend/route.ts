import { NextRequest, NextResponse } from 'next/server';
import { config } from '@/lib/config';
import { sha256 } from '@/lib/mailbox';
import { store } from '@/lib/store';

export async function POST(req: NextRequest) {
  const alias = req.headers.get('x-alias') || '';
  const token = req.headers.get('x-token') || '';
  const record = await store.findAlias(alias, sha256(token));
  if (!record) return NextResponse.json({ error: 'Address expired. Generate a new one.' }, { status: 401 });
  const expiresAt = Math.max(record.expiresAt, Date.now()) + config.extendMinutes * 60_000;
  await store.extendAlias(record.address, expiresAt);
  return NextResponse.json({ expiresAt });
}
