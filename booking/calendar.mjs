import { sign } from 'node:crypto';

const tokenUrl = 'https://oauth2.googleapis.com/token';
const scope = 'https://www.googleapis.com/auth/calendar.events';
const api = 'https://www.googleapis.com/calendar/v3/calendars';

export class CalendarError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function createCalendar(credentials, fetchImpl = fetch) {
  let cached, pending;
  async function authenticate() {
    const now = Math.floor(Date.now() / 1000);
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned = encode({alg:'RS256',typ:'JWT'}) + '.' +
      encode({iss:credentials.client_email,scope,aud:tokenUrl,iat:now,exp:now+3600});
    const assertion = unsigned + '.' + sign('RSA-SHA256',Buffer.from(unsigned),credentials.private_key).toString('base64url');
    const response = await fetchImpl(tokenUrl, {
      method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),
    });
    if (!response.ok) throw new CalendarError('Google Calendar authentication failed',502);
    const token = await response.json();
    if (typeof token.access_token !== 'string' || !token.access_token) throw new CalendarError('Google Calendar returned an invalid token',502);
    cached = {value:token.access_token,expires:now+Number(token.expires_in || 0)};
    return cached.value;
  }
  async function request(doctor, id, method, body, etag, query) {
    if (!/^[0-9a-f]{32}$/.test(id) || typeof doctor.calendarId !== 'string' || !doctor.calendarId ||
        ['.','..','primary'].includes(doctor.calendarId)) throw new CalendarError('Invalid Calendar destination',400);
    if (!cached || cached.expires - 60 < Date.now() / 1000) {
      pending ??= authenticate().finally(() => {pending = undefined;});
      await pending;
    }
    const access = cached.value;
    const path = api + '/' + encodeURIComponent(doctor.calendarId) + '/events' + (method === 'POST' || query ? '' : '/' + id);
    const response = await fetchImpl(path + (method === 'GET' ? query || '' : '?sendUpdates=none'), {
      method,redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer ' + access,...(body ? {'Content-Type':'application/json'} : {}),...(etag ? {'If-Match':etag} : {})},
      body:body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 401 && cached?.value === access) cached = undefined;
    return response;
  }

  async function parse(response, id) {
    if (!response.ok) throw new CalendarError('Google Calendar request failed', [404,409,410,412].includes(response.status) ? response.status : 502);
    const event = await response.json();
    if (event.id !== id || (event.status !== 'cancelled' && event.extendedProperties?.private?.clinicflowBooking !== id)) {
      throw new CalendarError('Google Calendar event does not match the booking',409);
    }
    const date = value => Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
    const start = date(event.start?.dateTime);
    const end = date(event.end?.dateTime);
    if (event.status !== 'cancelled' && (!start || !end || end <= start || !event.etag)) {
      throw new CalendarError('Google Calendar event has invalid dates or version',409);
    }
    return {start,end,etag:event.etag ?? null,status:event.status === 'cancelled' ? 'declined' :
      event.extendedProperties.private.clinicflowDecision === 'confirmed' ? 'confirmed' : 'pending'};
  }

  async function read(doctor,id) {
    return parse(await request(doctor,id,'GET'),id);
  }
  async function available(doctor,id,start,end) {
    const query = new URLSearchParams({timeMin:start,timeMax:end,singleEvents:'true',fields:'nextPageToken,items(id,status,transparency)'});
    const response=await request(doctor,id,'GET',null,null,'?'+query);
    if(!response.ok) throw new CalendarError('Availability unavailable',502);
    const page=await response.json();
    if(page.nextPageToken || !Array.isArray(page.items) ||
       page.items.some(e=>e.id!==id && e.status!=='cancelled' && e.transparency!=='transparent'))
      throw new CalendarError('Time unavailable',409);
  }
  return {
    read,
    available,
    async change(doctor,id,etag,action,start) {
      const current=await read(doctor,id);
      if(current.etag!==etag || current.status==='declined') throw new CalendarError('Changed',412);
      if(action==='cancel' && current.status==='confirmed')
        return parse(await request(doctor,id,'PATCH',{status:'cancelled'},etag),id);
      const at=Date.parse(start);
      if(action!=='reschedule'||!(at>Date.now() && at<Date.now()+90*86400000)) throw new CalendarError('Invalid time',400);
      const end=new Date(at+Date.parse(current.end)-Date.parse(current.start)).toISOString();
      const from=new Date(at).toISOString();
      await available(doctor,id,from,end);
      return parse(await request(doctor,id,'PATCH',{start:{dateTime:from},end:{dateTime:end}},etag),id);
    },
    async create(doctor,id,start) {
      if (!Number.isFinite(Date.parse(start))) throw new CalendarError('Invalid booking time',400);
      const response = await request(doctor,id,'POST',{
        id,summary:'בקשת תור · ' + id.slice(0,8),visibility:'private',transparency:'transparent',status:'tentative',
        start:{dateTime:new Date(start).toISOString()},
        end:{dateTime:new Date(Date.parse(start)+1800000).toISOString()},
        extendedProperties:{private:{clinicflowBooking:id}},
      });
      return response.status === 409 ? read(doctor,id) : parse(response,id);
    },
    async decide(doctor,id,etag,action) {
      if (!['confirm','decline'].includes(action) || typeof etag !== 'string' || !/^"[^"\r\n]+"$/.test(etag)) {
        throw new CalendarError('Invalid booking decision or version',400);
      }
      const current = await read(doctor,id);
      if (current.status === (action === 'confirm' ? 'confirmed' : 'declined')) return current;
      if (current.etag !== etag || current.status !== 'pending') throw new CalendarError('Google Calendar event changed',412);
      const body = action === 'decline' ? {status:'cancelled'} : {
        status:'confirmed',summary:'NEW',transparency:'opaque',
        extendedProperties:{private:{clinicflowBooking:id,clinicflowDecision:'confirmed'}},
      };
      return parse(await request(doctor,id,'PATCH',body,etag),id);
    },
  };
}
