import { NextRequest, NextResponse } from 'next/server';
import { fetchAccountMessages } from '@/lib/imap';
import { sha256 } from '@/lib/mailbox';
import { store } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const alias = req.nextUrl.searchParams.get('alias') || req.headers.get('x-alias') || '';
  const token = req.nextUrl.searchParams.get('token') || req.headers.get('x-token') || '';
  const record = await store.findAlias(alias, sha256(token));
  if (!record) {
    return NextResponse.json({ error: 'Address expired.' }, { status: 401 });
  }

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };

      const syncAndPush = async () => {
        if (closed) return;
        if (record.expiresAt <= Date.now()) {
          sendEvent('expired', {});
          closed = true;
          try {
            controller.close();
          } catch {
            /* ignore */
          }
          return;
        }
        const t0 = performance.now();
        const account = await store.getAccount(record.accountId);
        if (account) {
          await fetchAccountMessages(account);
        }
        const msgs = await store.getMessagesForAddress(record.accountId, record.address);
        const syncMs = Math.round(performance.now() - t0);
        sendEvent('messages', {
          expiresAt: record.expiresAt,
          syncMs,
          messages: msgs.map((m) => ({
            id: m.id,
            from: m.hidden ? 'hidden' : m.from,
            subject: m.hidden ? 'Message hidden' : m.subject,
            date: m.date,
            preview: m.hidden ? '' : m.preview,
            code: m.hidden ? null : m.code,
          })),
        });
      };

      await syncAndPush();

      const interval = setInterval(() => {
        if (closed) {
          clearInterval(interval);
          return;
        }
        syncAndPush();
      }, 2500);

      req.signal.addEventListener('abort', () => {
        closed = true;
        clearInterval(interval);
        try {
          controller.close();
        } catch {
          /* ignore */
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
