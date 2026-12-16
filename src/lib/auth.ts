import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

export const SESSION_COOKIE = 'ysr_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const USERS: Record<string, { password: string; displayName: string }> = {
  yasar: { password: 'yasar', displayName: 'Yaşar' },
  cihat: { password: 'cihat', displayName: 'Cihat' },
  harun: { password: 'harun', displayName: 'Harun' },
  nurullah: { password: 'nurullah', displayName: 'Nurullah' },
};

function getSecret(): string {
  return process.env.AUTH_SECRET || 'ysr-depo-dev-secret';
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
}

export function validateCredentials(
  username: string,
  password: string
): { username: string; displayName: string } | null {
  const key = username.trim().toLowerCase();
  const user = USERS[key];
  if (!user || user.password !== password) return null;
  return { username: key, displayName: user.displayName };
}

export function createSessionToken(username: string): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ u: username, exp })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined | null): { username: string; displayName: string } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = sign(payload);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { u?: string; exp?: number };
    if (!data.u || !data.exp || Date.now() > data.exp) return null;
    const user = USERS[data.u];
    if (!user) return null;
    return { username: data.u, displayName: user.displayName };
  } catch {
    return null;
  }
}

export function getSessionFromRequest(request: NextRequest): { username: string; displayName: string } | null {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export function requireAuth(
  request: NextRequest
): { username: string; displayName: string } | NextResponse {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: 'Oturum açmanız gerekiyor.' }, { status: 401 });
  }
  return session;
}
