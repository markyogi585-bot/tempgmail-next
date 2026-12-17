import { NextRequest, NextResponse } from 'next/server';
import { fetchAccountMessages } from '@/lib/imap';
import { sha256 } from '@/lib/mailbox';
import { store } from '@/lib/store';

export async function GET(req: NextRequest) {
  const alias = req.headers.get('x-alias') || '';
  const token = req.headers.get('x-token') || '';
  const record = await store.findAlias(alias, sha256(token));
  if (!record) return NextResponse.json({ error: 'Address expired. Generate a new one.' }, { status: 401 });

  const account = await store.getAccount(record.accountId);
  if (account) {
    await fetchAccountMessages(account);
  }

  const msgs = await store.getMessagesForAddress(record.accountId, record.address);
  return NextResponse.json({
    expiresAt: record.expiresAt,
    messages: msgs.map((m) => ({
      id: m.id,
      from: m.hidden ? 'hidden' : m.from,
      subject: m.hidden ? 'Message hidden' : m.subject,
      date: m.date,
      preview: m.hidden ? '' : m.preview,
      code: m.hidden ? null : m.code,
    })),
  });
}
