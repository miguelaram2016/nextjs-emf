import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const COOKIE = '__Host-elmar-admin';
export const SESSION_SECONDS = 8 * 60 * 60;
const password = () => process.env.CONTACT_SECURITY_ADMIN_PASSWORD;
export const configured = () => typeof password() === 'string' && password().length >= 12;
const digest = value => createHash('sha256').update(value).digest();
const equal = (a,b) => timingSafeEqual(digest(a), digest(b));
const signature = value => createHmac('sha256', password()).update('elmar-admin-v1:' + value).digest('base64url');
export function checkLogin(username, supplied) {
  return configured() && typeof supplied === 'string' && supplied.length <= 1024 && username === 'admin' && equal(supplied, password());
}
export function newSession(now = Date.now()) {
  if (!configured()) throw new Error('Admin not configured');
  const payload = JSON.stringify({ exp: now + SESSION_SECONDS * 1000, nonce: randomBytes(24).toString('base64url') });
  const encoded = Buffer.from(payload).toString('base64url');
  return encoded + '.' + signature(encoded);
}
export function validSession(token, now = Date.now()) {
  if (!configured() || typeof token !== 'string' || token.length > 1024) return false;
  const [payload, mac, extra] = token.split('.');
  if (!payload || !mac || extra !== undefined || !equal(mac, signature(payload))) return false;
  try { const data = JSON.parse(Buffer.from(payload,'base64url').toString('utf8')); return Number.isSafeInteger(data.exp) && data.exp > now && data.exp <= now + SESSION_SECONDS*1000; }
  catch { return false; }
}
export function authenticated(request) {
  return validSession(request.cookies?.get(COOKIE)?.value);
}
export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  return origin === new URL(request.url).origin || ['https://elmarfitness.com','https://www.elmarfitness.com'].includes(origin);
}
export const cookieOptions = { httpOnly:true, secure:true, sameSite:'strict', path:'/', maxAge:SESSION_SECONDS };
export const noStore = { 'Cache-Control':'private, no-store', 'X-Robots-Tag':'noindex, nofollow' };
