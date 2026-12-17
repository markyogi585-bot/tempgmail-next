import crypto from 'crypto';
import { cookies } from 'next/headers';
import { config } from './config';
import { safeEqual } from './mailbox';

export const ADMIN_COOKIE = 'tg_admin';
const SESSION_MS = 12 * 60 * 60 * 1000;

function secret(): string {
  return config.sessionSecret || config.adminPassword || 'dev-secret';
}

function sign(value: string): string {
  return crypto.createHmac('sha256', secret()).update(value).digest('base64url');
}

export function makeAdminCookieValue(): string {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + SESSION_MS })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const jar = await cookies();
  const raw = jar.get(ADMIN_COOKIE)?.value;
  if (!raw) return false;
  const [payload, sig] = raw.split('.');
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Boolean(data.exp && data.exp > Date.now());
  } catch {
    return false;
  }
}
