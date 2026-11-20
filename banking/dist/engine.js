'use strict';
const Bank = (() => {
  const people = [
    {name:'Meera Shah', id:'meera@demo', initials:'MS', tone:'peach'},
    {name:'Arjun Iyer', id:'arjun@demo', initials:'AI', tone:'lilac'},
    {name:'Fresh Mart', id:'freshmart@demo', initials:'FM', tone:'mint'}
  ];
  const startingBalance = 4850000;
  const usualPayment = 150000;
  const money = value => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:value % 100 ? 2 : 0}).format(value/100);
  function parseAmount(input) {
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(input)) return 0;
    const [rupees, paise=''] = input.split('.');
    return Number(rupees)*100 + Number(paise.padEnd(2,'0'));
  }
  const sdk=typeof module==='undefined' ? Winch : require('./winch.js');
  function assess(id,paise,call,model=null,context={}) {
    const at=context.at ?? Date.now();
    const obs=(match,value,source,quality='observed')=>({match,value,source,quality,at});
    const saved=people.some(p=>p.id===id);
    const large=paise>=usualPayment*5;
    const evidence={
      S01:obs(call.state==='Unknown'?null:call.state==='Active',call.state,call.source),
      S05:obs(!saved,saved?'Saved recipient':'New recipient','Demo bank address book','fixture'),
      S06:obs(large,large?'At least 5× usual payment':'Within demo range','Fictional ₹1,500 typical payment','fixture')
    };
    if(context.entry) evidence.S02={...obs(context.entry.state==='Unknown'?null:context.entry.state==='Active',
      context.entry.state,context.entry.source),at:context.entry.at};
    if(context.voice?.threatDetected){
      evidence.S04=obs(true,'Speech AI flagged scam coercion: '+(context.voice.threatSummary||context.voice.threatReason),'On-device Whisper & Gemma Voice Shield','observed');
    } else if(context.voice?.active){
      evidence.S04=obs(false,'Speech shield active: '+(context.voice.status||'No coercion heard'),'On-device Whisper Voice Shield','observed');
    }
    if(context.rows){
      const recent=new Set(context.rows.filter(r=>r.kind!=='credit' && r.ref!==context.ref &&
        Date.parse(r.date)<=at && Date.parse(r.date)>at-300000).map(r=>r.ref)).size+1;
      evidence.S07=obs(recent>=3,recent+' attempts in five minutes','Simulated bank ledger','fixture');
    }
    return sdk.assess(evidence,at,model);
  }
  const balance = rows => rows.reduce((value,r)=>value+(r.kind==='credit' ? r.paise : r.status==='Paid' ? -r.paise : 0),startingBalance);
  function credit(rows,ref){
    const existing=rows.find(r=>r.ref===ref);
    if(existing)return existing;
    const date=new Date().toISOString();
    const record={kind:'credit',ref,date,paise:5000000,name:'Demo account top-up',id:'Aster Bank',status:'Credited',policy:'Account credit',score:0,signals:[],revision:1,events:[{date,text:'Demo funds added'}]};
    rows.unshift(record);return record;
  }
  function create(rows,draft,call,model=null,entry=null,voice=null) {
    const existing=rows.find(r=>r.ref===draft.ref);
    if(existing) return existing;
    if(!Number.isSafeInteger(draft.paise)||draft.paise<=0||draft.paise>balance(rows)) throw Error('Enter an amount within your available balance.');
    const risk=assess(draft.id,draft.paise,call,model,{entry,rows,ref:draft.ref,voice});
    const status={Allow:'Paid',Warn:'Needs confirmation',Hold:'Held'}[risk.policy];
    const date=new Date().toISOString();
    const record={...draft,...risk,status,date,revision:1,voice,
      hostEvidence:{entry:entry?.snapshot||null,submission:call?.snapshot||null,voice:voice||null},
      events:[{date,text:'Payment reviewed'},{date,text:'Bank decision: '+risk.policy},{date,text:status}]};
    if(status==='Held')record.reviewAfter=risk.decisionAt+5*60000;
    rows.unshift(record);
    return record;
  }
  function update(rows,ref,action,answer) {
    const r=rows.find(x=>x.ref===ref);
    if(!r) throw Error('Payment could not be found.');
    let text;
    if(action==='challenge' && ['Held','Needs confirmation'].includes(r.status) && !r.challenge){
      const allowed=['Recipient is someone I know','I expected this payment','I need help deciding','Something else'];
      if(!allowed.includes(answer))throw Error('Choose what you want reviewed.');
      r.challenge='Requested';r.challengeReason=answer;text='Customer requested review of the intervention';
    }
    if(action==='expire' && r.status==='Held' && Number.isFinite(r.reviewAfter) && Date.now()>=r.reviewAfter){
      r.status='Expired';text='Hold expired without a debit';
    }
    if(action==='cancel' && ['Held','Needs confirmation'].includes(r.status)) {r.status='Cancelled';text='Customer cancelled';}
    if(action==='approve' && r.status==='Needs confirmation'){
      if(r.paise>balance(rows)) throw Error('Insufficient available balance.');
      r.status='Paid';text='Customer confirmed the recipient';
    }
    if(action==='report' && !r.report){
      const allowed=['Someone asked me to transfer money','I shared a PIN or account details','I do not recognise this payment','I sent this payment and need urgent help'];
      if(!allowed.includes(answer))throw Error('Choose the closest incident description.');
      r.report=answer;text='Customer reported: '+answer;
    }
    if(text){r.revision++;r.events.push({date:new Date().toISOString(),text});}
    return r;
  }
  return {people,money,parseAmount,balance,assess,create,update,credit};
})();
if(typeof module!=='undefined') module.exports=Bank;
