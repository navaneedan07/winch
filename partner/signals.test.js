'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fixtures}=require('./replay');
const {decide}=require('./features');
const now=Date.UTC(2026,10,19,12), minute=60000;
const request={at:now,account:'demo',attempt:'pay1',device:'handset',payee:'new',paise:4800000,rail:'upi',hour:2};
const defaultEvents=fixtures().map(e=>({...e,received:e.at}));
function match(id,events,overrides={}){
  return decide({...request,...overrides},events).signals.find(s=>s.id===id).match;
}
const change=(type,fn)=>defaultEvents.map(e=>e.type===type?fn(e):e);
const cases=[
  ['S01','idle at submit',change('submitCall',e=>({...e,state:'Idle'})),false],
  ['S02','call starts after entry',change('entryCall',e=>({...e,state:'Idle'})),false],
  ['S03','remote access indicator cleared',change('remoteAccess',e=>({...e,detected:false})),false],
  ['S04','expired reputation result',change('reputation',e=>({...e,expires:now-1})),null],
  ['S05','old payee added long ago',change('payeeAdded',e=>({...e,at:now-7*1440*minute})),false],
  ['S06','typical payment',defaultEvents,false,{paise:100000}],
  ['S07','same attempt delivered twice',change('attempt',e=>({...e,attempt:'first'})),false],
  ['S08','device bound long ago',change('binding',e=>({...e,at:now-7*1440*minute})),false],
  ['S09','only a limit decrease',change('setting',e=>({...e,change:'limit-decrease'})),null],
  ['S10','unrelated login challenge',change('otp',e=>({...e,purpose:'login'})),null],
  ['S11','usual hour even though amount is large',defaultEvents,false,{hour:12}],
  ['S12','payee addition precedes binding',change('payeeAdded',e=>({...e,at:now-10*minute})),null],
  ['S13','default subscription changes',change('sim',e=>({...e,change:'default-subscription'})),null]
];
for(const [id,title,events,expected,override] of cases)test(id+' / '+title,()=>{
  assert.equal(match(id,defaultEvents),true);assert.equal(match(id,events,override),expected);
});
test('Aster rules keep an ordinary call-only payment allowed despite high model band',()=>{
  const bank=require('../banking/dist/engine'),sdk=require('../banking/dist/winch');
  const call={state:'Active',source:'test reading'};
  const first=bank.assess(bank.people[0].id,50000,call);
  const model={model:'gemma3:1b',band:'high',reasons:['S01'],vector:sdk.modelVector(first.signals)};
  const decision=bank.assess(bank.people[0].id,50000,call,model);
  assert.equal(decision.modelPoints,0);assert.equal(decision.policy,'Allow');
  const changed=bank.assess('new@demo',4800000,call,model);
  assert.equal(changed.model,null);assert.equal(changed.policy,'Hold');
});
test('Aster host-window capture metadata is not treated as S03 remote-access evidence',()=>{
  const bank=require('../banking/dist/engine');
  const result=bank.assess(bank.people[0].id,50000,{state:'Idle',source:'test reading',capture:true});
  const signal=result.signals.find(s=>s.id==='S03');
  assert.equal(signal.match,null);assert.equal(signal.points,0);assert.equal(result.policy,'Allow');
});
test('Aster challenge requests retain a bounded customer reason and reject unknown values',()=>{
  const bank=require('../banking/dist/engine'),rows=[];
  const record=bank.create(rows,{ref:'W-0123456789ABCDEF',id:'new@demo',name:'New payee',paise:4800000},
    {state:'Active',source:'test'},null,{state:'Idle',source:'test',at:Date.now()});
  assert.equal(record.status,'Held');
  bank.update(rows,record.ref,'challenge','Recipient is someone I know');
  assert.equal(record.challenge,'Requested');assert.equal(record.challengeReason,'Recipient is someone I know');
  const other=bank.create(rows,{ref:'W-1123456789ABCDEF',id:'new2@demo',name:'Another payee',paise:4800000},
    {state:'Active',source:'test'},null,{state:'Idle',source:'test',at:Date.now()});
  assert.throws(()=>bank.update(rows,other.ref,'challenge','free text'),/Choose what you want reviewed/);
});
