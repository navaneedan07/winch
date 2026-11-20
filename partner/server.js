'use strict';
const http=require('node:http');
const {DatabaseSync}=require('node:sqlite');
const {randomBytes}=require('node:crypto');
const {readFileSync}=require('node:fs');
const pathModule=require('node:path');
const {validateEvent,decide}=require('./features');

const token=v=>typeof v==='string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const stable=value=>Array.isArray(value)?'['+value.map(stable).join(',')+']':value&&typeof value==='object'?
  '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stable(value[k])).join(',')+'}':JSON.stringify(value);
const roles=new Set(['issuer','analyst','maker','checker','supervisor']);
function fail(status,message){throw Object.assign(Error(message),{status});}
function service(filename,keys,clock=Date.now,options={}){
  if(!keys||typeof keys.get!=='function'||keys.size===0)throw Error('At least one tenant role key is required');
  if(options.production&&filename===':memory:')throw Error('Production mode requires a persistent database path');
  const slaMs=Number(process.env.WINCH_CASE_SLA_MS||900000);
  if(!Number.isSafeInteger(slaMs)||slaMs<60000)throw Error('WINCH_CASE_SLA_MS must be an integer of at least 60000');
  const db=new DatabaseSync(filename);
  const rooms=require('./rooms').rooms(clock);
  const voice=require('./voice-worker').processor();
  const requests=new Map();
  function limit(identity,at,maximum){
    let value=requests.get(identity);
    if(!value||at-value.start>=60000){value={start:at,count:0};requests.set(identity,value);}
    if(++value.count>maximum)fail(429,'Request rate exceeded; retry shortly');
    if(requests.size>10000)for(const [key,item] of requests)if(at-item.start>=60000)requests.delete(key);
  }
  db.exec(`CREATE TABLE IF NOT EXISTS events(tenant TEXT,id TEXT,account TEXT,received INTEGER,body TEXT,PRIMARY KEY(tenant,id));
    CREATE INDEX IF NOT EXISTS subject ON events(tenant,account,received);
    CREATE TABLE IF NOT EXISTS cases(tenant TEXT,attempt TEXT,request TEXT,decision TEXT,outcome TEXT,review TEXT,PRIMARY KEY(tenant,attempt));
    CREATE TABLE IF NOT EXISTS audit(tenant TEXT,attempt TEXT,at INTEGER,actor TEXT,action TEXT);
    CREATE TABLE IF NOT EXISTS policies(tenant TEXT,version INTEGER,maker TEXT,checker TEXT,warn INTEGER,hold INTEGER,PRIMARY KEY(tenant,version));
    CREATE TABLE IF NOT EXISTS active(tenant TEXT PRIMARY KEY,version INTEGER);
    CREATE TABLE IF NOT EXISTS recovery(tenant TEXT,attempt TEXT,kind TEXT,status TEXT,PRIMARY KEY(tenant,attempt,kind));
    CREATE TABLE IF NOT EXISTS assignments(tenant TEXT,attempt TEXT,owner TEXT,PRIMARY KEY(tenant,attempt));
    CREATE TABLE IF NOT EXISTS escalations(tenant TEXT,attempt TEXT,at INTEGER,actor TEXT,reason TEXT,PRIMARY KEY(tenant,attempt));`);
  function applyPolicy(result,policy){
    if(!policy)return result;
    const corroborated=result.signals.some(s=>['S01','S03','S04','S13'].includes(s.id)&&s.points>0);
    const action=result.score>=policy.hold && corroborated?'Hold':result.score>=policy.warn?'Warn':'Allow';
    return {...result,policy:action,rulesPolicy:action,policyVersion:'partner-'+policy.version};
  }
  function audit(who,attempt,action){
    db.prepare('INSERT INTO audit VALUES(?,?,?,?,?)').run(who.tenant,attempt,clock(),who.actor,action);
  }
  function exact(data,required,optional=[]){
    const allowed=new Set([...required,...optional]);
    if(required.some(key=>!Object.hasOwn(data,key))||Object.keys(data).some(key=>!allowed.has(key)))fail(400,'Invalid request fields');
  }
  function run(path,data,who){
    const {tenant,role}=who;
    const roles={'/v1/events':'issuer','/v1/decisions':'issuer','/v1/outcomes':'issuer','/v1/reviews':'analyst','/v1/cases':'analyst',
      '/v1/queue':'analyst','/v1/assign':'analyst','/v1/export':'analyst','/v1/audit/search':'analyst','/v1/escalate':'supervisor','/v1/support/request':'issuer','/v1/support/update':'analyst',
      '/v1/support/room':'issuer','/v1/support/agent':'analyst',
      '/v1/policy/propose':'maker','/v1/policy/activate':'checker','/v1/policy/rollback':'checker'};
    if(!Object.hasOwn(roles,path))fail(404,'Unknown route');
    if(role!==roles[path]&&!(role==='supervisor'&&['/v1/queue','/v1/cases','/v1/export','/v1/audit/search','/v1/assign'].includes(path)))fail(403,'Role unavailable');
    if(!data || typeof data!=='object' || Array.isArray(data))fail(400,'Expected an object');
    const shapes={
      '/v1/decisions':[['attempt','account','device','payee','rail','paise','hour']],
      '/v1/outcomes':[['attempt','status']],'/v1/reviews':[['attempt','review']],
      '/v1/cases':[['attempt']],'/v1/assign':[['attempt']],'/v1/export':[['attempt']],
      '/v1/escalate':[['attempt','reason']],'/v1/support/request':[['attempt','kind']],
      '/v1/support/room':[['attempt','consent']],'/v1/support/agent':[['attempt']],
      '/v1/support/update':[['attempt','kind','status']],
      '/v1/policy/propose':[['warn','hold']],'/v1/policy/activate':[['version']],'/v1/policy/rollback':[['version']]
    };
    if(shapes[path])exact(data,shapes[path][0]);
    const now=clock();
    if(path==='/v1/queue'){
      const allowed=['term','outcome','review','limit'];if(Object.keys(data).some(k=>!allowed.includes(k)))fail(400,'Invalid queue filter');
      const term=data.term||'',outcome=data.outcome||'',review=data.review||'',limitCount=data.limit??100;
      if(typeof term!=='string'||term.length>64||typeof outcome!=='string'||typeof review!=='string'||!Number.isInteger(limitCount)||limitCount<1||limitCount>200)fail(400,'Invalid queue filter');
      const rows=db.prepare("SELECT c.attempt,c.decision,c.outcome,c.review,COALESCE((SELECT MIN(a.at) FROM audit a WHERE a.tenant=c.tenant AND a.attempt=c.attempt),?) opened FROM cases c WHERE c.tenant=? AND (? IS NULL OR c.attempt LIKE ?) AND (? IS NULL OR COALESCE(c.outcome,'')=?) AND (? IS NULL OR COALESCE(c.review,'')=?) ORDER BY c.rowid DESC LIMIT ?")
        .all(now,tenant,term||null,'%'+term+'%',outcome||null,outcome,review||null,review,limitCount);
      return rows.map(r=>{const escalation=db.prepare('SELECT reason,at FROM escalations WHERE tenant=? AND attempt=?').get(tenant,r.attempt);return {
        attempt:r.attempt,recommendation:JSON.parse(r.decision).policy,outcome:r.outcome,review:r.review,score:JSON.parse(r.decision).score,
        openedAt:r.opened,ageMs:Math.max(0,now-r.opened),slaDueAt:r.opened+slaMs,slaBreached:now-r.opened>=slaMs,
        escalation:escalation?{reason:escalation.reason,at:escalation.at}:null};});
    }
    if(path==='/v1/audit/search'){
      const allowed=['attempt','action','since','limit'];if(Object.keys(data).some(k=>!allowed.includes(k)))fail(400,'Invalid audit filter');
      const attempt=data.attempt||'',action=data.action||'',since=data.since??0,limitCount=data.limit??200;
      if((attempt&&!token(attempt))||typeof action!=='string'||action.length>80||!Number.isSafeInteger(since)||since<0||!Number.isInteger(limitCount)||limitCount<1||limitCount>500)fail(400,'Invalid audit filter');
      audit(who,'audit','Searched audit history');
      return db.prepare("SELECT attempt,at,actor,action FROM audit WHERE tenant=? AND (? IS NULL OR attempt=?) AND (? IS NULL OR action LIKE ?) AND at>=? ORDER BY rowid DESC LIMIT ?")
        .all(tenant,attempt||null,attempt,action||null,'%'+action+'%',since,limitCount);
    }
    if(path.startsWith('/v1/policy/')){
      if(path.endsWith('/propose')){
        if(!Number.isInteger(data.warn)||!Number.isInteger(data.hold)||data.warn<1||data.hold>100||data.warn>=data.hold)fail(400,'Invalid thresholds');
        const {version}=db.prepare('SELECT COALESCE(MAX(version),0)+1 version FROM policies WHERE tenant=?').get(tenant);
        db.prepare('INSERT INTO policies VALUES(?,?,?,NULL,?,?)').run(tenant,version,who.actor,data.warn,data.hold);
        const prior=db.prepare('SELECT decision FROM cases WHERE tenant=?').all(tenant);
        const changed=prior.map(r=>JSON.parse(r.decision)).filter(r=>applyPolicy(r,{...data,version}).policy!==r.policy).length;
        audit(who,'policy','Proposed '+version);
        return {version,replayed:prior.length,changed};
      }
      const p=db.prepare('SELECT * FROM policies WHERE tenant=? AND version=?').get(tenant,data.version);
      if(!p)fail(404,'Unknown policy version');
      if(p.maker===who.actor)fail(403,'Independent checker required');
      if(path.endsWith('/rollback')&&!p.checker)fail(409,'Policy has never been approved');
      db.prepare('UPDATE policies SET checker=COALESCE(checker,?) WHERE tenant=? AND version=?').run(who.actor,tenant,p.version);
      db.prepare('INSERT OR REPLACE INTO active VALUES(?,?)').run(tenant,p.version);
      audit(who,'policy',path.split('/').pop()+' '+p.version);
      return {active:p.version};
    }
    if(path==='/v1/events'){
      try{validateEvent(data);}catch(error){fail(400,error.message||'Invalid event');}
      if(data.at>now)fail(400,'Event occurs in the future');
      const body=stable(data);
      const previous=db.prepare('SELECT body FROM events WHERE tenant=? AND id=?').get(tenant,data.id);
      if(previous && previous.body!==body)fail(409,'Conflicting event');
      if(!previous)db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(tenant,data.id,data.account,now,body);
      return {id:data.id};
    }
    if(!token(data.attempt))fail(400,'Invalid attempt');
    const row=db.prepare('SELECT * FROM cases WHERE tenant=? AND attempt=?').get(tenant,data.attempt);
    if(path==='/v1/decisions'){
      const {account,device,payee,rail,paise,hour}=data;
      if(![account,device,payee,rail].every(token)||!Number.isSafeInteger(paise)||paise<=0||!Number.isInteger(hour)||hour<0||hour>23||Object.keys(data).length!==7)
        fail(400,'Invalid payment request');
      if(row){
        if(row.request!==stable(data))fail(409,'Conflicting payment request');
        return JSON.parse(row.decision);
      }
      const records=db.prepare('SELECT body,received FROM events WHERE tenant=? AND account=? AND received<=?').all(tenant,account,now)
        .map(r=>({...JSON.parse(r.body),received:r.received}));
      const active=db.prepare('SELECT p.* FROM policies p JOIN active a USING(tenant,version) WHERE tenant=?').get(tenant);
      const result={attempt:data.attempt,...applyPolicy(decide({...data,at:now},records),active)};
      db.prepare('INSERT INTO cases VALUES(?,?,?,?,NULL,NULL)').run(tenant,data.attempt,stable(data),JSON.stringify(result));
      audit(who,data.attempt,result.policy);
      return result;
    }
    if(!row)fail(404,'Unknown attempt');
    if(path==='/v1/support/room'){
      if(data.consent!==true)fail(400,'Customer invitation required');
      rooms.create(tenant,data.attempt);
      audit(who,data.attempt,'Requested separate support session');
      return {customer:rooms.invitation(tenant,data.attempt,'customer'),support:rooms.invitation(tenant,data.attempt,'support')};
    }
    if(path==='/v1/support/agent'){
      const bank=rooms.invitation(tenant,data.attempt,'bank');
      audit(who,data.attempt,'Accessed bank participant invitation');
      return bank;
    }
    if(path==='/v1/assign'){
      const existing=db.prepare('SELECT owner FROM assignments WHERE tenant=? AND attempt=?').get(tenant,data.attempt);
      if(existing&&existing.owner!==who.actor&&role!=='supervisor')fail(409,'Case is already claimed by another analyst');
      if(existing?.owner===who.actor)return {owner:who.actor};
      db.prepare('INSERT OR REPLACE INTO assignments VALUES(?,?,?)').run(tenant,data.attempt,who.actor);
      audit(who,data.attempt,(existing?'Reassigned to ':'Assigned to ')+who.actor);
      return {owner:who.actor};
    }
    if(path==='/v1/escalate'){
      if(!['SLA breach','High risk','Data quality','Customer complaint'].includes(data.reason))fail(400,'Invalid escalation reason');
      const existing=db.prepare('SELECT reason FROM escalations WHERE tenant=? AND attempt=?').get(tenant,data.attempt);
      if(existing){if(existing.reason!==data.reason)fail(409,'Case has already been escalated for a different reason');return {escalated:true,reason:existing.reason};}
      db.prepare('INSERT OR IGNORE INTO escalations VALUES(?,?,?,?,?)').run(tenant,data.attempt,now,who.actor,data.reason);
      audit(who,data.attempt,'Supervisor escalation: '+data.reason);
      return {escalated:true,reason:data.reason};
    }
    if(path.startsWith('/v1/support/')){
      if(!['Callback','Dispute','Secure account'].includes(data.kind))fail(400,'Invalid recovery request');
      if(data.kind==='Dispute' && row.outcome!=='Paid')fail(409,'Dispute requires a paid outcome');
      const current=db.prepare('SELECT status FROM recovery WHERE tenant=? AND attempt=? AND kind=?').get(tenant,data.attempt,data.kind);
      const status=path.endsWith('/request')?'Requested':data.status;
      if(path.endsWith('/request') && current)return current;
      if(current?.status===status)return {status};
      if(!({none:['Requested'],Requested:['Accepted','Failed'],Accepted:['Completed','Failed']}[current?.status||'none']||[]).includes(status))fail(409,'Invalid recovery transition');
      if(path.endsWith('/update')&&!current)fail(404,'No recovery request');
      db.prepare('INSERT OR REPLACE INTO recovery VALUES(?,?,?,?)').run(tenant,data.attempt,data.kind,status);
      audit(who,data.attempt,'Sandbox '+data.kind+' '+status);
      return {status};
    }
    if(path==='/v1/cases'||path==='/v1/export'){
      audit(who,data.attempt,path==='/v1/export'?'Exported evidence':'Opened case');
      return {decision:JSON.parse(row.decision),outcome:row.outcome,review:row.review,
        owner:db.prepare('SELECT owner FROM assignments WHERE tenant=? AND attempt=?').get(tenant,data.attempt)?.owner||null,
        escalation:db.prepare('SELECT reason,at,actor FROM escalations WHERE tenant=? AND attempt=?').get(tenant,data.attempt)||null,
        recovery:db.prepare('SELECT kind,status FROM recovery WHERE tenant=? AND attempt=?').all(tenant,data.attempt),
        timeline:db.prepare('SELECT at,actor,action FROM audit WHERE tenant=? AND attempt=? ORDER BY rowid').all(tenant,data.attempt)};
    }
    if(path==='/v1/outcomes'){
      if(!['Held','Paid','Cancelled','Declined'].includes(data.status))fail(400,'Invalid outcome');
      if(row.outcome!==data.status){
        if(row.outcome && row.outcome!=='Held')fail(409,'Outcome already final');
        db.prepare('UPDATE cases SET outcome=? WHERE tenant=? AND attempt=?').run(data.status,tenant,data.attempt);
        audit(who,data.attempt,data.status);
      }
      return {status:data.status};
    }
    if(!['Suspected scam','Legitimate','Unresolved'].includes(data.review))fail(400,'Invalid review');
    if(row.review!==data.review){
      db.prepare('UPDATE cases SET review=? WHERE tenant=? AND attempt=?').run(data.review,tenant,data.attempt);
      audit(who,data.attempt,data.review);
    }
    return {review:data.review};
  }
  const server=http.createServer(async(req,res)=>{
    function reply(status,obj){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'});res.end(JSON.stringify(obj));}
    try{
      if(req.method==='GET' && req.url==='/health'){reply(200,{status:'ok',service:'winch-partner',apiVersion:'1.0.0'});return;}
      if(req.method==='GET' && req.url==='/openapi.json'){reply(200,require('./contract'));return;}
      const pages={'/':'console.html','/room':'room.html','/voice':'voice-lab.html','/voice-client.js':'voice-client.js','/voice-worklet.js':'voice-worklet.js'};
      if(req.method==='GET' && Object.hasOwn(pages,req.url)){
        res.writeHead(200,{'Content-Type':req.url.endsWith('.js')?'application/javascript; charset=utf-8':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'});
        res.end(readFileSync(pathModule.join(__dirname,pages[req.url])));return;
      }
      if(req.method==='POST' && req.url==='/voice/new'){
        const host=req.headers.host;
        if(!/^127\.0\.0\.1:\d+$/.test(host)||req.headers.origin!=='http://'+host)fail(403,'Use the local voice lab');
        const attempt=randomBytes(16).toString('hex');
        rooms.create('voice-lab',attempt,true);
        reply(200,['customer','caller'].map(role=>rooms.invitation('voice-lab',attempt,role)));return;
      }
      const roomAction=/^\/room\/(join|leave|signal|poll|consent|audio)$/.exec(req.url);
      const who=keys.get(req.headers.authorization);
      if(!who&&!roomAction)fail(401,'Authentication required');
      if(req.method!=='POST'||!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))fail(400,'Expected JSON POST');
      let size=0; const chunks=[];
      const maxBytes=roomAction?.[1]==='audio'?345000:16384;
      for await(const chunk of req){size+=chunk.length;if(size>maxBytes)fail(413,'Request too large');chunks.push(chunk);}
      let data;try{data=JSON.parse(Buffer.concat(chunks));}catch{fail(400,'Invalid JSON body');}
      const identity=who?`${who.tenant}:${who.actor}`:`room:${String(data.token||data.room||'anonymous')}`;
      limit(identity,clock(),roomAction?.[1]==='audio'?30:300);
      if(roomAction?.[1]==='audio'){
        try{rooms.interact('authorizeAudio',data);}catch(error){fail(403,error.message||'Audio consent is unavailable');}
        if(!['en','ta','hi','auto'].includes(data.language)||typeof data.pcm!=='string'||data.pcm.length>341336)fail(400,'Invalid speech chunk');
        const result=await voice.run(data.pcm,data.language);
        let session;try{session=rooms.interact('authorizeAudio',data);}catch(error){fail(403,error.message||'Audio consent changed');}
        session.transcription=result.transcript?{text:result.transcript,english:result.english||'',language:result.language||'unknown',state:result.state,reasons:result.reasons||[],at:clock()}:null;
        session.alert=result.state==='warning'?{reasons:result.reasons,source:result.source,at:clock()}:null;
        session.payment=['payment_request','payment_discussion','verify_recipient'].includes(result.state)?{state:result.state,at:clock()}:null;
        reply(200,result);return;
      }
      if(roomAction){try{reply(200,rooms.interact(roomAction[1],data));}catch(error){fail(400,error.message||'Invalid room request');}return;}
      db.exec('BEGIN IMMEDIATE');
      try{const result=run(req.url,data,who);db.exec('COMMIT');reply(200,result);}
      catch(e){db.exec('ROLLBACK');throw e;}
    }catch(e){
      if(e.status&&e.status<500){reply(e.status,{error:e.message});return;}
      const requestId=randomBytes(8).toString('hex');
      console.error('WINCH request failed',requestId,e.message);
      reply(500,{error:'Internal service error',requestId});
    }
  });
  server.on('close',()=>{voice.close();rooms.close();db.close();});
  return server;
}
if(require.main===module){
  const production=process.env.NODE_ENV==='production';
  const keys=new Map();
  if(production){
    let configured;try{configured=JSON.parse(process.env.WINCH_API_KEYS||'');}catch{throw Error('WINCH_API_KEYS must be a JSON array');}
    if(!Array.isArray(configured)||!configured.length)throw Error('Configure WINCH_API_KEYS before production startup');
    for(const item of configured){
      if(!item||typeof item.key!=='string'||item.key.length<32||!token(item.tenant)||!roles.has(item.role)||!token(item.actor))throw Error('Invalid production tenant role key entry');
      const header='Bearer '+item.key;if(keys.has(header))throw Error('Duplicate production key');
      keys.set(header,{tenant:item.tenant,role:item.role,actor:item.actor});
    }
  }else{
    for(const tenant of ['aster','psp'])for(const role of ['issuer','analyst','maker','checker','supervisor']){
      const secret=randomBytes(24).toString('hex');keys.set('Bearer '+secret,{tenant,role,actor:tenant+'-'+role});
      console.log(tenant,role,secret);
    }
  }
  const filename=process.env.WINCH_SANDBOX_DB||(production?'':'partner/sandbox.sqlite');
  if(!filename)throw Error('WINCH_SANDBOX_DB must point to persistent storage in production mode');
  const port=Number(process.env.PORT||8771),host=process.env.HOST||(production?'0.0.0.0':'127.0.0.1');
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT');
  service(filename,keys,Date.now,{production}).listen(port,host,()=>console.log('WINCH partner sandbox listening on '+host+':'+port));
}
module.exports={service};
