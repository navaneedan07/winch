'use strict';

const {assess}=require('../banking/dist/winch');
const minute=60000, day=1440*minute;

// Fields at this boundary are tokens or enumerations supplied by the institution.
const fields={
  submitCall:['attempt','state'],entryCall:['attempt','state'],remoteAccess:['attempt','detected'],
  reputation:['attempt','matched','expires'],payeeAdded:['payee'],paid:['payee','paise','rail','hour'],
  attempt:['attempt'],binding:['device'],setting:['change'],otp:['payee','purpose'],
  sim:['device','change']
};
function validateEvent(e){
  if(!e || !Object.hasOwn(fields,e.type)) throw Error('Unknown event type');
  const keys=['id','account','at','type',...fields[e.type]];
  if(Object.keys(e).some(k=>!keys.includes(k)) || keys.some(k=>!Object.hasOwn(e,k))) throw Error('Invalid event fields');
  for(const k of ['id','account','attempt','payee','device','rail']){
    if(k in e && !(typeof e[k]==='string' && /^[a-zA-Z0-9_-]{1,64}$/.test(e[k]))) throw Error('Invalid token');
  }
  for(const k of ['at','paise','expires','hour']){
    if(k in e && (!Number.isSafeInteger(e[k]) || e[k]<0)) throw Error('Invalid number');
  }
  if(e.hour>23 || e.paise===0) throw Error('Invalid payment');
  for(const [key,values] of Object.entries({state:['Active','Idle','Ringing','Unknown'],visible:[true,false],matched:[true,false],
    purpose:['payee-add','login'],change:e.type==='sim'?['swap','port','default-subscription']:['limit-increase','security-reset','limit-decrease','other']})){
    if(key in e && !values.includes(e[key])) throw Error('Invalid category');
  }
}
function decide(request,events){
  const {at,account,attempt,device,payee,paise,rail,hour}=request;
  const eligible=events.filter(e=>e.account===account && e.at<=at && e.received<=at)
    .sort((a,b)=>a.at-b.at || a.id.localeCompare(b.id));
  const of=(type,predicate=()=>true)=>eligible.filter(e=>e.type===type && predicate(e));
  const last=(type,predicate)=>of(type,predicate).at(-1);
  const sameAttempt=e=>e.attempt===attempt;
  const obs={};
  function set(id,match,description,records,sampled=at){
    obs[id]={at:sampled,match,value:description,source:'Partner sandbox / '+records.map(e=>e.type).filter((v,i,a)=>a.indexOf(v)===i).join(', '),quality:'fixture'};
    obs[id].eventIds=records.map(e=>e.id);
  }
  for(const [id,type] of [['S01','submitCall'],['S02','entryCall']]){
    const e=last(type,sameAttempt);
    if(e) set(id,e.state==='Unknown'?null:e.state==='Active',e.state,[e],e.at);
  }
  const remoteAccess=last('remoteAccess',sameAttempt);
  if(remoteAccess)set('S03',remoteAccess.detected,remoteAccess.detected?'Remote-access or screen-sharing indicator':'No remote-access indicator',[remoteAccess],remoteAccess.at);
  const rep=last('reputation',sameAttempt);
  if(rep && rep.expires>=at)set('S04',rep.matched,rep.matched?'Reference feed match':'No reference match',[rep],rep.at);
  const added=last('payeeAdded',e=>e.payee===payee);
  if(added)set('S05',at-added.at<=day,'Beneficiary age in minutes: '+Math.floor((at-added.at)/minute),[added]);
  const history=of('paid',e=>e.at<at && e.at>=at-90*day && e.rail===rail);
  if(history.length>=10){
    const sorted=history.map(e=>e.paise).sort((a,b)=>a-b);
    const unusual=paise>=5*sorted[Math.floor(sorted.length/2)];
    set('S06',unusual,unusual?'Above historical size threshold':'Within historical range',history);
    const familiar=history.some(e=>e.payee===payee);
    const normalHour=history.some(e=>Math.min(Math.abs(hour-e.hour),24-Math.abs(hour-e.hour))<=2);
    set('S11',!familiar&&!normalHour,'Payee and time-of-day comparison',history);
  }
  const attempts=of('attempt',e=>at-e.at<5*minute);
  if(attempts.length){
    const count=new Set([attempt,...attempts.map(e=>e.attempt)]).size;
    set('S07',count>=3,count+' distinct attempts in five minutes',attempts);
  }
  const binding=last('binding',e=>e.device===device);
  if(binding)set('S08',at-binding.at<=day,'Binding age in minutes: '+Math.floor((at-binding.at)/minute),[binding]);
  const settings=of('setting',e=>['limit-increase','security-reset'].includes(e.change) && at-e.at<=day);
  const setting=settings.at(-1);
  if(setting)set('S09',true,setting.change,[setting]);
  const otp=last('otp',e=>e.payee===payee&&e.purpose==='payee-add'&&at-e.at<=10*minute);
  if(otp && added && otp.at<=added.at && at-added.at<=10*minute && obs.S06?.match)
    set('S10',true,'Payee challenge before addition and unusually large transfer',[otp,added]);
  const clustered=settings.find(e=>binding && added && binding.at<e.at && e.at<added.at && at-binding.at<=10*minute);
  if(clustered)set('S12',true,'Device binding, settings change and payee addition before transfer',[binding,clustered,added]);
  const sim=last('sim',e=>e.device===device && ['swap','port'].includes(e.change));
  if(sim)set('S13',at-sim.at<=day,sim.change,[sim]);
  const result=assess(obs,at);
  for(const s of result.signals)s.eventIds=obs[s.id]?.eventIds||[];
  return result;
}
module.exports={validateEvent,decide,eventFields:fields};
