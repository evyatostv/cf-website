import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { createCalendar } from './calendar.mjs';

const keys = generateKeyPairSync('rsa',{modulusLength:2048});
const credentials = {client_email:'service@example.test',private_key:keys.privateKey};
const doctor = {id:'doctor',calendarId:'clinic@example.test'};
const id = 'cafebabe00112233445566778899aabb';
const start = '2026-12-20T08:30:00.000Z';

function fixture() {
  let stored, issued = 0;
  const service = createCalendar(credentials, async (url, options) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      issued++;
      const [header,payload,signature] = options.body.get('assertion').split('.');
      assert(verify('RSA-SHA256',Buffer.from(header+'.'+payload),keys.publicKey,Buffer.from(signature,'base64url')));
      assert.equal(JSON.parse(Buffer.from(payload,'base64url')).iss,credentials.client_email);
      return Response.json({access_token:'token',expires_in:3600});
    }
    assert(url.startsWith('https://www.googleapis.com/calendar/v3/calendars/clinic%40example.test/'));
    assert.equal(options.headers.Authorization,'Bearer token');
    if(url.includes('timeMin=')) return Response.json({items:[]});
    if (options.method === 'POST') {
      if (stored) return Response.json({}, {status:409});
      stored = {...JSON.parse(options.body),etag:'"v1"'};
      assert.equal(stored.visibility,'private');
      assert.equal(stored.summary,'בקשת תור · cafebabe');
      assert.equal(stored.end.dateTime,'2026-12-20T09:00:00.000Z');
      assert(!stored.attendees);
    }
    if (options.method === 'PATCH') {
      if (options.headers['If-Match'] !== stored.etag) return Response.json({}, {status:412});
      stored = {...stored,...JSON.parse(options.body),etag:'"v3"'};
    }
    return Response.json(stored);
  });
  return {service,issued:()=>issued,event:()=>stored,reschedule(){
    stored.start.dateTime='2026-12-20T10:00:00.000Z';
    stored.end.dateTime='2026-12-20T10:30:00.000Z';
    stored.etag='"v2"';
  }};
}

test('creates private request, preserves reschedule, and safely retries confirmation',async()=>{
  const {service,issued,event,reschedule} = fixture();
  const first = await service.create(doctor,id,start);
  assert.deepEqual(await service.create(doctor,id,start),first);
  assert.equal(first.status,'pending');
  reschedule();
  await assert.rejects(service.decide(doctor,id,first.etag,'confirm'),{status:412});
  const fresh = await service.read(doctor,id);
  const confirmed = await service.decide(doctor,id,fresh.etag,'confirm');
  assert.equal(confirmed.status,'confirmed');
  assert.equal(event().summary,'NEW');
  assert.equal(confirmed.start,'2026-12-20T10:00:00.000Z');
  assert.deepEqual(await service.decide(doctor,id,fresh.etag,'confirm'),confirmed);
  assert.equal(issued(),1);
});

test('declines pending request without creating an appointment',async()=>{
  const {service,event} = fixture();
  const booking = await service.create(doctor,id,start);
  const result = await service.decide(doctor,id,booking.etag,'decline');
  assert.equal(result.status,'declined');
  assert.equal(event().status,'cancelled');
  await assert.rejects(service.decide(doctor,id,booking.etag,'confirm'),{status:412});
});

test('reception moves and cancels a confirmed booking with conditional writes',async()=>{
  const {service}=fixture();
  const pending=await service.create(doctor,id,start);
  const confirmed=await service.decide(doctor,id,pending.etag,'confirm');
  const future=new Date(Date.now()+7200000).toISOString();
  await assert.rejects(service.change(doctor,id,pending.etag,'reschedule',future),{status:412});
  const moved=await service.change(doctor,id,confirmed.etag,'reschedule',future);
  assert.equal(moved.start,future);
  assert.equal(Date.parse(moved.end)-Date.parse(moved.start),1800000);
  assert.equal((await service.change(doctor,id,moved.etag,'cancel')).status,'declined');
});
