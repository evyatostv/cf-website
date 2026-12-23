import {build} from 'esbuild';
import {JSDOM,ResourceLoader} from 'jsdom';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
const tick=ms=>new Promise(r=>setTimeout(r,ms));
test('real PostHog recorder follows granular consent',async t=>{
 const {outputFiles}=await build({
  stdin:{resolveDir:process.cwd(),contents:`
   import {syncPostHog,getPostHogClient} from './src-2/lib/posthog';
   import {MARKETING_CONSENT_KEY} from './src-2/lib/meta-pixel';
   window.choose=async value=>{
     localStorage.setItem(MARKETING_CONSENT_KEY,value);
     syncPostHog();
     return await getPostHogClient();
   }`},
  bundle:true,write:false,define:{'import.meta.env':JSON.stringify({VITE_PUBLIC_POSTHOG_PROJECT_TOKEN:'phc_testonly',VITE_PUBLIC_POSTHOG_HOST:'https://local.invalid'})}
 });
 const hits=[];
 class Local extends ResourceLoader{
   fetch(url){
     const file=new URL(url).pathname.split('/').pop();

     if(file==='config.js') return Promise.resolve(Buffer.from('window._POSTHOG_REMOTE_CONFIG = {phc_testonly:{config:{sessionRecording:{endpoint:"/s/"}}}}'));
     if(/^[a-z0-9-]+\.js$/.test(file)) return readFile('node_modules/posthog-js/dist/'+file);
     return null;
   }
 }
 const {window:w}=new JSDOM('<html><head><script></script></head><body><main>Test</main></body></html>',{runScripts:'dangerously',resources:new Local(),url:'https://localhost/',pretendToBeVisual:true});
 t.after(()=>w.close());
 Object.assign(w,{TextEncoder,TextDecoder,Response,Request,Headers,fetch:async url=>{
   hits.push(String(url));return Response.json({sessionRecording:{endpoint:'/s/'},featureFlags:{}});
 }});
 w.navigator.sendBeacon=url=>{hits.push(String(url));return true;};
 w.XMLHttpRequest=undefined;
 let mutations=0;
 const observers=new Set(); w.MutationObserver=class extends w.MutationObserver {
   constructor(callback) {
     super((records, observer) => {
       if (observers.has(observer)) mutations += records.length;
       callback(records,observer);
     });
   }
   observe(node,opts){if(opts.subtree) observers.add(this); super.observe(node,opts)} disconnect(){observers.delete(this);super.disconnect()}};
 w.eval(outputFiles[0].text);
 assert.equal(await w.choose('marketing'),null);
 assert.equal(hits.length,0);
 const sdk=await w.choose('replay');
 assert.ok(sdk);
 await tick(1200);
 assert.ok(sdk.sessionRecordingStarted());
 assert.ok(observers.size > 0);
 const change = async text => {
   w.document.querySelector('main').textContent=text;
   await tick(100);
 };
 const before = mutations;
 await change('accepted');
 assert.ok(mutations > before);
 await w.choose('marketing');
 assert.equal(sdk.sessionRecordingStarted(),false);
 assert.equal(sdk.has_opted_out_capturing(),true);
 assert.equal(observers.size,0);
 const stopped = mutations;
 await change('withdrawn');
 await tick(500);
 assert.equal(mutations,stopped);
 assert.equal(sdk.sessionRecordingStarted(),false);
 await w.choose('accepted');
 await tick(500);
 assert.ok(sdk.sessionRecordingStarted());
 await w.choose('rejected');
 assert.equal(sdk.sessionRecordingStarted(),false);
 assert.equal(observers.size,0);
});
