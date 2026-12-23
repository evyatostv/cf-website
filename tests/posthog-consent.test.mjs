import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const {outputFiles} = await build({
  stdin: {resolveDir: process.cwd(), loader:'tsx', contents: `
    import { createRoot } from 'react-dom/client';
    import { BrowserRouter } from 'react-router';
    import { CookieBanner } from './src-2/app/components/CookieBanner';
    import { MARKETING_CONSENT_KEY } from './src-2/lib/meta-pixel';
    import { syncPostHog } from './src-2/lib/posthog';
    window.key = MARKETING_CONSENT_KEY;
    window.syncConsent = syncPostHog;
    createRoot(document.querySelector('main')).render(<BrowserRouter><CookieBanner /></BrowserRouter>);
  `},
  bundle:true, write:false, jsx:'automatic', alias:{'@':process.cwd()+'/src-2'},
  banner:{js:'const emptyGlob = () => ({});'}, define:{'import.meta.glob':'emptyGlob','import.meta.env':'{"VITE_PUBLIC_POSTHOG_PROJECT_TOKEN":"test"}','process.env.NODE_ENV':'"production"'},
  plugins:[{name:'fake-sdk', setup(b) {
    b.onResolve({filter:/^posthog-js$/}, () => ({path:'sdk', namespace:'mock'}));
    b.onLoad({filter:/.*/, namespace:'mock'}, () => ({contents:`
      window.calls.push('load');
      export default new Proxy({}, {get: (_, method) => (...args) => {
        if(method === 'has_opted_out_capturing') return false;
        if(method === 'init') window.config = args[1];
        window.calls.push(method);
      }});
    `}));
  }}],
});
const tick = () => new Promise(resolve => setTimeout(resolve, 50));
function page(t, path='/', accepted=false) {
  const {window:w} = new JSDOM('<main></main>',{url:'https://localhost'+path,runScripts:'outside-only'});
  t.after(()=>w.close());
  w.calls=[];
  w.localStorage.setItem('clinicflow_marketing_consent_v1','accepted');
  if (accepted) w.localStorage.setItem('clinicflow_marketing_consent_v5','accepted');
  w.eval(outputFiles[0].text);
  return w;
}
test('old marketing consent, rejection, acceptance, withdrawal and renewed consent',async t=>{
  const w=page(t);
  const click=async text=>{
    w.dispatchEvent(new w.Event('clinicflow:cookie-settings'));
    await tick();
    const button=[...w.document.querySelectorAll('button')].find(b=>b.textContent.includes(text));
    assert.ok(button,text);
    button.click();
    await tick();
  };
  await tick();
  assert.deepEqual(w.calls,[]);
  await click('חיוניות בלבד');
  assert.deepEqual(w.calls,[]);
  await click('אישור הכול');
  assert.equal(w.config.disable_session_recording,true);
  assert.deepEqual(w.calls,['load','init','startSessionRecording']);
  await click('חיוניות בלבד');
  assert.deepEqual(w.calls.slice(-3),['stopSessionRecording','reset','opt_out_capturing']);
  await click('אישור הכול');
  assert.deepEqual(w.calls.slice(-2),['opt_in_capturing','startSessionRecording']);
});
test('withdrawal during SDK import prevents initialization',async t=>{
  const w=page(t,'/',true);
  w.localStorage.setItem(w.key,'rejected');
  w.syncConsent(false);
  await tick();
  assert.ok(!w.calls.includes('init'));
});
test('returning visitor, private navigation and cross-tab revocation',async t=>{
  const w=page(t,'/dashboard',true);
  await tick();
  assert.deepEqual(w.calls,['load','init']);
  w.history.pushState({},'','/pricing');
  w.syncConsent();
  assert.equal(w.calls.at(-1),'startSessionRecording');
  w.history.pushState({},'','/payment');
  assert.equal(w.calls.at(-1),'stopSessionRecording');
  w.localStorage.removeItem(w.key);
  w.dispatchEvent(new w.Event('storage'));
  w.history.pushState({},'','/');
  w.syncConsent();
  assert.equal(w.calls.at(-1),'opt_out_capturing');
});
test('unavailable storage fails closed even when the visitor clicks accept',async t=>{
  const w=page(t);
  w.Storage.prototype.setItem = () => { throw new Error('blocked'); };
  await tick();
  w.document.querySelector('button').click();
  await tick();
  assert.deepEqual(w.calls,[]);
});
test('closing the banner does not authorize recording',async t=>{
  const w=page(t);
  await tick();
  w.document.querySelector('[aria-label="סגור"]').click();
  await tick();
  assert.equal(w.localStorage.getItem(w.key),'rejected');
  assert.deepEqual(w.calls,[]);
});
test('custom preferences start off and marketing alone never loads PostHog',async t=>{
  const w=page(t);
  await tick();
  const click=async label=>{
    [...w.document.querySelectorAll('button')].find(b=>b.textContent.includes(label)).click();
    await tick();
  };
  await click('התאמה אישית');
  const boxes=()=>[...w.document.querySelectorAll('input')];
  assert.deepEqual(boxes().map(b=>b.checked),[false,false]);
  boxes()[0].click();
  await click('שמירת הבחירה');
  assert.equal(w.localStorage.getItem(w.key),'marketing');
  assert.deepEqual(w.calls,[]);
  w.dispatchEvent(new w.Event('clinicflow:cookie-settings'));
  await tick();
  await click('התאמה אישית');
  assert.deepEqual(boxes().map(b=>b.checked),[true,false]);
  boxes()[0].click();
  boxes()[1].click();
  await click('שמירת הבחירה');
  assert.equal(w.localStorage.getItem(w.key),'replay');
  assert.equal(w.calls.at(-1),'startSessionRecording');
});
