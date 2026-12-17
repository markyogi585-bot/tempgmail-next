import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, makeAdminCookieValue } from '@/lib/adminAuth';
import { config } from '@/lib/config';
import { safeEqual } from '@/lib/mailbox';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const password = String(body.password || '');
  if (!config.adminPassword) {
    return NextResponse.json({ error: 'ADMIN_PASSWORD is not configured.' }, { status: 500 });
  }
  if (!safeEqual(password, config.adminPassword)) {
    return NextResponse.json({ error: 'Wrong password.' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, makeAdminCookieValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    sameSite: 'lax',
    maxAge: 12 * 60 * 60,
  });
  return res;
}
