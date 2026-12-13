import test from 'node:test';
import assert from 'node:assert/strict';
import { createCode, hashCode, assertCode, challengeState } from '../supabase/functions/_shared/email-code.mjs';

test('email challenge codes are six digits and their stored digest is bound to session', async () => {
  const code = createCode(new Uint32Array([123456]));
  assert.equal(code, '123456');
  assert.equal((await hashCode('secret', 'user', 'session-one', code)).length, 64);
  assert.notEqual(await hashCode('secret', 'user', 'session-one', code), await hashCode('secret', 'user', 'session-two', code));
  assert.equal(assertCode(code), code);
  assert.throws(() => assertCode('12345'));
  assert.throws(() => assertCode('1234567'));
});

test('expired, exhausted and used challenges cannot verify', () => {
  assert.equal(challengeState({ expires_at: '2026-12-11T00:05:00Z', attempts: 0, used_at: null }, Date.parse('2026-12-11T00:00:00Z')), 'pending');
  assert.equal(challengeState({ expires_at: '2026-12-11T00:05:00Z', attempts: 0, used_at: null }, Date.parse('2026-12-11T00:05:00Z')), 'expired');
  assert.equal(challengeState({ expires_at: '2026-12-11T00:05:00Z', attempts: 6, used_at: null }, Date.parse('2026-12-11T00:00:00Z')), 'exhausted');
  assert.equal(challengeState({ expires_at: '2026-12-11T00:05:00Z', attempts: 0, used_at: '2026-12-11T00:01:00Z' }, Date.parse('2026-12-11T00:02:00Z')), 'used');
});
