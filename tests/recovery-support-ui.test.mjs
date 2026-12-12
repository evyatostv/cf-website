import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { JSDOM } from 'jsdom';

const require = createRequire(import.meta.url);
const dom = new JSDOM('<div id="root"></div>', { url: 'https://www.clinic-flow.co.il/contact' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { createRoot } = require('react-dom/client');
const { act } = React;
const noop = () => null;
const motion = new Proxy({}, { get: (_obj, tag) => ({initial,animate,exit,transition,...props}) => React.createElement(tag, props) });
function loadPage(name, mocks) {
  const source = readFileSync(new URL('../src-2/app/pages/' + name + '.tsx', import.meta.url), 'utf8');
  const {outputText} = ts.transpileModule(source,{compilerOptions:{
    jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,
  }});
  const module = {exports:{}};
  new Function('require','module','exports',outputText)(
    key => key === 'motion/react' ? {motion,AnimatePresence:({children})=>children} :
      Object.hasOwn(mocks,key) ? mocks[key] : require(key), module, module.exports);
  return module.exports[name];
}
async function render(t, Page) {
  const host = document.getElementById('root');
  const root=createRoot(host);
  await act(async()=>root.render(React.createElement(Page)));
  t.after(()=>act(async()=>root.unmount()));
  return host;
}
async function input(node, value) {
  const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;
  await act(async()=>{set.call(node,value); node.dispatchEvent(new window.Event('input',{bubbles:true}));});
}

test('recovery form explains safe next steps, tags the request and excludes it from demo analytics', async t => {
  const sent=[], events=[];
  const Page=loadPage('ContactPage',{
    'react-router':{useSearchParams:()=>[new URLSearchParams('intent=recovery')]},
    '@/lib/leads':{useSubmitLead:()=>async data=>{sent.push(data);return {ok:true};}},
    '@/app/config/site':{CONTACT_EMAIL:'contact@example.test',CONTACT_WHATSAPP_URL:'https://example.test'},
    '@/app/components/Seo':{Seo:noop},
    '@/app/components/AttributionCapture':{readStoredAttribution:()=>({})},
    '@/app/components/DemoAvailability':{DemoAvailability:noop},
    '@/lib/marketing-analytics':{trackMarketingEvent:()=>assert.fail('counted recovery as marketing lead')},
    '@/lib/posthog':{capturePostHogEvent:(...event)=>events.push(event)},
  });
  const host=await render(t, Page);
  assert.match(host.textContent,/עזרה בשחזור גישה למרפאה/);
  assert.match(host.textContent,/אל תשלחו פרטי מטופלים/);
  await input(host.querySelector('#contact-name'),'Synthetic QA');
  await input(host.querySelector('#contact-email'),'test@example.test');
  await act(async()=>host.querySelector('form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));
  assert.equal(sent.length,1);
  assert.match(sent[0].source,/^clinic-recovery-request\//);
  assert.match(sent[0].message,/^\[שחזור גישה למרפאה · CF-DATA-RESET\]/);
  assert.deepEqual(events,[['contact_form_submitted',{inquiry_type:'recovery'}]]);
  assert.match(host.querySelector('[role=status]').textContent,/הפנייה התקבלה וסומנה כדחופה/);
});

test('download shows an accessible pending state, blocks duplicates and unlocks on failure', async t => {
  const user={id:'fixture',email:'test@example.test',user_metadata:{},created_at:'2026-12-10'};
  let finish,fetchCount=0;
  const fetch0=globalThis.fetch;
  globalThis.fetch=()=>{fetchCount++;return new Promise(resolve=>{finish=resolve;});};
  t.after(()=>{globalThis.fetch=fetch0;});
  const mocks={
    'react-router':{useNavigate:()=>noop,Link:({to,children,...p})=>React.createElement('a',{...p,href:to},children)},
    '@/lib/use-seat-quote':{useSeatQuote:()=>({quote:null,failed:false,retry:noop})},
    '@/lib/seat-quote':{formatSeatPrice:noop},
    '@/lib/use-page-return':{usePageReturn:()=>0},
    '@/lib/auth-context':{useAuth:()=>({user,loading:false,signOut:noop})},
    '@/lib/supabase':{
      getPaidUserAccess:async()=>({user_id:'fixture',plan:'full',is_active:true}),PLAN_LABELS:{full:'Full'},
      SUPABASE_URL:'https://stub.example.test',SUPABASE_ANON_KEY:'fake',
      supabase:{rpc:async()=>({data:{total:1,activated:0,test:0},error:null}),auth:{getSession:async()=>({data:{session:{access_token:'fake'}}})}},
    },
    '@/lib/posthog':{capturePostHogEvent:noop},
  };
  for(const name of ['ActiveDevicesSection','DesktopSupportLink','DeleteAccountSection','DataExportSection','GooglePasswordSection','TwoFactorSection']) {
    mocks['@/app/components/'+name]={[name]:noop};
  }
  const host=await render(t,loadPage('DashboardPage',mocks));
  const button=()=>[...host.querySelectorAll('#installer-options button')].find(b=>/הורדה ל-Windows|מכין הורדה/.test(b.textContent));
  await act(async()=>{button().click();button().click();});
  assert.equal(fetchCount,1);
  assert.equal(button().disabled,true);
  assert.equal(button().getAttribute('aria-busy'),'true');
  assert.match(host.querySelector('#installer-options [role=status]').textContent,/מכין/);
  await act(async()=>finish({ok:false,status:500,json:async()=>({})}));
  assert.equal(button().disabled,false);
  assert.match(host.querySelector('#installer-options [role=alert]').textContent,/נכשלה/);
  const videoButton=[...host.querySelectorAll('#installer-options button')].find(b=>/מדריך וידאו/.test(b.textContent));
  await act(async()=>videoButton.click());
  const scroll=host.querySelector('video').closest('.overflow-y-auto');
  assert.ok(scroll.parentElement.classList.contains('rounded-3xl'));
  assert.ok(scroll.parentElement.classList.contains('overflow-hidden'));
});
