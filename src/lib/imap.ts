import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { config } from './config';
import { sha256 } from './mailbox';
import { AccountRecord, CachedMessage, store } from './store';

const CODE_PATTERNS = [
  /(?:code|otp|pin|passcode|verification(?:\s+code)?|token)\s*(?:is|:|#|-)?\s*\b([A-Z]{1,3}-\d{4,8})\b/i,
  /(?:code|otp|pin|passcode|verification(?:\s+code)?|token)\s*(?:is|:|#|-)?\s*\b((?=[A-Z0-9]*\d)[A-Z0-9]{5,8})\b/i,
  /\b([A-Z]{1,2}-\d{4,8})\b/,
  /\b(\d{6})\b/,
  /\b(\d{4,8})\b/,
];

export function extractCode(subject: string, text: string): string | null {
  const hay = `${subject || ''}\n${text || ''}`;
  for (const pattern of CODE_PATTERNS) {
    const match = hay.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function isHidden(from: string): boolean {
  const at = String(from || '').lastIndexOf('@');
  const domain = at === -1 ? '' : String(from).slice(at + 1).toLowerCase();
  if (!domain) return false;
  return config.hideDomains.some((bad) => domain === bad || domain.endsWith(`.${bad}`));
}

export async function testImapConnection(account: AccountRecord): Promise<{ ok: boolean; status: string; error?: string }> {
  if (config.imap.mock) {
    await store.updateAccount(account.id, { status: 'connected', lastError: null });
    return { ok: true, status: 'connected' };
  }
  const client = new ImapFlow({
    host: config.imap.host,
    port: config.imap.port,
    secure: config.imap.secure,
    auth: { user: account.email, pass: store.decryptPassword(account) },
    logger: false,
  });
  try {
    await client.connect();
    await client.logout();
    await store.updateAccount(account.id, { status: 'connected', lastError: null });
    return { ok: true, status: 'connected' };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const status = /auth|credential|invalid/i.test(message) ? 'rejected' : 'error';
    await store.updateAccount(account.id, { status, lastError: message });
    return { ok: false, status, error: message };
  }
}

export async function fetchAccountMessages(account: AccountRecord): Promise<void> {
  if (config.imap.mock || account.paused) return;
  const client = new ImapFlow({
    host: config.imap.host,
    port: config.imap.port,
    secure: config.imap.secure,
    auth: { user: account.email, pass: store.decryptPassword(account) },
    connectionTimeout: 8000,
    greetingTimeout: 5000,
    logger: false,
  });

  let lock: { release: () => void } | undefined;
  try {
    await client.connect();
    lock = await client.getMailboxLock('INBOX');
    const total = client.mailbox && typeof client.mailbox === 'object' ? client.mailbox.exists || 0 : 0;
    if (!total) {
      await store.updateAccount(account.id, { status: 'connected', lastSeenAt: Date.now(), lastError: null });
      return;
    }

    const startSeq = Math.max(1, total - config.imap.historyOnConnect + 1);
    const knownUids = await store.getExistingUids(account.id);
    const newUids: number[] = [];

    for await (const header of client.fetch(`${startSeq}:*`, { uid: true })) {
      if (header.uid && !knownUids.has(header.uid)) {
        newUids.push(header.uid);
      }
    }

    if (!newUids.length) {
      await store.updateAccount(account.id, { status: 'connected', lastSeenAt: Date.now(), lastError: null });
      return;
    }

    const parsedBatch: CachedMessage[] = [];
    for await (const raw of client.fetch(newUids, { uid: true, source: true, internalDate: true }, { uid: true })) {
      if (!raw.source) continue;
      const parsed = await simpleParser(raw.source);
      const to: string[] = [];
      for (const field of [parsed.to, parsed.cc]) {
        const list = Array.isArray(field) ? field : field ? [field] : [];
        for (const entry of list) {
          for (const mb of entry.value || []) {
            if (mb.address) to.push(mb.address.toLowerCase());
          }
        }
      }
      const from = parsed.from?.value?.[0] || { address: '', name: '' };
      const text = parsed.text || '';
      const messageId = parsed.messageId || `${account.id}:${raw.uid}`;
      const detId = sha256(`${account.id}:${messageId}`).slice(0, 32);

      parsedBatch.push({
        id: detId,
        accountId: account.id,
        uid: raw.uid,
        messageId,
        from: (from.address || '').toLowerCase(),
        fromName: from.name || '',
        to,
        subject: parsed.subject || '(no subject)',
        date: new Date(parsed.date || raw.internalDate || Date.now()).toISOString(),
        html: typeof parsed.html === 'string' ? parsed.html : '',
        text,
        preview: text.replace(/\s+/g, ' ').trim().slice(0, 160),
        code: extractCode(parsed.subject || '', text),
        hidden: isHidden(from.address || ''),
        createdAt: parsed.date ? parsed.date.getTime() : Date.now(),
      });
    }

    await store.saveMessages(parsedBatch);
    await store.updateAccount(account.id, { status: 'connected', lastSeenAt: Date.now(), lastError: null });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const status = /auth|credential|invalid/i.test(message) ? 'rejected' : 'error';
    await store.updateAccount(account.id, { status, lastError: message });
  } finally {
    try {
      lock?.release();
    } catch {
      /* ignore */
    }
    try {
      await client.logout();
    } catch {
      /* ignore */
    }
  }
}
