'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {people,money}=Bank;
const native=window.WinchDevice;
const remoteMode=new URLSearchParams(location.search).has('relay');
const consoleMode=new URLSearchParams(location.search).has('console')||remoteMode;
const main=$('view');
let rows=[],draft=null,busy=false,filter='',relayOnline=false;
const summaries=new Map();
const pendingModels=new Map();
const baseNav=document.querySelector('nav').innerHTML;
let hidden=localStorage.getItem('hide-balance')==='yes';
const ref=()=> 'W-'+Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
const page=()=>decodeURIComponent(location.hash.slice(1))||(consoleMode?'console':'home');
const go=name=>{if(page()===name)render();else location.hash=name;};
const button=(title,act,cls='primary')=>'<button class="'+cls+'" data-act="'+act+'">'+title+'</button>';
const head=(title,sub='')=>'<div class="eyebrow">'+sub+'</div><h1>'+title+'</h1>';
const back=target=>'<button class="back" data-go="'+target+'">‹ Back</button>';
const avatar=p=>'<span class="avatar '+(p.tone||'lilac')+'">'+esc(p.initials||p.name.slice(0,2).toUpperCase())+'</span>';
const shortDate=d=>new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const fields=items=>'<dl>'+items.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd'+(['Recipient','Note','Reference','UPI ID'].includes(k)?' translate="no"':'')+'>'+esc(v)+'</dd>').join('')+'</dl>';
function call(attempt=null){
  if(attempt&&native?.observeBeforeSubmit){
    try{
      const snapshot=JSON.parse(native.observeBeforeSubmit(attempt));
      const submit=(snapshot.observations||[]).find(x=>x.id==='S01');
      return {state:snapshot.submitState||'Unknown',source:'Android telephony',at:snapshot.submitAt,
        capture:null,snapshot};
    }catch(error){console.warn('WINCH pre-submit snapshot unavailable',error);}
  }
  const recording=native?.hostWindowCaptureState?.() ?? native?.hostRecordingState?.();
  return {state:native?native.callState():'Unknown',source:native?'Android telephony':'Device signal unavailable',at:Date.now(),
    capture:recording===1?true:recording===0?false:null};
}
window.modelResult=(key,data)=>{const resolve=pendingModels.get(key);if(resolve){try{resolve(JSON.parse(data));}catch{resolve(null);}}};
function evaluatePayment(payment,reading){
  if(!native?.isPaired())return Promise.resolve(null);
  const evidence=Bank.assess(payment.id,payment.paise,reading,null,{entry:draft.entry,rows,ref:payment.ref}).signals;
  const vector=Winch.modelVector(evidence);
  return new Promise(resolve=>{
    const finish=value=>{clearTimeout(timer);pendingModels.delete(payment.ref);resolve(value&&['gemma3:1b','gemma3:4b'].includes(value.model)&&['low','medium','high'].includes(value.band)?{...value,vector}:null);};
    const timer=setTimeout(()=>finish(null),10000);
    pendingModels.set(payment.ref,finish);
    native.assess(payment.ref,JSON.stringify({signals:vector}));
  });
}
function newDraft(person,existing){
  const attempt=existing?.ref||ref();let entry=existing?.entry;
  if(!entry&&native?.beginPayment){
    try{const snapshot=JSON.parse(native.beginPayment(attempt));entry={state:snapshot.entryState||'Unknown',source:'Android telephony',at:snapshot.entryAt,snapshot};}
    catch(error){console.warn('WINCH payment-entry snapshot unavailable',error);}
  }
  draft={ref:attempt,entry:entry||{...call(),at:Date.now()},id:person?.id||'',name:person?.name||'',amount:'',note:''};filter='';
  go(person?'amount':'recipient');
}
function list(items,analyst=false){
  if(!items.length)return '<p class="empty">No demo payments yet.</p>';
  return items.map(r=>'<button class="row" data-go="'+(analyst?'case/':'receipt/')+esc(r.ref)+'">'+avatar(people.find(p=>p.id===r.id)||r)+'<span class="detail"><b>'+esc(r.name)+'</b><small>'+esc(r.status)+' · '+shortDate(r.date)+'</small></span><strong>'+money(r.paise)+'</strong></button>').join('');
}
function recipients(){
  const query=filter.toLowerCase();
  const found=people.filter(p=>(p.name+' '+p.id).toLowerCase().includes(query));
  $('matches').innerHTML=found.map(p=>'<button class="row" data-person="'+p.id+'">'+avatar(p)+'<span class="detail"><b>'+p.name+'</b><small>'+p.id+'</small></span></button>').join('')||'<p class="empty">No matching saved recipients.</p>';
}
function home(){
  return head('Hello, Ananya','Personal banking')+'<section class="card"><div class="eyebrow">Available balance</div><div class="balance">'+(hidden?'••••••':money(Bank.balance(rows)))+'</div><div class="line"><span>Savings &nbsp; •••• 4821</span>'+button(hidden?'Show balance':'Hide balance','hide','')+'</div></section>'+button('Send money','pay')+'<div class="section-head"><h2>Quick pay</h2><span class="tag">UPI</span></div><div class="shortcuts">'+people.map(p=>'<button class="shortcut" data-person="'+p.id+'">'+avatar(p)+'<span>'+p.name.split(' ')[0]+'</span></button>').join('')+'</div><div class="section-head"><h2>Recent activity</h2><button class="link" data-go="history">View all</button></div><div class="group">'+list(rows.slice(0,3))+'</div><p class="kicker">Demo savings account · Simulated money</p>';
}
function receipt(r){
  if(r.kind==='credit')return back('history')+head('Demo funds added','Aster Bank')+'<div class="box">'+fields([['Amount','+ '+money(r.paise)],['Account','Savings •• 4821'],['Date',shortDate(r.date)],['Reference',r.ref]])+'</div><button class="link" data-go="home">Return home</button>';
  const held=r.status==='Held',warn=r.status==='Needs confirmation',paid=r.status==='Paid';
  const title=held||warn||r.status==='Expired'?money(r.paise)+' has not been sent':(paid?money(r.paise)+' sent':'Payment cancelled');
  let content=back('history')+'<div role="status" aria-live="polite"><span class="status '+(held?'held':paid?'paid':'')+'">'+esc(r.status)+'</span><h1 class="status-title">'+title+'</h1></div>';
  if(held||warn)content+='<div class="notice"><b>'+ (held?'Aster Bank paused this payment.':'Please check this payment.')+'</b><p>'+esc(r.signals.filter(s=>s.points).map(s=>s.label==='Cellular call'?'A call is active':s.value).join(' · '))+'.</p><p>Is anyone asking you to move money for safekeeping? Stop and contact your bank using its official app or the number on your card.</p></div>';
  if(r.status==='Expired')content+='<div class="notice" role="status"><b>Cooling-off period ended. No payment was sent.</b><p>If you still want to pay, start a new transfer and review the recipient and amount.</p></div>';
  content+='<div class="box">'+fields([['Recipient',r.name],['UPI ID',r.id],['Amount',money(r.paise)],['Account','Savings •• 4821'],['Date',shortDate(r.date)],['Reference',r.ref],...(r.note?[['Note',r.note]]:[])])+'</div>';
  if(held||warn)content+=button('Cancel payment','cancel');
  if(held&&r.reviewAfter)content+='<div class="box">'+fields([['Cooling-off ends',shortDate(r.reviewAfter)]])+'</div>';
  if(held||warn)content+=r.challenge?'<div class="box" role="status"><b>Review requested</b><p>'+esc(r.challengeReason||'')+'</p><p class="hint">Your request is saved in this demo. It has not reached a bank.</p></div>':'<button class="secondary" data-go="challenge/'+esc(r.ref)+'">Challenge this decision</button>';
  if(r.report||r.challenge)content+=button('Export incident summary','export','secondary');
  if(warn)content+=button('I verified the recipient · Send','approve','secondary');
  if(!r.report)content+=button(paid?'Report a problem':'Get help from your bank','help','secondary');
  else {
    const next=r.report==='I shared a PIN or account details'?'End the call. Open your bank’s official app or use the number on your card to secure the account and report the disclosure.':r.report==='I do not recognise this payment'?'Open your bank’s official dispute channel and give them this payment reference.':r.report==='I sent this payment and need urgent help'?'Contact your bank now using its official app or the number on your card; share the payment reference.':'End the call and verify the request with the person using a number you already trust. Never send money to a so-called safe account.';
    content+='<div class="box" role="status"><b>Incident recorded</b><p>'+esc(r.report)+'</p><p class="hint">'+next+'</p><p class="hint">This demo records the selection on this device; it does not contact a bank.</p></div>';
  }
  return content+'<button class="link" data-go="home">Return home</button>';
}
function caseView(r){
  const host=r.hostEvidence||{},entry=host.entry||{},submit=host.submission||{};
  const capture=(submit.observations||[]).find(s=>s.id==='D01');
  const transitions=(submit.transitions||[]).map(t=>'<li>'+esc(t.state)+' - '+shortDate(t.at)+' <small>'+esc(t.source||'')+'</small></li>').join('')||'<li>No call-state transition observed between payment entry and submission.</li>';
  const hostBox='<div class="box"><h2>Android host observations</h2><p>Payment entry: <b>'+esc(entry.entryState||'Unavailable')+'</b>'+(entry.entryAt?' - '+shortDate(entry.entryAt):'')+'</p><p>Pre-submit: <b>'+esc(submit.submitState||'Unavailable')+'</b>'+(submit.submitAt?' - '+shortDate(submit.submitAt):'')+'</p><p>Host window capture diagnostic: <b>'+esc(capture?.value||'Unavailable')+'</b></p><p class="hint">Capture diagnostic does not indicate remote access. Metadata only; no call audio or phone numbers.</p><h3>Observed call transitions</h3><ol class="timeline">'+transitions+'</ol></div>';
  return back('console')+head('Decision details','WINCH - Fraud operations')+'<div class="box">'+fields([['Reference',r.ref],['Recipient',r.name],['Transfer',money(r.paise)],['Rule score',(r.rulesScore??r.score)+' / 100'],['Rules alone',r.rulesPolicy??r.policy],['Policy version',r.policyVersion||'Legacy demo'],['Bank policy',r.policy],['Current status',r.status],['Analyst outcome',r.outcome||'Unreviewed']])+'</div><div class="box"><h2>Signal evidence</h2>'+r.signals.map(s=>'<div class="signal"><div class="line"><b>'+esc(s.label)+'</b><span>+'+s.points+'</span></div>'+esc(s.value)+'<br><small>'+esc([s.id,s.quality,s.source].filter(Boolean).join(' - '))+'</small></div>').join('')+'</div>'+hostBox+'<div class="box"><h2>Audit trail</h2><ol class="timeline">'+r.events.map(e=>'<li>'+esc(e.text)+' <small>'+shortDate(e.date)+'</small></li>').join('')+'</ol></div>'+button('Mark suspected scam','labelScam','secondary')+button('Mark legitimate','labelGenuine','secondary')+button('Export incident summary','export','secondary');
}
function callerPanel(){
  const c=native?JSON.parse(native.lastCaller()):null;
  const stamp=ms=>new Date(ms).toLocaleString(Language.current+'-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  let details='<div class="box">'+fields([['Cellular call',call().state]])+(native?button('Read phone state','permission','secondary'):'<p class="hint">Android handset required</p>')+'</div>';
  if(c){
    details+='<div class="box"><h2>Incoming caller check</h2>';
    if(c.ring||c.received)details+='<div class="status paid">Incoming cellular call detected</div>'+fields([['Last incoming event',stamp(Math.max(c.ring||0,c.received||0))]]);
    else details+='<p class="hint">Waiting for an incoming cellular call.</p>';
    if(!c.enabled)details+='<p class="hint">Android may ask you to choose this app as your caller ID service.</p>'+button('Enable caller ID screening','screen','secondary');
    if(c.enabled&&!c.saved)details+='<p class="hint">For calls from saved contacts, Android requires contacts permission to deliver caller ID. Aster does not read your address book.</p>'+button('Include saved callers','savedCallers','secondary');
    if(c.received)details+='<h3>Last caller ID delivered by Android</h3>'+fields([['Received',stamp(c.received)],['Network verification',c.carrier],['Caller report',c.reported?'Previously reported on this phone':'No local report']])+ '<p class="hint">Carrier verification checks caller ID. It does not establish caller intent.</p>';
    else if(c.ring)details+='<p class="hint">Android detected the ring but has not supplied caller ID.</p>';
    if(c.canReport)details+='<button class="secondary" data-act="callerReport" data-received="'+c.received+'" data-reported="'+c.reported+'">'+(c.reported?'Remove local report':'Report last caller')+'</button>';
    details+=button('Refresh call details','refresh','secondary')+'</div>';
  }
  return details;
}
function presenter(){
  return back('home')+head('Device settings','WINCH')+'<section id="callerPanel" aria-live="polite">'+callerPanel()+'</section><div class="box"><h2>Bank test payments</h2>'+button('₹48,000 · New recipient','scam','secondary')+button('₹500 · Saved recipient','normal','secondary')+button('₹8,000 · Saved recipient','unusual','secondary')+'</div>'+button('Open analyst console','console','secondary')+(native?'<div class="box"><h2>Laptop console</h2><label for="pin">USB pairing code</label><input id="pin" inputmode="numeric" maxlength="8">'+button('Pair and sync','pair','secondary')+'<p class="hint" id="sync">'+esc(native.syncStatus())+'</p></div>':'')+button('Reset demo account','reset','secondary');
}
function render(){
  const name=page(),[screen,id]=name.split('/'),r=rows.find(t=>t.ref===id);
  if(consoleMode&&!['console','case'].includes(screen)){location.replace('#console');return;}
  document.querySelector('.profile').hidden=consoleMode;
  document.querySelector('.brand').href=consoleMode?'#console':'#home';
  $('error').textContent='';
  document.querySelector('.shell').classList.toggle('console',['console','case'].includes(screen));
  document.querySelector('nav').hidden=consoleMode||['console','case'].includes(screen);
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.go===screen||(b.dataset.act==='pay'&&['recipient','amount','review'].includes(screen))));
  if(['amount','review','recipient'].includes(screen)&&!draft){location.replace('#home');return;}
  let html;
  switch(screen){
    case 'home':html=home();break;
    case 'history':html=head('Account activity','Savings •• 4821')+'<div class="group">'+list(rows)+'</div>';break;
    case 'recipient':html=back('home')+head('Pay someone','UPI transfer')+'<label for="search">Find a saved recipient</label><input id="search" type="search" placeholder="Search name or UPI ID" value="'+esc(filter)+'"><div class="group" id="matches"></div><form id="newPayee" class="box"><h2>Pay a new UPI ID</h2><label for="newId">Recipient UPI ID</label><input id="newId" maxlength="80" placeholder="name@bank" required autocapitalize="none"><button class="primary">Use this recipient</button></form>';break;
    case 'amount':html=back('recipient')+head('Enter amount','UPI transfer')+'<div class="group"><div class="row">'+avatar(draft)+'<div class="detail"><b>'+esc(draft.name)+'</b><small>'+esc(draft.id)+'</small></div></div></div><form id="details"><label for="amt">Amount in rupees</label><input class="amount-input" id="amt" inputmode="decimal" placeholder="0.00" required value="'+esc(draft.amount)+'"><p class="hint">Available '+money(Bank.balance(rows))+'</p><label for="note">Note (optional)</label><input id="note" maxlength="100" value="'+esc(draft.note)+'" placeholder="Add a payment note"><button class="primary">Review payment</button></form>';break;
    case 'review':html=back('amount')+head('Review payment','Demo authorisation')+'<div class="box">'+fields([['Recipient',draft.name],['UPI ID',draft.id],['You pay',money(draft.paise)],['From','Savings •• 4821'],...(draft.note?[['Note',draft.note]]:[])])+'</div>'+button('Pay '+money(draft.paise),'send')+'<p class="kicker">Simulated payment · No PIN required</p>';break;
    case 'receipt':html=r?receipt(r):back('home')+'<p>Payment unavailable.</p>';break;
    case 'help':html=r?back('receipt/'+r.ref)+head('Recovery assistant','Aster Bank support')+'<p class="hint">Choose the closest description. For real support, use your bank’s official app or the number on your card.</p><form id="triage" class="box"><label for="answer">What happened?</label><select id="answer"><option value="Someone asked me to transfer money">Someone asked me to transfer money</option><option value="I shared a PIN or account details">I shared a PIN or account details</option><option value="I do not recognise this payment">I do not recognise this payment</option><option value="I sent this payment and need urgent help">I sent this payment and need urgent help</option></select><button class="primary">Record incident</button><p class="hint">Demo only. This does not freeze an account, file a dispute or send a report.</p></form>':back('home');break;
    case 'challenge':html=r?back('receipt/'+r.ref)+head('Review this payment decision','Customer review')+'<p class="hint">Tell the bank what you want reviewed. This demo saves your choice locally; it does not send a request.</p><form id="challengeForm" class="box"><label for="challengeReason">What should the bank review?</label><select id="challengeReason"><option value="Recipient is someone I know">The recipient is someone I know</option><option value="I expected this payment">I expected this payment</option><option value="I need help deciding">I need help deciding</option><option value="Something else">Something else</option></select><button class="primary">Send review request</button></form>':back('home');break;
    case 'present':html=presenter();break;
    case 'console':html=(consoleMode?'':back('present'))+head('Payment decisions','WINCH · Fraud operations')+'<p class="hint">'+(remoteMode?(relayOnline?'USB relay connected · Refreshes automatically':'Connecting to laptop relay…'):'This device’s demo ledger')+'</p><div class="group">'+list(rows,true)+'</div>';break;
    case 'case':
      html=r?caseView(r):back('console')+'<p>Select a payment to review.</p>';
      if(r&&remoteMode){
        const summary=summaries.get(r.ref+'-'+r.revision+'-'+Language.current);
        html+='<section class="box"><h2>Decision summary</h2>'+(summary?'<p class="hint">'+esc(summary.source)+'</p><p>'+esc(summary.text)+'</p>':button('Generate summary','summarize','secondary'))+'</section>';
      }
      break;
    default:html=home();
  }
  main.innerHTML=html;if(screen==='recipient')recipients();
  if(screen==='home'){
    const credit=document.createElement('button');credit.className='secondary';credit.dataset.act='credit';credit.textContent='Add ₹50,000 demo funds';
    main.querySelector('[data-act=pay]').after(credit);
  }
  if(screen==='home'&&native){
    const safety=document.createElement('div');safety.className='section-head';
    safety.innerHTML='<h2>Caller safety</h2><button class="link" data-go="present">View call details</button>';
    main.querySelector('.kicker').before(safety);
  }
  if(screen==='case'&&r)main.insertAdjacentHTML('beforeend','<div class="box"><h2>Model assessment</h2><p>'+esc(r.model?r.model.model+' · '+r.model.band+' (+'+r.modelPoints+' points)':'Rule-based assessment')+'</p></div>');
  if(native && screen==='present')main.insertAdjacentHTML('afterbegin',button('Call speech protection','callProtection','secondary'));
  document.documentElement.lang=Language.current;
  $('language').value=Language.current;
  Language.apply(main);
  const nav=document.querySelector('nav');nav.innerHTML=baseNav;Language.apply(nav);
  nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.go===screen||(b.dataset.act==='pay'&&['recipient','amount','review'].includes(screen))));
  document.querySelector('.profile').setAttribute('aria-label',Language.text('Open demo settings'));
}
function syncNative(){if(native)native.sync(JSON.stringify(rows));}
async function refresh(){
  if(remoteMode){const res=await fetch('/api/records',{cache:'no-store'});if(!res.ok)throw Error('Laptop relay unavailable.');rows=await res.json();relayOnline=true;}
  else {
    rows=await Ledger.read();
    await expireDue();
  }
  render();
}
async function expireDue(){
  const due=r=>r.status==='Held'&&Number.isFinite(r.reviewAfter)&&r.reviewAfter<=Date.now();
  if(remoteMode||!rows.some(due))return;
  await write(all=>{for(const r of all.filter(due))Bank.update(all,r.ref,'expire');});
}
async function write(fn){
  const result=await Ledger.write(fn);rows=await Ledger.read();syncNative();return result;
}
async function act(action){
  if(action==='callProtection')return native?.openCallProtection?.();
  const [screen,id]=page().split('/');
  if(action==='credit'&&screen==='home'){
    const key=ref();
    const result=await write(all=>Bank.credit(all,key));go('receipt/'+result.ref);return;
  }
  if(action==='summarize'&&remoteMode&&screen==='case'){
    const r=rows.find(item=>item.ref===id);
    const res=await fetch('/api/summary',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ref:id,language:Language.current})});
    if(!res.ok)throw Error('Summary unavailable. Review the signal evidence below.');
    summaries.set(id+'-'+r.revision+'-'+Language.current,await res.json());render();return;
  }
  if(action==='send'&&screen==='review'&&draft){
    const payment={ref:draft.ref,name:draft.name,id:draft.id,paise:draft.paise,note:draft.note};
    const reading=call(payment.ref);
    const payButton=main.querySelector('[data-act=send]');
    payButton.disabled=true;payButton.textContent=Language.text('Checking payment…');
    const model=await evaluatePayment(payment,reading);
    if(page()!=='review'||draft?.ref!==payment.ref)return;
    const latest=call(payment.ref);
    const item=await write(all=>Bank.create(all,payment,latest,latest.state===reading.state && latest.capture===reading.capture?model:null,draft.entry));
    draft=null;go('receipt/'+item.ref);return;
  }
  if(['cancel','approve'].includes(action)&&screen==='receipt'){await write(all=>Bank.update(all,id,action));render();return;}
  if(action==='help')return go('help/'+id);
  if(action==='pay')return newDraft();
  if(action==='hide'){hidden=!hidden;localStorage.setItem('hide-balance',hidden?'yes':'no');return render();}
  if(action==='present'||action==='console')return go(action);
  if(action==='reset' && confirm(Language.text('Clear demo payments on this device and restore ₹48,500?'))){
    await write(all=>all.splice(0));draft=null;return go('home');
  }
  if(['scam','normal','unusual'].includes(action)){
    const p=action==='scam'?{id:'reserve.verify@demo',name:'Reserve Services'}:people[0];
    newDraft(p);draft.amount={scam:'48000',normal:'500',unusual:'8000'}[action];return render();
  }
  if(action==='permission')return native?.requestCallPermission();
  if(action==='screen')return native?.requestScreening();
  if(action==='savedCallers')return native?.requestSavedCallerAccess();
  if(action==='refresh')return render();
  if(action==='callerReport'){const b=main.querySelector('[data-act=callerReport]');native.setReport(b.dataset.received,b.dataset.reported!=='true');return render();}
  if(action==='pair'){const code=$('pin').value;if(!/^\d{8}$/.test(code))throw Error('Enter the eight-digit code shown on the laptop.');native.pair(code);syncNative();$('sync').textContent='Connecting through USB…';return;}
  if(action==='export'){
    const item=rows.find(r=>r.ref===id);
    const content=JSON.stringify({ref:item.ref,date:item.date,paise:item.paise,status:item.status,
      policy:item.policy,policyVersion:item.policyVersion,score:item.score,signals:item.signals,hostEvidence:item.hostEvidence||null,
      report:item.report,challenge:item.challenge,challengeReason:item.challengeReason,review:item.outcome,events:item.events},null,2);
    if(native){native.shareEvidence(content);return;}
    const url=URL.createObjectURL(new Blob([content],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
  }
  if(action.startsWith('label')&&screen==='case'){
    const outcome=action==='labelScam'?'Suspected scam':'Legitimate';
    if(remoteMode){const res=await fetch('/api/label',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ref:id,outcome})});if(!res.ok)throw Error('Review could not be saved.');}
    else await write(all=>{const r=all.find(x=>x.ref===id);if(r&&r.outcome!==outcome){r.outcome=outcome;r.revision++;r.events.push({date:new Date().toISOString(),text:'Analyst review: '+outcome});}});
    await refresh();
  }
}
async function guard(fn){if(busy)return;busy=true;try{await fn();}catch(e){render();$('error').textContent=Language.text(e.message||'Unable to save this operation.');}finally{busy=false;}}
document.addEventListener('click',event=>{
  const b=event.target.closest('button');if(!b)return;
  if(b.dataset.go)go(b.dataset.go);
  else if(b.dataset.person)newDraft(people.find(p=>p.id===b.dataset.person),page()==='recipient'?draft:null);
  else if(b.dataset.act)guard(()=>act(b.dataset.act));
});
document.addEventListener('input',event=>{
  if(event.target.id==='search'){filter=event.target.value;recipients();}
  if(event.target.id==='amt')draft.amount=event.target.value;
  if(event.target.id==='note')draft.note=event.target.value;
});
document.addEventListener('change',event=>{if(event.target.id==='language'){Language.set(event.target.value);render();}});
document.addEventListener('submit',event=>{
  event.preventDefault();guard(async()=>{
    if(event.target.id==='newPayee'){
      const id=$('newId').value.trim().toLowerCase();
      if(!/^[a-z0-9][a-z0-9._-]*@[a-z][a-z0-9]*$/.test(id))throw Error('Enter a UPI ID such as name@bank.');
      newDraft(people.find(p=>p.id===id)||{id,name:id.split('@')[0]},draft);
    }else if(event.target.id==='details'){
      draft.paise=Bank.parseAmount($('amt').value);draft.amount=$('amt').value;draft.note=$('note').value.trim();
      if(!draft.paise||draft.paise>Bank.balance(rows))throw Error('Enter a positive amount within your balance, with up to two decimal places.');
      go('review');
    }else if(event.target.id==='triage'){
      const id=page().split('/')[1],answer=$('answer').value;
      await write(all=>Bank.update(all,id,'report',answer));go('receipt/'+id);
    }else if(event.target.id==='challengeForm'){
      const id=page().split('/')[1],answer=$('challengeReason').value;
      await write(all=>Bank.update(all,id,'challenge',answer));go('receipt/'+id);
    }
  });
});
window.onhashchange=()=>{render();main.focus();window.scrollTo(0,0);};
window.deviceUpdate=()=>{if(page()==='present'&&!document.activeElement?.matches('input,select'))render();};
let observedState='';
if(native)setInterval(()=>{
  if(document.hidden||page()!=='present'||busy)return;
  const state=native.callState()+'|'+native.lastCaller();
  if(state!==observedState&&$('callerPanel')){const panel=$('callerPanel');panel.innerHTML=callerPanel();Language.apply(panel);}
  observedState=state;
},2000);
window.onNativeBack=()=>{
  const screen=page().split('/')[0];
  const parent={present:'home',history:'home',console:'present',case:'console',receipt:'history',help:'receipt/'+page().split('/')[1],challenge:'receipt/'+page().split('/')[1],review:'amount',amount:'recipient',recipient:'home'}[screen];
  if(parent){go(parent);return true;}return false;
};
async function start(){
  const pending=native?.pendingDemoCredit?.();
  if(pending&&/^W-[A-F0-9]{16}$/.test(pending)){
    const balance=await Ledger.write(all=>{Bank.credit(all,pending);return Bank.balance(all);});
    native.confirmDemoCredit(pending,String(balance));
  }
  if(!remoteMode){
    const legacy=sessionStorage.getItem('winch.demo.payments.v1');
    if(legacy){let old;try{old=JSON.parse(legacy);}catch{old=[];}
      await Ledger.write(all=>{for(const t of (Array.isArray(old)?old:[]).slice().reverse()){
        if(typeof t.ref!=='string'||all.some(r=>r.ref===t.ref)||!Number.isSafeInteger(t.paise)||t.paise<=0||!t.id||!t.date)continue;
        all.unshift({...t,status:'Paid',signals:[],score:0,policy:'Legacy demo',revision:1,events:[{date:t.date,text:'Imported simulated payment'}]});
      }});sessionStorage.removeItem('winch.demo.payments.v1');
    }
  }
  await refresh();syncNative();
}
guard(start);
if(!remoteMode)setInterval(()=>{if(!busy && rows.some(r=>r.status==='Held'&&r.reviewAfter<=Date.now()))
  guard(async()=>{await expireDue();render();});},1000);
if(remoteMode)setInterval(()=>{if(!busy&&['console','case'].includes(page().split('/')[0]))refresh().catch(()=>{$('error').textContent='Laptop relay disconnected. Reconnecting…';});},3000);

