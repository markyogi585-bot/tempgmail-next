import crypto from 'crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from './config';

export interface AccountRecord {
  id: string;
  email: string;
  password: string;
  status: string;
  paused: boolean;
  lastError: string | null;
  lastSeenAt: number;
  lastUsedAt: number;
  createdAt: number;
}

export interface AliasRecord {
  address: string;
  tokenHash: string;
  accountId: string;
  type: string;
  ip: string;
  createdAt: number;
  expiresAt: number;
}

export interface CachedMessage {
  id: string;
  accountId: string;
  uid: number;
  messageId: string;
  from: string;
  fromName: string;
  to: string[];
  subject: string;
  date: string;
  html: string;
  text: string;
  preview: string;
  code: string | null;
  hidden: boolean;
  createdAt: number;
}

const cipher = (() => {
  if (!config.appSecret) {
    return {
      encrypt: (v: string) => v,
      decrypt: (v: string) => v,
    };
  }
  const key = crypto.createHash('sha256').update(config.appSecret).digest();
  return {
    encrypt(value: string) {
      const iv = crypto.randomBytes(12);
      const enc = crypto.createCipheriv('aes-256-gcm', key, iv);
      const out = Buffer.concat([enc.update(String(value), 'utf8'), enc.final()]);
      return `gcm:${iv.toString('base64')}:${enc.getAuthTag().toString('base64')}:${out.toString('base64')}`;
    },
    decrypt(value: string) {
      if (!String(value).startsWith('gcm:')) return value;
      const [, ivB64, tagB64, dataB64] = String(value).split(':');
      const dec = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
      dec.setAuthTag(Buffer.from(tagB64, 'base64'));
      return Buffer.concat([dec.update(Buffer.from(dataB64, 'base64')), dec.final()]).toString('utf8');
    },
  };
})();

class MemoryFallback {
  accounts: AccountRecord[] = [
    {
      id: 'f4d482ce-4624-44d8-9ef5-af4722469f2f',
      email: 'john.doe@gmail.com',
      password: 'abcdefghijklmnop',
      status: 'connected',
      paused: false,
      lastError: null,
      lastSeenAt: 0,
      lastUsedAt: 0,
      createdAt: Date.now(),
    },
    {
      id: '252bd5f2-7f9c-4737-8e1a-c25a49b99235',
      email: 'jane.roe@gmail.com',
      password: 'abcdefghijklmnop',
      status: 'connected',
      paused: false,
      lastError: null,
      lastSeenAt: 0,
      lastUsedAt: 0,
      createdAt: Date.now(),
    },
  ];
  aliases: AliasRecord[] = [];
  messages: CachedMessage[] = [];
}

const g = globalThis as unknown as { __tgMem?: MemoryFallback };
if (!g.__tgMem) g.__tgMem = new MemoryFallback();

