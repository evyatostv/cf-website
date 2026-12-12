import test from 'node:test';
import assert from 'node:assert/strict';
import { emailStepUpAllowed } from '../supabase/functions/_shared/require-email-step-up.ts';

test('staged switch allows existing clients, enforced switch denies unverified sessions', async () => {
  const client = (enforced, verified) => ({ rpc: async name => ({ data: name === 'email_step_up_enforced' ? enforced : verified, error: null }) });
  assert.equal(await emailStepUpAllowed(client(false, false)), true);
  assert.equal(await emailStepUpAllowed(client(true, false)), false);
  assert.equal(await emailStepUpAllowed(client(true, true)), true);
});

test('a server or database check failure denies access', async () => {
  assert.equal(await emailStepUpAllowed({ rpc: async () => ({ data: null, error: new Error('offline') }) }), false);
  assert.equal(await emailStepUpAllowed({ rpc: async name => ({ data: name === 'email_step_up_enforced', error: name === 'email_step_up_verified' ? new Error('offline') : null }) }), false);
});
