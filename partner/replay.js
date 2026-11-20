'use strict';
// A second host using only the HTTP contract. Synthetic partner-feed events stay
// in this sandbox; the Android handset supplies its own real telephony evidence.
const assert=require('node:assert/strict');
const {service}=require('./server');
const {decide}=require('./features');
const Bank=require('../banking/dist/engine');
const now=Date.UTC(2026,10,19,12), minute=60000;
const payment={account:'demo',attempt:'pay1',device:'handset',payee:'new',paise:4800000,rail:'upi',hour:2};
function fixtures(){
  let events=[];
  function event(type,minutes,fields){
    const at=now-minutes*minute;
    events.push({id:'e'+events.length,account:'demo',type,at,...fields});
  }
  for(let i=0;i<10;i++)event('paid',1440+i,{payee:'usual',paise:100000,rail:'upi',hour:12});
  event('entryCall',4,{attempt:'pay1',state:'Active'});
  event('submitCall',0,{attempt:'pay1',state:'Active'});
  event('remoteAccess',0,{attempt:'pay1',detected:true});
  event('reputation',0,{attempt:'pay1',matched:true,expires:now+minute});
  event('binding',9,{device:'handset'});
  event('setting',7,{change:'limit-increase'});
  event('otp',5,{payee:'new',purpose:'payee-add'});
  event('payeeAdded',3,{payee:'new'});
  event('attempt',2,{attempt:'first'});
  event('attempt',1,{attempt:'second'});
  event('sim',15,{device:'handset',change:'swap'});
  return events;
}
async function replay(){
  const keys=new Map([['Bearer a',{tenant:'psp',role:'issuer',actor:'host'}],
    ['Bearer b',{tenant:'psp',role:'analyst',actor:'reviewer'}],
    ['Bearer b2',{tenant:'psp',role:'analyst',actor:'reviewer2'}],
    ['Bearer c',{tenant:'other',role:'analyst',actor:'other'}],
    ['Bearer s',{tenant:'psp',role:'supervisor',actor:'supervisor'}],
    ['Bearer m',{tenant:'psp',role:'maker',actor:'writer'}],
    ['Bearer k',{tenant:'psp',role:'checker',actor:'approver'}]]);
  const server=service(':memory:',keys,()=>now);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  async function post(path,data,key='a',expected=200){
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/v1/'+path,{
      method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data)});
    const body=await response.json();
    assert.equal(response.status,expected,JSON.stringify(body));
    return body;
  }
  try{
    const events=fixtures();
    for(const e of [...events].reverse())await post('events',e);
    await post('events',events[0]);
    await post('events',{...events[0],paise:123},'a',409);
    await post('events',{...events[0],otpValue:'must-be-rejected'},'a',400);
    await post('outcomes',{attempt:'pay1',status:'Paid',account:'unexpected'},'a',400);
    const result=await post('decisions',payment);
    assert.equal(result.signals.filter(s=>s.match===true && s.quality==='fixture').length,13);
    assert.equal(result.policy,'Hold');
    await post('events',{...events[0],id:'laterEvidence',type:'paid',paise:200});
    assert.deepEqual(await post('decisions',payment),result);
    await post('decisions',{...payment,paise:42},'a',409);
    await post('outcomes',{attempt:'pay1',status:'Held'});
    await post('outcomes',{attempt:'pay1',status:'Cancelled'});
    await post('outcomes',{attempt:'pay1',status:'Cancelled'});
    await post('outcomes',{attempt:'pay1',status:'Paid'},'a',409);
    await post('reviews',{attempt:'pay1',review:'Suspected scam'},'b');
    await post('cases',{attempt:'pay1'},'a',403);
    await post('cases',{attempt:'pay1'},'c',404);
    await post('cases',{attempt:'pay1'},'no-key',401);
    const incident=await post('cases',{attempt:'pay1'},'b');
    assert.deepEqual(incident.timeline.map(e=>e.action),['Hold','Held','Cancelled','Suspected scam','Opened case']);
    const queue=await post('queue',{term:'pay1',outcome:'Cancelled',review:'Suspected scam',limit:10},'b');
    assert.equal(queue.length,1);assert.equal(queue[0].slaBreached,false);assert.equal(queue[0].ageMs,0);
    await post('support/request',{attempt:'pay1',kind:'Dispute'},'a',409);
    await post('support/request',{attempt:'pay1',kind:'Callback'});
    await post('support/update',{attempt:'pay1',kind:'Callback',status:'Completed'},'b',409);
    await post('support/update',{attempt:'pay1',kind:'Callback',status:'Accepted'},'b');
    await post('support/update',{attempt:'pay1',kind:'Callback',status:'Completed'},'b');
    await post('assign',{attempt:'pay1'},'b');
    await post('assign',{attempt:'pay1'},'b2',409);
    const pack=await post('export',{attempt:'pay1'},'b');
    assert.equal(pack.owner,'reviewer');assert.equal(pack.recovery[0].status,'Completed');
    assert.equal(pack.timeline.at(-1).action,'Exported evidence');
    await post('escalate',{attempt:'pay1',reason:'SLA breach'},'b',403);
    await post('escalate',{attempt:'pay1',reason:'SLA breach',unknown:'rejected'},'s',400);
    await post('escalate',{attempt:'pay1',reason:'SLA breach'},'s');
    await post('escalate',{attempt:'pay1',reason:'SLA breach'},'s');
    await post('escalate',{attempt:'pay1',reason:'High risk'},'s',409);
    const escalated=await post('cases',{attempt:'pay1'},'s');
    assert.equal(escalated.escalation.actor,'supervisor');
    await post('assign',{attempt:'pay1'},'s');
    assert.equal((await post('cases',{attempt:'pay1'},'b')).owner,'supervisor');
    const audit=await post('audit/search',{attempt:'pay1',limit:20},'s');
    assert.ok(audit.some(e=>e.action==='Supervisor escalation: SLA breach'));
    assert.ok(audit.every(e=>e.attempt==='pay1'));
    const invitations=await post('support/room',{attempt:'pay1',consent:true});
    const agentInvite=await post('support/agent',{attempt:'pay1'},'b');
    async function signalling(path,data,expected=200){
      const response=await fetch('http://127.0.0.1:'+server.address().port+'/room/'+path,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      assert.equal(response.status,expected);return response.json();
    }
    await signalling('join',{...invitations.customer,consent:false},400);
    const customer={...invitations.customer,...await signalling('join',{...invitations.customer,consent:true})};
    await signalling('join',{...invitations.customer,consent:true},400);
    const bank={...agentInvite,...await signalling('join',{...agentInvite,consent:true})};
    await signalling('join',{...invitations.support,consent:true});
    assert.equal((await signalling('poll',customer)).members.length,3);
    await signalling('signal',{...customer,to:'bank',type:'offer',payload:'synthetic signalling fixture'});
    assert.ok((await signalling('poll',bank)).events.some(e=>e.from==='customer'&&e.type==='offer'));
    await signalling('leave',bank);
    await signalling('poll',customer,400);
    const proposed=await post('policy/propose',{warn:30,hold:70},'m');
    assert.equal(proposed.replayed,1);
    await post('policy/activate',{version:1},'m',403);
    await post('policy/rollback',{version:1},'k',409);
    await post('policy/activate',{version:1},'k');
    const second=await post('decisions',{...payment,attempt:'pay2'});
    assert.equal(second.policyVersion,'partner-1');
    await post('outcomes',{attempt:'pay2',status:'Paid'});
    await post('support/request',{attempt:'pay2',kind:'Dispute'});
    await post('support/update',{attempt:'pay2',kind:'Dispute',status:'Failed'},'b');
    await post('policy/propose',{warn:39,hold:89},'m');
    await post('policy/activate',{version:2},'k');
    await post('policy/rollback',{version:1},'k');
    assert.deepEqual(await post('decisions',payment),result);
    const input={...payment,at:now};
    const chronological=events.map(e=>({...e,received:e.at}));
    assert.deepEqual(decide(input,chronological),decide(input,chronological.slice().reverse()));
    for(const modify of [e=>({...e,received:now+1}),e=>({...e,account:'other'})]){
      assert.ok(decide(input,chronological.map(modify)).signals.every(s=>s.match===null));
    }
    const state=decide(input,chronological.filter(e=>e.type!=='entryCall').map(e=>e.type==='submitCall'?{...e,at:now-2*minute}:e));
    assert.equal(state.signals[0].quality,'stale');
    assert.equal(state.signals[1].quality,'unknown');
    const rows=[],paymentDraft={ref:'abc',name:'Demo',id:'new@demo',paise:4800000};
    const active={state:'Active',source:'test'};
    const held=Bank.create(rows,paymentDraft,active,null,{...active,at:Date.now()});
    assert.equal(held.status,'Held');assert.equal(Bank.balance(rows),4850000);
    assert.equal(Bank.create(rows,paymentDraft,active),held);
    Bank.update(rows,'abc','challenge','I need help deciding');assert.equal(held.challenge,'Requested');
    held.reviewAfter=Date.now()-1;Bank.update(rows,'abc','expire');
    Bank.update(rows,'abc','approve');assert.equal(held.status,'Expired');assert.equal(Bank.balance(rows),4850000);
    console.log('PASS: 13 fixture signals, distinct host, chronological replay, tenant and role isolation, retries, frozen decisions, case closure, Aster hold and expiry.');
  }finally{await new Promise(resolve=>server.close(resolve));}
}
if(require.main===module)replay().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={fixtures,replay};