function sb(): SupabaseClient | null {
  if (!config.supabase.url || !config.supabase.serviceKey) return null;
  return createClient(config.supabase.url, config.supabase.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const store = {
  isSupabase: () => Boolean(config.supabase.url && config.supabase.serviceKey),

  decryptPassword: (acc: AccountRecord) => cipher.decrypt(acc.password),

  async getAccounts(): Promise<AccountRecord[]> {
    const client = sb();
    if (!client) return g.__tgMem!.accounts;
    const { data, error } = await client.from('tg_accounts').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    return (data || []).map((r) => ({
      id: r.id,
      email: r.email,
      password: r.password,
      status: r.status,
      paused: Boolean(r.paused),
      lastError: r.last_error,
      lastSeenAt: Number(r.last_seen_at || 0),
      lastUsedAt: Number(r.last_used_at || 0),
      createdAt: Number(r.created_at || 0),
    }));
  },

  async getAccount(id: string): Promise<AccountRecord | null> {
    const all = await this.getAccounts();
    return all.find((a) => a.id === id) || null;
  },

  async addAccount(email: string, password: string): Promise<{ account: AccountRecord; created: boolean }> {
    const normalized = email.toLowerCase();
    const existing = (await this.getAccounts()).find((a) => a.email === normalized);
    if (existing) return { account: existing, created: false };

    const account: AccountRecord = {
      id: crypto.randomUUID(),
      email: normalized,
      password: cipher.encrypt(password),
      status: 'pending',
      paused: false,
      lastError: null,
      lastSeenAt: 0,
      lastUsedAt: 0,
      createdAt: Date.now(),
    };

    const client = sb();
    if (!client) {
      g.__tgMem!.accounts.push(account);
      return { account, created: true };
    }
    const { error } = await client.from('tg_accounts').insert({
      id: account.id,
      email: account.email,
      password: account.password,
      status: account.status,
      paused: account.paused,
      last_error: account.lastError,
      last_seen_at: account.lastSeenAt,
      last_used_at: account.lastUsedAt,
      created_at: account.createdAt,
    });
    if (error) throw error;
    return { account, created: true };
  },

  async updateAccount(id: string, patch: Partial<AccountRecord>): Promise<void> {
    const client = sb();
    if (!client) {
      const acc = g.__tgMem!.accounts.find((a) => a.id === id);
      if (acc) Object.assign(acc, patch);
      return;
    }
    const row: Record<string, unknown> = {};
    if ('status' in patch) row.status = patch.status;
    if ('paused' in patch) row.paused = Boolean(patch.paused);
    if ('lastError' in patch) row.last_error = patch.lastError;
    if ('lastSeenAt' in patch) row.last_seen_at = patch.lastSeenAt;
    if ('lastUsedAt' in patch) row.last_used_at = patch.lastUsedAt;
    if (Object.keys(row).length) {
      await client.from('tg_accounts').update(row).eq('id', id);
    }
  },

  async removeAccount(id: string): Promise<void> {
    const client = sb();
    if (!client) {
      g.__tgMem!.accounts = g.__tgMem!.accounts.filter((a) => a.id !== id);
      g.__tgMem!.aliases = g.__tgMem!.aliases.filter((a) => a.accountId !== id);
      g.__tgMem!.messages = g.__tgMem!.messages.filter((m) => m.accountId !== id);
      return;
    }
    await client.from('tg_accounts').delete().eq('id', id);
  },

  async pruneExpiredAliases(): Promise<void> {
    const now = Date.now();
    const client = sb();
    if (!client) {
      g.__tgMem!.aliases = g.__tgMem!.aliases.filter((a) => a.expiresAt > now);
      return;
    }
    await client.from('tg_aliases').delete().lte('expires_at', now);
  },

  async getActiveAliases(): Promise<AliasRecord[]> {
    const now = Date.now();
    const client = sb();
    if (!client) {
      g.__tgMem!.aliases = g.__tgMem!.aliases.filter((a) => a.expiresAt > now);
      return g.__tgMem!.aliases;
    }
    const { data, error } = await client.from('tg_aliases').select('*').gt('expires_at', now);
    if (error) throw error;
    return (data || []).map((r) => ({
      address: r.address,
      tokenHash: r.token_hash,
      accountId: r.account_id,
      type: r.type,
      ip: r.ip || '',
      createdAt: Number(r.created_at),
      expiresAt: Number(r.expires_at),
    }));
  },

  async addAlias(record: AliasRecord): Promise<void> {
    const client = sb();
    if (!client) {
      g.__tgMem!.aliases.push(record);
      return;
    }
    const { error } = await client.from('tg_aliases').upsert({
      address: record.address,
      token_hash: record.tokenHash,
      account_id: record.accountId,
      type: record.type,
      ip: record.ip,
      created_at: record.createdAt,
      expires_at: record.expiresAt,
    });
    if (error) throw error;
  },

  async findAlias(address: string, tokenHash: string): Promise<AliasRecord | null> {
    const wanted = String(address || '').toLowerCase();
    const now = Date.now();
    const client = sb();
    if (!client) {
      return (
        g.__tgMem!.aliases.find(
          (a) => a.address === wanted && a.tokenHash === tokenHash && a.expiresAt > now,
        ) || null
      );
    }
    const { data } = await client
      .from('tg_aliases')
      .select('*')
      .eq('address', wanted)
      .eq('token_hash', tokenHash)
      .gt('expires_at', now)
      .maybeSingle();
    if (!data) return null;
    return {
      address: data.address,
      tokenHash: data.token_hash,
      accountId: data.account_id,
      type: data.type,
      ip: data.ip || '',
      createdAt: Number(data.created_at),
      expiresAt: Number(data.expires_at),
    };
  },

  async extendAlias(address: string, expiresAt: number): Promise<void> {
    const client = sb();
    if (!client) {
      const item = g.__tgMem!.aliases.find((a) => a.address === address);
      if (item) item.expiresAt = expiresAt;
      return;
    }
    await client.from('tg_aliases').update({ expires_at: expiresAt }).eq('address', address);
  },

  async dropAlias(address: string): Promise<void> {
    const client = sb();
    if (!client) {
      g.__tgMem!.aliases = g.__tgMem!.aliases.filter((a) => a.address !== address);
      return;
    }
    await client.from('tg_aliases').delete().eq('address', address);
  },

  async getExistingUids(accountId: string): Promise<Set<number>> {
    const client = sb();
    if (!client) {
      return new Set(
        g.__tgMem!.messages.filter((m) => m.accountId === accountId).map((m) => m.uid),
      );
    }
    const { data } = await client
      .from('tg_messages_cache')
      .select('uid')
      .eq('account_id', accountId)
      .order('created_at', { ascending: false })
      .limit(100);
    return new Set((data || []).map((r) => Number(r.uid || 0)));
  },

  async saveMessages(msgs: CachedMessage[]): Promise<void> {
    if (!msgs.length) return;
    const client = sb();
    if (!client) {
      for (const m of msgs) {
        if (!g.__tgMem!.messages.some((x) => x.messageId === m.messageId && x.accountId === m.accountId)) {
          g.__tgMem!.messages.unshift(m);
        }
      }
      g.__tgMem!.messages = g.__tgMem!.messages.slice(0, 200);
      return;
    }
    const rows = msgs.map((m) => ({
      id: m.id,
      account_id: m.accountId,
      uid: m.uid,
      message_id: m.messageId,
      from_addr: m.from,
      from_name: m.fromName,
      to_addrs: m.to,
      subject: m.subject,
      date_iso: m.date,
      html: m.html,
      text_body: m.text,
      preview: m.preview,
      code: m.code,
      hidden: m.hidden,
      created_at: m.createdAt,
    }));
    await client.from('tg_messages_cache').upsert(rows, { onConflict: 'id' });
  },

  async getMessagesForAddress(accountId: string, address: string): Promise<CachedMessage[]> {
    const wanted = address.toLowerCase();
    const client = sb();
    if (!client) {
      return g.__tgMem!.messages.filter(
        (m) => m.accountId === accountId && m.to.includes(wanted),
      );
    }
    const { data, error } = await client
      .from('tg_messages_cache')
      .select('*')
      .eq('account_id', accountId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data || [])
      .map((r) => ({
        id: r.id,
        accountId: r.account_id,
        uid: Number(r.uid || 0),
        messageId: r.message_id,
        from: r.from_addr,
        fromName: r.from_name,
        to: Array.isArray(r.to_addrs) ? r.to_addrs : [],
        subject: r.subject,
        date: r.date_iso,
        html: r.html,
        text: r.text_body,
        preview: r.preview,
        code: r.code,
        hidden: Boolean(r.hidden),
        createdAt: Number(r.created_at),
      }))
      .filter((m) => m.to.includes(wanted));
  },

  async getMessageById(accountId: string, id: string): Promise<CachedMessage | null> {
    const client = sb();
    if (!client) {
      return g.__tgMem!.messages.find((m) => m.accountId === accountId && m.id === id) || null;
    }
    const { data } = await client
      .from('tg_messages_cache')
      .select('*')
      .eq('account_id', accountId)
      .eq('id', id)
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      accountId: data.account_id,
      uid: Number(data.uid || 0),
      messageId: data.message_id,
      from: data.from_addr,
      fromName: data.from_name,
      to: Array.isArray(data.to_addrs) ? data.to_addrs : [],
      subject: data.subject,
      date: data.date_iso,
      html: data.html,
      text: data.text_body,
      preview: data.preview,
      code: data.code,
      hidden: Boolean(data.hidden),
      createdAt: Number(data.created_at),
    };
  },
};
