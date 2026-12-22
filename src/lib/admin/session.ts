import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

const NAME = 'ahoc_staff_preview';
const TTL = 60 * 60 * 8;
function secret() { return process.env.AHOC_ADMIN_SESSION_SECRET ?? ''; }
export function configured() {
  return Boolean(process.env.AHOC_ADMIN_DEMO_USER && process.env.AHOC_ADMIN_DEMO_PASSWORD && secret().length >= 32);
}
function same(a: string, b: string) {
  const key = secret();
  return timingSafeEqual(createHmac('sha256', key).update(a).digest(), createHmac('sha256', key).update(b).digest());
}
function signature(payload: string) { return createHmac('sha256', secret()).update(payload).digest('hex'); }
export async function staffSession() {
  if (!configured()) return null;
  const cookie = (await cookies()).get(NAME)?.value;
  if (!cookie) return null;
  const [payload, sig] = cookie.split('.');
  if (!payload || !sig || !same(signature(payload), sig)) return null;
  try {
    const { user, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return user === process.env.AHOC_ADMIN_DEMO_USER && Number.isFinite(exp) && exp > Date.now() ? user as string : null;
  } catch { return null; }
}
export async function signInDemo(user: string, password: string) {
  if (!configured() || !same(user, process.env.AHOC_ADMIN_DEMO_USER!) || !same(password, process.env.AHOC_ADMIN_DEMO_PASSWORD!)) return false;
  const payload = Buffer.from(JSON.stringify({user, exp: Date.now() + TTL*1000})).toString('base64url');
  (await cookies()).set(NAME, payload + '.' + signature(payload), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', maxAge: TTL, path: '/'
  });
  return true;
}
export async function signOutDemo() { (await cookies()).delete(NAME); }
