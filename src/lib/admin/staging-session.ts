// Edge-compatible verification for the staging access boundary.
export const STAFF_COOKIE = 'ahoc_staff_preview';
const encoder = new TextEncoder();
export async function verifyStageCookie(value?: string): Promise<boolean> {
  const secret = process.env.AHOC_ADMIN_SESSION_SECRET ?? '';
  const user = process.env.AHOC_ADMIN_DEMO_USER;
  if (!user || !process.env.AHOC_ADMIN_DEMO_PASSWORD || secret.length < 32 || !value) return false;
  const parts = value.split('.');
  if (parts.length !== 2 || !/^[A-Fa-f0-9]{64}$/.test(parts[1] ?? '')) return false;
  try {
    const [payload, signature] = parts as [string, string];
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC', hash:'SHA-256'}, false, ['verify']);
    const bytes = Uint8Array.from(signature.match(/../g)!, b => parseInt(b, 16));
    if (!await crypto.subtle.verify('HMAC', key, bytes, encoder.encode(payload))) return false;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(base64), c => c.charCodeAt(0)));
    const data = JSON.parse(decoded);
    return data.user === user && typeof data.exp === 'number' && Number.isFinite(data.exp) && data.exp > Date.now();
  } catch { return false; }
}
