import {accounts} from './reception.mjs';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createCipheriv,createDecipheriv,randomBytes,createHmac,timingSafeEqual} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createCalendar} from './calendar.mjs';
import {verifyEntitlement} from './entitlement.mjs';

const fail = status => { throw Object.assign(new Error('Request rejected'),{status}); };
const hash = (key,value) => createHmac('sha256',key).update(value).digest();
const json = async req => {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') fail(415);
  let raw='';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    raw+=chunk;
    if(raw.length>4096) fail(413);
  }
  try {return JSON.parse(raw);} catch {fail(400);}
};
const staticRoutes = new Map([['/','public/index.html'],['/form.js','public/form.js'],['/style.css','public/style.css'],
  ['/staff/','staff/index.html'],['/staff/style.css','staff/style.css'],['/staff/staff.js','staff/staff.js']]);
export function bookingServer(config,calendar) {
  const {clinic,doctors,staffToken,embedOrigin}=config;
  const key=Buffer.from(config.dataKey,'base64');
  const byId=new Map(doctors.map(d=>[d.id,d]));
  const lookup=config.receptionSeats ? accounts(config,config.issuerPem || readFileSync(config.publicKey)) : null;
  if(key.length!==32 || (!lookup && (typeof staffToken!=='string'||staffToken.length<32)) ||
    new URL(embedOrigin).origin!==embedOrigin || !embedOrigin.startsWith('https://') ||
    !doctors.length || byId.size!==doctors.length || new Set(doctors.map(d=>d.calendarId)).size!==doctors.length)
    throw Error('Invalid booking configuration');
  const db=new DatabaseSync(config.database);
  db.exec('CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY, payload BLOB NOT NULL, synced INTEGER DEFAULT 0, created INTEGER NOT NULL)');
  db.exec(`CREATE TABLE IF NOT EXISTS desk_audit(at INTEGER, actor TEXT, action TEXT, booking TEXT);
    CREATE TABLE IF NOT EXISTS queue(id TEXT PRIMARY KEY,state TEXT NOT NULL, revision INTEGER NOT NULL)`);
  const audit=db.prepare('INSERT INTO desk_audit VALUES(?,?,?,?)');
  const queue=db.prepare('SELECT state,revision FROM queue WHERE id=?');
  const busy=new Set();
  const rows=db.prepare('SELECT * FROM requests ORDER BY created DESC');
  const find=db.prepare('SELECT * FROM requests WHERE id=?');
  const encrypt=(id,data)=>{
    const iv=randomBytes(12), c=createCipheriv('aes-256-gcm',key,iv);
    c.setAAD(Buffer.from(id));
    return Buffer.concat([iv,c.update(JSON.stringify(data)),c.final(),c.getAuthTag()]);
  };
  const decrypt=({id,payload:b})=>{
    const c=createDecipheriv('aes-256-gcm',key,b.slice(0,12));
    c.setAAD(Buffer.from(id)); c.setAuthTag(b.slice(-16));
    return JSON.parse(Buffer.concat([c.update(b.slice(12,-16)),c.final()]).toString());
  };
  const active=new Set();
  async function sync(row) {
    if(row.synced || active.has(row.id)) return;
    active.add(row.id);
    try {
      const data=decrypt(row);
      await calendar.create(byId.get(data.doctor),row.id,data.start);
      db.prepare('UPDATE requests SET synced=1 WHERE id=?').run(row.id);
    } finally {active.delete(row.id);}
  }
  async function retry(){
    for(const row of db.prepare('SELECT * FROM requests WHERE synced=0 ORDER BY created LIMIT 20').all()){
      try {await sync(row);} catch {console.warn('Calendar sync still pending',row.id.slice(0,8));}
    }
  }
  const timer=setInterval(retry,60000).unref();
  let minute=0,count=0;
  const server=createServer(async(req,res)=>{
    const path=req.url.split('?')[0], method=req.method;
    const staff=path.startsWith('/staff/');
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors "+(staff?"'none'":embedOrigin));
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
    try {
      if(method==='GET' && staticRoutes.has(path)){
        const file=staticRoutes.get(path);
        res.setHeader('Content-Type',({'js':'text/javascript','html':'text/html','css':'text/css'})[file.split('.').pop()]+'; charset=utf-8');
        return res.end(readFileSync(new URL(file,import.meta.url)));
      }
      if(method==='GET' && path==='/config') return send(200,{clinic,doctors:doctors.map(({id,name})=>({id,name}))});
      let actor;
      if(staff){
        actor=lookup ? lookup(req.headers.authorization||'') :
          timingSafeEqual(hash(key,req.headers.authorization||''),hash(key,'Bearer '+staffToken)) &&
          {account:'legacy',doctors:doctors.map(d=>d.id)};
        if(!actor) fail(401);
      }
      if(method==='POST' && (path==='/requests' || (lookup && path==='/staff/new'))){
        const now=Date.now();
        if(Math.floor(now/60000)!==minute){minute=Math.floor(now/60000);count=0;}
        if(++count>30) fail(429);
        const b=await json(req);
        if(!b || typeof b.requestId!=='string'|| !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(b.requestId) ||
           b.website || !byId.has(b.doctor) || !['visit','checkup'].includes(b.kind) ||
           ![b.name,b.phone,b.email,b.start].every(x=>typeof x==='string' && x.trim() && x.length<=180 && !/[\x00-\x1f]/.test(x)) ||
           !/^\+?[0-9]{8,15}$/.test(b.phone.replace(/[ ()-]/g,'')) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email) ||
           (b.age!==undefined && (!Number.isInteger(b.age)||b.age<0||b.age>120))) fail(400);
        if(actor && !actor.doctors.includes(b.doctor)) fail(404);
        const start=Date.parse(b.start);
        if(!(start>now && start<now+90*86400000)) fail(400);
        const id=hash(key,b.requestId).toString('hex').slice(0,32);
        const data={name:b.name,phone:b.phone,email:b.email,age:b.age,doctor:b.doctor,kind:b.kind,start:new Date(start).toISOString()};
        const existing=find.get(id);
        if(existing && JSON.stringify(decrypt(existing))!==JSON.stringify(data)) fail(409);
        if(!existing) db.prepare('INSERT INTO requests(id,payload,created) VALUES(?,?,?)').run(id,encrypt(id,data),now);
        if(actor) audit.run(now,actor.account,'create',id);
        send(existing?200:201,{status:'pending',reference:id.slice(0,8)});
        sync(find.get(id)).catch(()=>console.warn('Calendar delivery deferred',id.slice(0,8)));
        return;
      }
      if(!staff) fail(404);

      if(method==='GET' && path==='/staff/profile') return send(200,{
        named:!!lookup,account:actor.account,doctors:doctors.filter(d=>actor.doctors.includes(d.id)).map(({name,id})=>({name,id}))
      });
      if(method==='GET' && path==='/staff/requests'){
        audit.run(Date.now(),actor.account,'view',null);
        const list=[];
        for(const row of rows.all()){
          const data=decrypt(row), doctor=byId.get(data.doctor);
          if(!actor.doctors.includes(data.doctor)) continue;
          let remote={status:'syncing'};
          if(row.synced) {
            try {remote=await calendar.read(doctor,row.id);} catch {remote={status:'unavailable'};}
          }
          list.push({...data,id:row.id,doctorName:doctor?.name,...remote,...queue.get(row.id),named:!!lookup});
        }
        return send(200,list);
      }
      const id=path.match(/^\/staff\/requests\/([a-f0-9]{32})$/)?.[1];
      if(method!=='POST'||!id) fail(404);
      const b=await json(req);
      const row=find.get(id);
      if(!row || !actor.doctors.includes(decrypt(row).doctor)) fail(404);
      if(!row.synced || busy.has(id)) fail(409);
      const doctor=byId.get(decrypt(row).doctor);
      if(!b?.etag || (b.action==='confirm' && b.contacted!==true)) fail(400);
      const allowed=lookup ? ['confirm','decline','reschedule','cancel','queue'] : ['confirm','decline'];
      if(!allowed.includes(b.action)) fail(400);
      if(busy.has(doctor)) fail(409);
      busy.add(doctor);
      busy.add(id);
      try {
        audit.run(Date.now(),actor.account,'attempt-'+b.action,id);
        let result;
        if(lookup && b.action==='confirm'){
          const current=await calendar.read(doctor,id);
          if(current.etag!==b.etag || current.status!=='pending') fail(412);
          await calendar.available(doctor,id,current.start,current.end);
        }
        if(b.action==='queue'){
          const event=await calendar.read(doctor,id);
          const current=queue.get(id) || {state:'scheduled',revision:0};
          if(event.status!=='confirmed'||event.etag!==b.etag||current.revision!==b.revision) fail(412);
          const transitions={scheduled:['waiting','absent'],waiting:['treatment','scheduled'],treatment:['done','waiting'],absent:['scheduled'],done:['treatment']};
          if(!transitions[current.state].includes(b.state)) fail(400);
          db.prepare('INSERT OR REPLACE INTO queue VALUES(?,?,?)').run(id,b.state,current.revision+1);
          result=queue.get(id);
        } else if(b.action==='reschedule'||b.action==='cancel'){
          if(queue.get(id)?.state && queue.get(id).state!=='scheduled') fail(409);
          result=await calendar.change(doctor,id,b.etag,b.action,b.start);
        } else {
          result=await calendar.decide(doctor,id,b.etag,b.action);
        }
        audit.run(Date.now(),actor.account,b.action==='queue'?b.state:b.action,id);
        return send(200,result);
      } finally {busy.delete(id);busy.delete(doctor);}
    } catch(e){if(!res.headersSent) send([400,401,404,409,410,412,413,415,429].includes(e.status)?e.status:503,{error:'Request unavailable'});}
  });
  server.on('close',()=>{clearInterval(timer);db.close();});
  return server;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  process.umask(0o077);
  const config=JSON.parse(readFileSync(process.argv[2],'utf8'));
  config.issuerPem=readFileSync(config.publicKey,'utf8');
  verifyEntitlement(config.license,config.clinicId,config.issuerPem);
  bookingServer(config,createCalendar(JSON.parse(readFileSync(config.serviceAccount,'utf8'))))
    .listen(config.port||8787,'127.0.0.1');
}
