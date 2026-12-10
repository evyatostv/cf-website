import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';
import { JSDOM } from 'jsdom';

const require = createRequire(import.meta.url);
const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/dashboard' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { createRoot } = require('react-dom/client');
const { act } = React;
const base = new URL('../src-2/', import.meta.url);

function fixture(file, auth, memo = new Map()) {
  if (memo.has(file)) return memo.get(file);
  const source = fs.readFileSync(new URL(file, base), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
  } });
  const module = { exports: {} };
  const mockRequire = id => {
    if (id === '@/lib/supabase') return { supabase: { auth } };
    if (id.startsWith('@/')) {
      const target = id.slice(2);
      const ext = fs.existsSync(new URL(target + '.tsx', base)) ? '.tsx' : '.ts';
      return fixture(target + ext, auth, memo);
    }
    return require(id);
  };
  new Function('require', 'module', 'exports', outputText)(mockRequire, module, module.exports);
  memo.set(file, module.exports);
  return module.exports;
}

const google = {
  id: 'synthetic-google-id', email: 'google-user@example.test', email_confirmed_at: '2026-12-10',
  app_metadata: { provider: 'google', providers: ['google'] }, identities: [{ provider: 'google' }],
};
const linked = { ...google, identities: [...google.identities, { provider: 'email' }] };
const knownPassword = 'OneSyntheticTest8';
const authOk = user => ({ data: { user }, error: null });

async function setup(t, auth, visibleUser = google) {
  const host = document.getElementById('root');
  const root = createRoot(host);
  const { GooglePasswordSection } = fixture('app/components/GooglePasswordSection.tsx', auth);
  await act(async () => root.render(React.createElement(GooglePasswordSection, { user: visibleUser })));
  t.after(() => act(async () => root.unmount()));
  const button = label => [...host.querySelectorAll('button')].find(b => b.textContent.trim() === label);
  const click = async label => act(async () => button(label).click());
  const input = async (node, value) => {
    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      nativeSetter.call(node, value);
      node.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
  };
  const fill = async (a = knownPassword, b = a) => {
    const [first, second] = host.querySelectorAll('input[autocomplete="new-password"]');
    await input(first, a);
    await input(second, b);
  };
  return { host, click, input, fill };
}

test('confirmed Google account creates a password on the same account, without a reset email', async t => {
  const calls = [];
  const screen = await setup(t, {
    getUser: async () => authOk(google),
    updateUser: async attributes => { calls.push(attributes); return authOk(linked); },
    reauthenticate: async () => assert.fail('fresh session should not send reauthentication'),
    resetPasswordForEmail: async () => assert.fail('creation should not use recovery'),
  });
  await screen.click('יצירת סיסמה');
  assert.match(screen.host.textContent, /google-user@example\.test/);
  assert.equal(screen.host.querySelector('input[type="email"]'), null);
  await screen.fill(knownPassword, 'DifferentSynthetic7');
  await screen.click('שמירת סיסמה');
  assert.match(screen.host.querySelector('[role="alert"]').textContent, /אינן תואמות/);
  assert.equal(calls.length, 0);
  await screen.fill();
  await screen.click('שמירת סיסמה');
  assert.deepEqual(calls, [{ password: knownPassword, data: { clinicflow_password_setup_completed: true } }]);
  assert.match(screen.host.querySelector('[role="status"]').textContent, /הסיסמה נשמרה/);
  assert.equal(screen.host.querySelector('input'), null);
});

test('authoritative identity mismatch cannot update the password', async t => {
  const screen = await setup(t, {
    getUser: async () => authOk({ ...google, id: 'different-user' }),
    updateUser: async () => assert.fail('account switch should not apply an update'),
  });
  await screen.click('יצירת סיסמה');
  await screen.fill();
  await screen.click('שמירת סיסמה');
  assert.match(screen.host.querySelector('[role="alert"]').textContent, /החשבון הפעיל השתנה/);
  assert.equal(screen.host.querySelector('input'), null);
});

test('legacy Google session can complete Supabase-requested nonce verification', async t => {
  const calls = [];
  const screen = await setup(t, {
    getUser: async () => authOk(google),
    reauthenticate: async () => { calls.push('send'); return { error: null }; },
    updateUser: async att => {
      calls.push(att);
      return att.nonce ? authOk(linked) : { data: { user: null }, error: { code: 'reauthentication_needed' } };
    },
  });
  await screen.click('יצירת סיסמה');
  await screen.fill();
  await screen.click('שמירת סיסמה');
  await screen.click('שליחת קוד למייל');
  await screen.input(screen.host.querySelector('input[autocomplete="one-time-code"]'), '135790');
  await screen.click('שמירת סיסמה');
  assert.deepEqual(calls, [{ password: knownPassword, data: { clinicflow_password_setup_completed: true } }, 'send', { password: knownPassword, data: { clinicflow_password_setup_completed: true }, nonce: '135790' }]);
  assert.match(screen.host.querySelector('[role="status"]').textContent, /הסיסמה נשמרה/);
});

test('linked Google and email account hides first-password creation', async t => {
  const screen = await setup(t, {}, linked);
  assert.equal(screen.host.textContent, '');
});

test('persisted completion hides the action after reload when Auth adds no email identity', async t => {
  const screen = await setup(t, {}, { ...google, user_metadata: { clinicflow_password_setup_completed: true } });
  assert.equal(screen.host.textContent, '');
});

test('unconfirmed email hides first-password creation', async t => {
  const screen = await setup(t, {}, { ...google, email_confirmed_at: undefined });
  assert.equal(screen.host.textContent, '');
});

test('Supabase MFA error shows remediation without claiming success', async t => {
  const screen = await setup(t, {
    getUser: async () => authOk(google),
    updateUser: async () => ({ data: { user: null }, error: { code: 'insufficient_aal' } }),
  });
  await screen.click('יצירת סיסמה');
  await screen.fill();
  await screen.click('שמירת סיסמה');
  assert.match(screen.host.querySelector('[role="alert"]').textContent, /האימות הדו־שלבי/);
  assert.doesNotMatch(screen.host.textContent, /הסיסמה נשמרה/);
});

test('account dashboard includes a keyed Google password section', () => {
  const dashboard = fs.readFileSync(new URL('app/pages/DashboardPage.tsx', base), 'utf8');
  assert.match(dashboard, /<GooglePasswordSection key=\{user\.id\} user=\{user\} \/>/);
});
