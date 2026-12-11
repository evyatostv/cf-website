/** Shared by Deno Edge Functions and Node tests; never persist the returned code. */
export function createCode(random = crypto.getRandomValues(new Uint32Array(1))) {
  // Callers use the platform CSPRNG; the tiny modulo remainder is rejected.
  let value = random[0];
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) throw new Error('Invalid random value');
  while (value >= 4294000000) value = crypto.getRandomValues(new Uint32Array(1))[0];
  return String(value % 1000000).padStart(6, '0');
}

export function assertCode(code) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) throw new Error('Invalid code');
  return code;
}

export async function hashCode(secret, userId, sessionId, code) {
  assertCode(code);
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const payload = `${userId.length}:${userId}${sessionId.length}:${sessionId}${code}`;
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

export function challengeState(row, now = Date.now()) {
  if (row.used_at) return 'used';
  if (row.attempts >= 6) return 'exhausted';
  if (Date.parse(row.expires_at) <= now) return 'expired';
  return 'pending';
}
