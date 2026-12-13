import crypto from 'node:crypto';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'kp_admin_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 ชั่วโมง

function getSigningSecret(): string | null {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PIN;
  return secret && secret.length > 0 ? secret : null;
}

function sign(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyAdminPin(pin: string): boolean {
  const expected = process.env.ADMIN_PIN;
  if (!expected || !pin) return false;
  return safeEqual(pin, expected);
}

export function createAdminSessionToken(): string {
  const secret = getSigningSecret();
  if (!secret) throw new Error('ยังไม่ได้ตั้งค่า ADMIN_PIN ในระบบ');
  const expiresAt = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const payload = String(expiresAt);
  const signature = sign(payload, secret);
  return `${payload}.${signature}`;
}

export function verifyAdminSessionToken(token?: string): boolean {
  if (!token) return false;
  const secret = getSigningSecret();
  if (!secret) return false;

  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;

  const payload = token.slice(0, dotIdx);
  const signature = token.slice(dotIdx + 1);
  const expectedSig = sign(payload, secret);

  if (!safeEqual(signature, expectedSig)) return false;

  const expiresAt = Number(payload);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false;

  return true;
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export async function setAdminSessionCookie(): Promise<void> {
  const token = createAdminSessionToken();
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}
