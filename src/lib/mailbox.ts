import crypto from 'crypto';

export type AliasType = 'dot' | 'normal' | 'plus' | 'googlemail';
export const ALIAS_TYPES: AliasType[] = ['dot', 'normal', 'plus', 'googlemail'];

export function localPart(email: string): string {
  const at = email.lastIndexOf('@');
  return at === -1 ? email : email.slice(0, at);
}

function dotVariant(baseLocal: string): string | null {
  const chars = [...baseLocal.replace(/\./g, '')];
  if (chars.length < 3) return null;
  const out = [chars[0]];
  for (let i = 1; i < chars.length; i += 1) {
    if (crypto.randomInt(100) < 35) out.push('.');
    out.push(chars[i]);
  }
  const candidate = out.join('');
  return candidate === baseLocal ? null : candidate;
}

function plusVariant(baseLocal: string): string {
  return `${baseLocal}+${crypto.randomBytes(3).toString('hex')}`;
}

export function generateAlias(
  accountEmail: string,
  type: AliasType,
  isTaken: (candidate: string) => boolean,
): string | null {
  const base = accountEmail.toLowerCase();
  const local = localPart(base);
  const cleanLocal = local.replace(/\./g, '');
  const domain = base.slice(base.lastIndexOf('@') + 1);

  if (type === 'normal') {
    const candidate = `${cleanLocal}@${domain}`;
    return isTaken(candidate) ? null : candidate;
  }

  for (let attempt = 0; attempt < 40; attempt += 1) {
    let candidate: string | null = null;
    if (type === 'dot') {
      const variant = dotVariant(local);
      if (variant) candidate = `${variant}@${domain}`;
    } else if (type === 'plus') {
      candidate = `${plusVariant(cleanLocal)}@${domain}`;
    } else {
      candidate = attempt === 0 ? `${cleanLocal}@googlemail.com` : `${plusVariant(cleanLocal)}@googlemail.com`;
    }
    if (candidate && !isTaken(candidate)) return candidate;
  }
  return null;
}

export function randomToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}
