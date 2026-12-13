import assert from 'node:assert/strict';
import test from 'node:test';
import { createPasswordRecoveryTracker } from '../src-2/lib/password-recovery.ts';

const session = (id) => ({ user: { id } });

test('an ordinary existing session does not unlock the recovery form', () => {
  const recovery = createPasswordRecoveryTracker();
  recovery.observe('INITIAL_SESSION', session('qa'));
  recovery.observe('SIGNED_IN', session('qa'));
  assert.equal(recovery.getUserId(), null);
});

test('a valid recovery callback survives lazy route loading and token refresh', () => {
  const recovery = createPasswordRecoveryTracker();
  recovery.observe('PASSWORD_RECOVERY', session('qa'));
  assert.equal(recovery.getUserId(), 'qa');
  const updates = [];
  const unsubscribe = recovery.subscribe(() => updates.push(recovery.getUserId()));
  recovery.observe('TOKEN_REFRESHED', session('qa'));
  assert.equal(recovery.getUserId(), 'qa');
  recovery.clear();
  assert.deepEqual(updates, [null]);
  unsubscribe();
});

test('signing out or switching accounts clears recovery permission', () => {
  const recovery = createPasswordRecoveryTracker();
  recovery.observe('PASSWORD_RECOVERY', session('qa'));
  recovery.observe('SIGNED_IN', session('other'));
  assert.equal(recovery.getUserId(), null);
  recovery.observe('PASSWORD_RECOVERY', session('qa'));
  recovery.observe('SIGNED_OUT', null);
  assert.equal(recovery.getUserId(), null);
});
