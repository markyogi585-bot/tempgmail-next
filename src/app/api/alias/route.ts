import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { config } from '@/lib/config';
import { ALIAS_TYPES, AliasType, generateAlias, randomToken, sha256 } from '@/lib/mailbox';
import { store } from '@/lib/store';

const rateBuckets = new Map<string, number[]>();

function clientIp(req: NextRequest): string {
  return (
    req.headers.get('cf-connecting-ip')?.split(',')[0]?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    ''
  );
}

function rateLimited(ip: string): boolean {
  if (!ip) return false;
  const now = Date.now();
  const windowStart = now - 3600_000;
  const hits = (rateBuckets.get(ip) || []).filter((t) => t > windowStart);
  rateBuckets.set(ip, hits);
  if (hits.length >= config.maxInboxesPerHour) return true;
  hits.push(now);
  return false;
}

async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  if (!config.turnstile.secret) return true;
  if (!token) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: config.turnstile.secret, response: token, remoteip: ip }),
    });
    const data = await res.json();
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const type = (body.type || 'dot') as AliasType;
  if (!ALIAS_TYPES.includes(type)) {
    return NextResponse.json({ error: 'Unknown address type.' }, { status: 400 });
  }

  const ip = clientIp(req);
  if (!(await verifyTurnstile(String(body.turnstileToken || ''), ip))) {
    return NextResponse.json({ error: 'Complete Cloudflare verification and try again.' }, { status: 403 });
  }
  if (rateLimited(ip)) {
    return NextResponse.json({ error: 'Too many inboxes. Try again later.' }, { status: 429 });
  }

  const accounts = (await store.getAccounts()).filter((a) => !a.paused && a.status !== 'rejected');
  if (!accounts.length) {
    return NextResponse.json({ error: 'No mailbox capacity right now. Add Gmail accounts in /bigboss.' }, { status: 503 });
  }
  accounts.sort((a, b) => {
    const r = (x: typeof a) => (x.status === 'connected' ? 0 : 1);
    return r(a) - r(b) || a.lastUsedAt - b.lastUsedAt;
  });

  const active = await store.getActiveAliases();
  const taken = new Set(active.map((a) => a.address.toLowerCase()));

  let chosenAccount = accounts[0];
  let address: string | null = null;
  for (const acc of accounts) {
    const candidate = generateAlias(acc.email, type, (c) => taken.has(c.toLowerCase()));
    if (candidate) {
      chosenAccount = acc;
      address = candidate;
      break;
    }
  }
  if (!address) {
    return NextResponse.json({ error: 'Could not allocate an address for this mode.' }, { status: 503 });
  }

  const token = randomToken();
  const now = Date.now();
  const expiresAt = now + config.ttlMinutes * 60_000;

  await store.addAlias({
    address,
    tokenHash: sha256(token),
    accountId: chosenAccount.id,
    type,
    ip,
    createdAt: now,
    expiresAt,
  });
  await store.updateAccount(chosenAccount.id, { lastUsedAt: now });

  if (config.imap.mock) {
    await store.saveMessages([
      {
        id: crypto.randomUUID(),
        accountId: chosenAccount.id,
        uid: now,
        messageId: `${address}:${now}`,
        from: 'no-reply@example.test',
        fromName: 'Demo Sender',
        to: [address.toLowerCase()],
        subject: 'Your verification code is 482913',
        date: new Date().toISOString(),
        html: '<p>Your verification code is <b>482913</b>.</p>',
        text: 'Your verification code is 482913.',
        preview: 'Your verification code is 482913.',
        code: '482913',
        hidden: false,
        createdAt: now,
      },
    ]);
  }

  return NextResponse.json({ alias: address, token, expiresAt, type });
}

export async function DELETE(req: NextRequest) {
  const alias = req.headers.get('x-alias') || '';
  const token = req.headers.get('x-token') || '';
  const record = await store.findAlias(alias, sha256(token));
  if (!record) return NextResponse.json({ error: 'Address expired.' }, { status: 401 });
  await store.dropAlias(record.address);
  return NextResponse.json({ ok: true });
}
