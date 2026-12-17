import { NextRequest, NextResponse } from 'next/server';
import { sha256 } from '@/lib/mailbox';
import { store } from '@/lib/store';

function sanitizeEmailHtml(raw: string): string {
  return String(raw || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Block remote tracking images by default
    .replace(/(<img\b[^>]*?)\ssrc\s*=\s*(["'])(https?:\/\/[^"']+)\2/gi, '$1 data-blocked-src=$2$3$2 alt="[blocked remote image]"');
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const alias = req.headers.get('x-alias') || '';
  const token = req.headers.get('x-token') || '';
  const record = await store.findAlias(alias, sha256(token));
  if (!record) return NextResponse.json({ error: 'Address expired. Generate a new one.' }, { status: 401 });

  const { id } = await context.params;
  const msg = await store.getMessageById(record.accountId, id);
  if (!msg || !msg.to.includes(record.address.toLowerCase())) {
    return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
  }
  if (msg.hidden) {
    return NextResponse.json({
      id: msg.id,
      from: 'hidden',
      subject: 'Message hidden',
      date: msg.date,
      html: '<p>This sender is hidden.</p>',
      text: 'This sender is hidden.',
      code: null,
    });
  }
  return NextResponse.json({
    id: msg.id,
    from: msg.from,
    fromName: msg.fromName,
    subject: msg.subject,
    date: msg.date,
    html: sanitizeEmailHtml(msg.html),
    text: msg.text,
    code: msg.code,
  });
}
