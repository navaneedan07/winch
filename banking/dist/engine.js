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
  function assess(id, paise, call, model=null) {
    const signals = [
      {label:'Cellular call', value:call.state, source:call.source, points:call.state==='Active' ? 20 : 0},
      {label:'Beneficiary', value:people.some(p=>p.id===id) ? 'Saved recipient' : 'New recipient', source:'Demo bank address book', points:people.some(p=>p.id===id) ? 0 : 30},
      {label:'Payment size', value:paise >= usualPayment*5 ? 'At least 5× usual payment' : 'Within demo range', source:'Fictional ₹1,500 typical payment', points:paise >= usualPayment*5 ? 45 : 0}
    ];
    const base = signals.reduce((sum,s)=>sum+s.points,0);
    const modelPoints = model?.band==='high' && base>=30 ? 10 : model?.band==='medium' && base>=30 ? 5 : 0;
    const score = Math.min(100,base+modelPoints);
    const policy=score>=85 && call.state==='Active' ? 'Hold' : score>=40 ? 'Warn' : 'Allow';
    return {signals,score,policy,model,modelPoints};
  }
  const balance = rows => rows.reduce((value,r)=>value+(r.kind==='credit' ? r.paise : r.status==='Paid' ? -r.paise : 0),startingBalance);
  function credit(rows,ref){
    const existing=rows.find(r=>r.ref===ref);
    if(existing)return existing;
    const date=new Date().toISOString();
    const record={kind:'credit',ref,date,paise:5000000,name:'Demo account top-up',id:'Aster Bank',status:'Credited',policy:'Account credit',score:0,signals:[],revision:1,events:[{date,text:'Demo funds added'}]};
    rows.unshift(record);return record;
  }
  function create(rows,draft,call,model=null) {
    const existing=rows.find(r=>r.ref===draft.ref);
    if(existing) return existing;
    if(!Number.isSafeInteger(draft.paise)||draft.paise<=0||draft.paise>balance(rows)) throw Error('Enter an amount within your available balance.');
    const risk=assess(draft.id,draft.paise,call,model);
    const status={Allow:'Paid',Warn:'Needs confirmation',Hold:'Held'}[risk.policy];
    const date=new Date().toISOString();
    const record={...draft,...risk,status,date,revision:1,events:[{date,text:'Payment reviewed'},{date,text:'Bank decision: '+risk.policy},{date,text:status}]};
    rows.unshift(record);
    return record;
  }
  function update(rows,ref,action,answer) {
    const r=rows.find(x=>x.ref===ref);
    if(!r) throw Error('Payment could not be found.');
    let text;
    if(action==='cancel' && ['Held','Needs confirmation'].includes(r.status)) {r.status='Cancelled';text='Customer cancelled';}
    if(action==='approve' && r.status==='Needs confirmation'){
      if(r.paise>balance(rows)) throw Error('Insufficient available balance.');
      r.status='Paid';text='Customer confirmed the recipient';
    }
    if(action==='report' && !r.report){r.report=answer;text='Customer reported: '+answer;}
    if(text){r.revision++;r.events.push({date:new Date().toISOString(),text});}
    return r;
  }
  return {people,money,parseAmount,balance,assess,create,update,credit};
})();
if(typeof module!=='undefined') module.exports=Bank;
