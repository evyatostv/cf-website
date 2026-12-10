import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src-2/lib/supabase.ts', import.meta.url), 'utf8');
const entitlement = source.slice(source.indexOf('export type UserAccess'), source.indexOf('export type Purchase'));
const future = '2099-02-01T00:00:00.000Z';
const later = '2099-03-01T00:00:00.000Z';
const basic = { user_id: 'tester', plan: 'basic', is_active: true, expires_at: null };
const full = { ...basic, plan: 'full' };

function createFixture({ access = full, paid = false, summary = { test: 1, testExpiresAt: future }, summaryError } = {}) {
  const calls = [];
  const supabase = {
    from(table) {
      assert.equal(table, 'user_access');
      return {
        select: () => ({
          eq: (field, value) => {
            assert.equal(field, 'user_id');
            assert.equal(value, 'tester');
            return { maybeSingle: async () => ({ data: access }) };
          },
        }),
      };
    },
    async rpc(name, params) {
      calls.push(name);
      if (name === 'my_verified_desktop_purchase') {
        assert.equal(params.p_plan, access.plan);
        return { data: paid };
      }
      assert.equal(name, 'my_desktop_license_summary');
      return { data: summary, error: summaryError };
    },
  };
  const api = vm.runInNewContext(
    stripTypeScriptTypes(entitlement.replace(/^export /gm, '')) + '\n({ getDashboardUserAccess, getPaidUserAccess })',
    { supabase },
  );
  return { calls, ...api };
}

test('verified tester sees a Full test license, not a purchase or perpetual access', async () => {
  const f = createFixture();
  const result = await f.getDashboardUserAccess('tester');
  assert.equal(result.testLicense, true);
  assert.equal(result.expires_at, future);
  assert.equal(await f.getPaidUserAccess('tester'), null);
  assert.deepEqual(f.calls, ['my_verified_desktop_purchase', 'my_desktop_license_summary', 'my_verified_desktop_purchase']);
});

test('verified existing plans still use unchanged paid access', async () => {
  for (const plan of ['forever', 'basic', 'professional', 'full', 'premium']) {
    const access = { ...full, plan };
    const f = createFixture({ access, paid: true });
    assert.equal(await f.getDashboardUserAccess('tester'), access);
    assert.deepEqual(f.calls, ['my_verified_desktop_purchase']);
  }
});

test('no active grant, unusable dates and non-Full plans cannot unlock test access', async () => {
  for (const options of [
    { access: null },
    { access: { ...full, is_active: false } },
    { access: { ...full, expires_at: '2000-01-01T00:00:00.000Z' } },
    { access: basic },
    { summary: { test: 0, testExpiresAt: future } },
    { summary: { test: 1, testExpiresAt: '2000-01-01T00:00:00.000Z' } },
    { summary: { test: 1, testExpiresAt: 'invalid' } },
    { summary: { test: '1', testExpiresAt: future } },
  ]) assert.equal(await createFixture(options).getDashboardUserAccess('tester'), null);
});

test('test expiration cannot outlast the active account access', async () => {
  const f = createFixture({ access: { ...full, expires_at: future }, summary: { test: 1, testExpiresAt: later } });
  assert.equal((await f.getDashboardUserAccess('tester')).expires_at, future);
});

test('a failed summary remains a recoverable lookup error rather than granting access', async () => {
  const f = createFixture({ summaryError: Error('offline') });
  await assert.rejects(f.getDashboardUserAccess('tester'), /offline/);
});
