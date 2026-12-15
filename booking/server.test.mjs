import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {bookingServer} from './server.mjs';

test('public intake, private schedule, rescheduling and patient confirmation',async t=>{
  const staffToken=randomBytes(32).toString('hex'), events=new Map();
  const calendar={
    async create(d,id,start){
      assert.equal(d.calendarId,'second');
      assert.equal(arguments.length,3);
      assert(!events.has(id));
      events.set(id,{start,status:'pending',etag:'"one"'});
    },
    async read(d,id){return events.get(id);},
    async decide(d,id,etag,action){
      const e=events.get(id);
      if(e.etag!==etag)throw Object.assign(Error(),{status:412});
      e.status=action==='confirm'?'confirmed':'declined';
      return e;
    }
  };
  const server=bookingServer({clinic:'Demo',staffToken,embedOrigin:'https://clinic.test',database:':memory:',
    dataKey:randomBytes(32).toString('base64'),doctors:[{id:'a',name:'A',calendarId:'first'},{id:'b',name:'B',calendarId:'second'}]},calendar);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const call=(path,body,staff=false)=>fetch('http://127.0.0.1:'+server.address().port+path,{
    method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(staff?{Authorization:'Bearer '+staffToken}:{})},body:JSON.stringify(body)});
  for(const path of ['/','/form.js','/style.css','/staff/','/staff/style.css','/staff/staff.js']) assert.equal((await call(path)).status,200);
  assert.equal((await call('/staff/requests')).status,401);
  assert(!JSON.stringify(await (await call('/config')).json()).includes('second'));
  const data={name:'Example Buyer',age:30,email:'example@example.test',phone:'0500000000',kind:'visit',doctor:'b',
    start:new Date(Date.now()+86400000).toISOString(),requestId:randomUUID()};
  assert.equal((await call('/requests',{...data,doctor:'invalid'})).status,400);
  assert.equal((await call('/requests',data)).status,201);
  assert.equal((await call('/requests',data)).status,200);
  assert.equal((await call('/requests',{...data,name:'other'})).status,409);
  assert.equal(events.size,1);
  const [row]=await (await call('/staff/requests',undefined,true)).json();
  assert.equal(row.name,data.name);
  const path='/staff/requests/'+row.id;
  assert.equal((await call(path,{action:'confirm',etag:row.etag},true)).status,400);
  events.get(row.id).etag='"two"';
  const decision={action:'confirm',etag:row.etag,contacted:true};
  assert.equal((await call(path,decision,true)).status,412);
  assert.equal((await (await call(path,{...decision,etag:'"two"'},true)).json()).status,'confirmed');
});
