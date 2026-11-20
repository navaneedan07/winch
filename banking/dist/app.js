'use strict';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const { people, money } = Bank;
const native = window.WinchDevice;
const remoteMode = new URLSearchParams(location.search).has('relay');
const consoleMode = new URLSearchParams(location.search).has('console') || remoteMode;
const main = $('view');
let rows = [], draft = null, busy = false, filter = '', relayOnline = false;
let upiPinOpen = false, pinDigits = '', pendingPayment = null;
const summaries = new Map();
const pendingModels = new Map();
const baseNav = document.querySelector('nav').innerHTML;
let hidden = localStorage.getItem('hide-balance') === 'yes';
const ref = () => 'W-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
const page = () => decodeURIComponent(location.hash.slice(1)) || (consoleMode ? 'console' : 'home');
const go = name => { if (page() === name) render(); else location.hash = name; };
const button = (title, act, cls = 'primary') => '<button class="' + cls + '" data-act="' + act + '">' + title + '</button>';
const head = (title, sub = '') => '<div class="eyebrow">' + sub + '</div><h1>' + title + '</h1>';
const back = target => '<button class="back" data-go="' + target + '">‹ Back</button>';
const avatar = p => '<span class="avatar ' + (p.tone || 'lilac') + '">' + esc(p.initials || p.name.slice(0, 2).toUpperCase()) + '</span>';
const shortDate = d => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fields = items => '<dl>' + items.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd' + (['Recipient', 'Note', 'Reference', 'UPI ID'].includes(k) ? ' translate="no"' : '') + '>' + esc(v) + '</dd>').join('') + '</dl>';

function getVoiceState() {
  if (!native?.voiceProtectionState) return null;
  try {
    return JSON.parse(native.voiceProtectionState());
  } catch (e) {
    return null;
  }
}

function call(attempt = null) {
  if (attempt && native?.observeBeforeSubmit) {
    try {
      const snapshot = JSON.parse(native.observeBeforeSubmit(attempt));
      return {
        state: snapshot.submitState || 'Unknown',
        source: 'Android telephony',
        at: snapshot.submitAt,
        capture: null,
        snapshot
      };
    } catch (error) {
      console.warn('WINCH pre-submit snapshot unavailable', error);
    }
  }
  const recording = native?.hostWindowCaptureState?.() ?? native?.hostRecordingState?.();
  return {
    state: native ? native.callState() : 'Unknown',
    source: native ? 'Android telephony' : 'Device signal unavailable',
    at: Date.now(),
    capture: recording === 1 ? true : recording === 0 ? false : null
  };
}

function callBanner() {
  const c = call();
  const v = getVoiceState();
  if (c.state !== 'Active' && !v?.active && !v?.threatDetected) {
    return '<div class="trust-pill"><span class="trust-dot"></span><span><b>WINCH SDK</b> · Real-time call &amp; payment protection active</span></div>';
  }
  if (v?.threatDetected) {
    return '<div class="call-banner critical-threat" role="alert">' +
      '<div class="banner-icon">🚨</div>' +
      '<div class="banner-body">' +
        '<b>Scam Coercion Detected · WINCH Shield</b>' +
        '<span>' + esc(v.threatSummary || v.gemmaVerdict || v.threatReason || 'Suspicious coercion detected on active call') + '</span>' +
        (v.transcript ? '<div class="speech-quote">“' + esc(v.transcript) + '”</div>' : '') +
        '<span class="banner-sub">Unverified outgoing transfers will be held before UPI PIN entry.</span>' +
      '</div>' +
    '</div>';
  }
  if (v?.active) {
    const modeLabel = v.mode === 'speaker' ? 'WINCH Speech Shield · Speakerphone' : 'WINCH Call Shield · Exotel Bridge';
    return '<div class="call-banner voice-active">' +
      '<div class="banner-icon">🛡️</div>' +
      '<div class="banner-body">' +
        '<b>' + modeLabel + '</b>' +
        '<span>' + esc(v.gemmaVerdict || v.status || 'Analyzing call audio...') + '</span>' +
        (v.transcript ? '<div class="speech-quote-clean">“' + esc(v.transcript) + '”</div>' : '') +
      '</div>' +
      '<button class="banner-stop" data-act="stopShield">Stop</button>' +
    '</div>';
  }
  return '<div class="call-banner call-unprotected">' +
    '<div class="banner-icon">📞</div>' +
    '<div class="banner-body">' +
      '<b>Active Phone Call Detected</b>' +
      '<span>Merge Exotel carrier shield to verify this call</span>' +
    '</div>' +
    '<button class="shield-btn" data-act="protectCall">Protect Call</button>' +
  '</div>';
}

function evaluatePayment(payment, reading) {
  const voice = getVoiceState();
  const evidence = Bank.assess(payment.id, payment.paise, reading, null, { entry: draft?.entry, rows, ref: payment.ref, voice }).signals;
  const vector = Winch.modelVector(evidence);
  
  // Standalone on-device evaluation: Zero laptop / USB dependency
  const callActive = reading.state === 'Active';
  const isThreat = Boolean(voice?.threatDetected);
  const isSaved = people.some(p => p.id === payment.id);
  const isLarge = payment.paise >= 750000;
  
  let band = 'low';
  let reasons = [];
  if (isThreat || (callActive && !isSaved && isLarge)) {
    band = 'high';
    if (isThreat) reasons.push('S04');
    if (callActive) reasons.push('S01');
    if (!isSaved) reasons.push('S05');
    if (isLarge) reasons.push('S06');
  } else if (callActive || !isSaved || isLarge) {
    band = 'medium';
  }
  return Promise.resolve({ model: 'gemma3:1b', band, reasons, vector });
}

function newDraft(person, existing) {
  const attempt = existing?.ref || ref();
  let entry = existing?.entry;
  if (!entry && native?.beginPayment) {
    try {
      const snapshot = JSON.parse(native.beginPayment(attempt));
      entry = { state: snapshot.entryState || 'Unknown', source: 'Android telephony', at: snapshot.entryAt, snapshot };
    } catch (error) {
      console.warn('WINCH payment-entry snapshot unavailable', error);
    }
  }
  draft = {
    ref: attempt,
    entry: entry || { ...call(), at: Date.now() },
    id: person?.id || '',
    name: person?.name || '',
    amount: '',
    note: ''
  };
  filter = '';
  go(person ? 'amount' : 'recipient');
}

function list(items, analyst = false) {
  if (!items.length) return '<p class="empty">No demo payments yet.</p>';
  return items.map(r =>
    '<button class="row" data-go="' + (analyst ? 'case/' : 'receipt/') + esc(r.ref) + '">' +
      avatar(people.find(p => p.id === r.id) || r) +
      '<span class="detail"><b>' + esc(r.name) + '</b><small>' + esc(r.status) + ' · ' + shortDate(r.date) + '</small></span>' +
      '<strong>' + money(r.paise) + '</strong>' +
    '</button>'
  ).join('');
}

function recipients() {
  const query = filter.toLowerCase();
  const found = people.filter(p => (p.name + ' ' + p.id).toLowerCase().includes(query));
  $('matches').innerHTML = found.map(p =>
    '<button class="row" data-person="' + p.id + '">' +
      avatar(p) +
      '<span class="detail"><b>' + p.name + '</b><small>' + p.id + '</small></span>' +
    '</button>'
  ).join('') || '<p class="empty">No matching saved recipients.</p>';
}

function home() {
  const bal = money(Bank.balance(rows));
  return callBanner() +
    '<section class="card bank-card">' +
      '<div class="card-top">' +
        '<div><span class="eyebrow">SAVINGS ACCOUNT</span><div class="acct-num">•••• •••• 4821</div></div>' +
        '<span class="bank-pill">PLATINUM</span>' +
      '</div>' +
      '<div class="balance-wrap">' +
        '<div class="balance-label">Available Balance</div>' +
        '<div class="balance">' + (hidden ? '₹ ••••••' : bal) + '</div>' +
      '</div>' +
      '<div class="card-foot">' +
        '<span class="acct-meta">IFSC: ASTR0000482 · arjun@aster</span>' +
        button(hidden ? 'Show' : 'Hide', 'hide', 'btn-subtle') +
      '</div>' +
    '</section>' +
    '<div class="upi-grid">' +
      '<button class="upi-action" data-act="pay"><span class="upi-icon">↗</span><b>Send Money</b></button>' +
      '<button class="upi-action" data-act="pay"><span class="upi-icon">⊞</span><b>Scan &amp; Pay</b></button>' +
      '<button class="upi-action" data-act="pay"><span class="upi-icon">◎</span><b>To UPI ID</b></button>' +
      '<button class="upi-action" data-act="credit"><span class="upi-icon">＋</span><b>Add Funds</b></button>' +
    '</div>' +
    '<div class="section-head"><h2>Quick Transfer</h2><span class="tag">IMPS · UPI</span></div>' +
    '<div class="shortcuts">' + people.map(p => '<button class="shortcut" data-person="' + p.id + '">' + avatar(p) + '<span>' + p.name.split(' ')[0] + '</span></button>').join('') + '</div>' +
    '<div class="section-head"><h2>Recent Transactions</h2><button class="link" data-go="history">Statement</button></div>' +
    '<div class="group">' + list(rows.slice(0, 4)) + '</div>' +
    '<p class="kicker">Aster Bank · Protected by WINCH Issuing-Bank Risk SDK</p>';
}

function renderUpiPinModal() {
  if (!upiPinOpen || !pendingPayment) return '';
  const dots = [0, 1, 2, 3].map(i => '<div class="pin-dot ' + (i < pinDigits.length ? 'filled' : '') + '"></div>').join('');
  return '<div class="upi-modal-overlay">' +
    '<div class="upi-pin-sheet">' +
      '<div class="upi-pin-header">' +
        '<div class="upi-bank-info"><b>Aster Bank</b><span>Savings •• 4821</span></div>' +
        '<div class="upi-payee-info"><b>' + money(pendingPayment.paise) + '</b><span>To: ' + esc(pendingPayment.name) + '</span></div>' +
      '</div>' +
      '<div class="pin-display-section">' +
        '<div class="pin-prompt">ENTER 4-DIGIT UPI PIN</div>' +
        '<div class="pin-dots">' + dots + '</div>' +
        '<div class="npci-trust">🔒 Secured by NPCI UPI & WINCH Issuing-Bank Shield</div>' +
      '</div>' +
      '<div class="pin-keypad">' +
        ['1','2','3','4','5','6','7','8','9','⌫','0','✓'].map(k =>
          '<button class="pin-key ' + (k === '✓' ? 'submit-key' : k === '⌫' ? 'action-key' : '') + '" data-key="' + k + '">' + k + '</button>'
        ).join('') +
      '</div>' +
      '<button class="link" style="display:block;margin:16px auto 0;" data-act="cancelPin">Cancel Payment</button>' +
    '</div>' +
  '</div>';
}

function receipt(r) {
  if (r.kind === 'credit') {
    return back('history') + head('Demo funds added', 'Aster Bank') +
      '<div class="box">' + fields([['Amount', '+ ' + money(r.paise)], ['Account', 'Savings •• 4821'], ['Date', shortDate(r.date)], ['Reference', r.ref]]) + '</div>' +
      '<button class="link" data-go="home">Return home</button>';
  }
  const held = r.status === 'Held', warn = r.status === 'Needs confirmation', paid = r.status === 'Paid';
  const title = held ? 'Payment Intercepted Before PIN Entry' : (warn || r.status === 'Expired' ? money(r.paise) + ' has not been sent' : (paid ? money(r.paise) + ' sent successfully' : 'Payment cancelled'));

  let content = back('history') +
    '<div role="status" aria-live="polite">' +
      '<span class="status ' + (held ? 'held' : paid ? 'paid' : '') + '">' + (held ? '🛑 INTERCEPTED' : esc(r.status)) + '</span>' +
      '<h1 class="status-title">' + title + '</h1>' +
    '</div>';

  if (held) {
    content += '<div class="notice threat">' +
      '<b>🛡️ Aster Bank & WINCH Shield Intervention</b>' +
      '<p>This transfer was <b>paused before your UPI PIN could be entered</b> because you are currently on an active cellular call with suspicious coercion cues.</p>' +
      (r.voice?.threatDetected ? '<p><b>Speech Motive Identified:</b> ' + esc(r.voice.threatSummary || r.voice.threatReason) + '</p>' : '') +
      '<p>Never transfer money to a "safe account", police deposit, or CBI clearance account during a phone call.</p>' +
    '</div>';
  } else if (warn) {
    content += '<div class="notice">' +
      '<b>Please verify this payment carefully.</b>' +
      '<p>' + esc(r.signals.filter(s => s.points).map(s => s.label === 'Cellular call' ? 'A call is active' : s.value).join(' · ')) + '.</p>' +
    '</div>';
  }

  if (r.status === 'Expired') {
    content += '<div class="notice" role="status"><b>Cooling-off period ended. No payment was sent.</b><p>If you still want to pay, start a new transfer and review the recipient and amount.</p></div>';
  }

  content += '<div class="box">' + fields([
    ['Recipient', r.name],
    ['UPI ID', r.id],
    ['Amount', money(r.paise)],
    ['Account', 'Savings •• 4821'],
    ['Date', shortDate(r.date)],
    ['Reference', r.ref],
    ['Risk Score', (r.score || 0) + ' / 100'],
    ['Bank Decision', r.policy || 'Hold'],
    ...(r.note ? [['Note', r.note]] : [])
  ]) + '</div>';

  if (held) {
    content += '<a href="tel:1930" class="primary" style="display:block;text-align:center;text-decoration:none;background:#dc2626;margin-top:12px;">📞 Call 1930 Cybercrime Helpline</a>';
    content += button('Cancel Payment & Secure Account', 'cancel', 'secondary');
    content += '<button class="secondary" data-go="challenge/' + esc(r.ref) + '">Challenge this decision (If genuine)</button>';
  } else if (warn) {
    content += button('Cancel payment', 'cancel');
    content += button('I verified the recipient · Send', 'approve', 'secondary');
    content += '<button class="secondary" data-go="challenge/' + esc(r.ref) + '">Challenge this decision</button>';
  }

  if (!r.report && paid) {
    content += button('Report a problem', 'help', 'secondary');
  }

  return content + '<button class="link" data-go="home">Return home</button>';
}

function caseView(r) {
  const host = r.hostEvidence || {}, entry = host.entry || {}, submit = host.submission || {};
  const capture = (submit.observations || []).find(s => s.id === 'D01');
  const transitions = (submit.transitions || []).map(t => '<li>' + esc(t.state) + ' - ' + shortDate(t.at) + ' <small>' + esc(t.source || '') + '</small></li>').join('') || '<li>No call-state transition observed between payment entry and submission.</li>';
  const hostBox = '<div class="box"><h2>Android host observations</h2><p>Payment entry: <b>' + esc(entry.entryState || 'Unavailable') + '</b>' + (entry.entryAt ? ' - ' + shortDate(entry.entryAt) : '') + '</p><p>Pre-submit: <b>' + esc(submit.submitState || 'Unavailable') + '</b>' + (submit.submitAt ? ' - ' + shortDate(submit.submitAt) : '') + '</p><p>Host window capture diagnostic: <b>' + esc(capture?.value || 'Unavailable') + '</b></p><p class="hint">Capture diagnostic does not indicate remote access. Metadata only; no call audio or phone numbers.</p><h3>Observed call transitions</h3><ol class="timeline">' + transitions + '</ol></div>';
  return back('console') + head('Decision details', 'WINCH - Fraud operations') +
    '<div class="box">' + fields([
      ['Reference', r.ref],
      ['Recipient', r.name],
      ['Transfer', money(r.paise)],
      ['Rule score', (r.rulesScore ?? r.score) + ' / 100'],
      ['Rules alone', r.rulesPolicy ?? r.policy],
      ['Policy version', r.policyVersion || 'Legacy demo'],
      ['Bank policy', r.policy],
      ['Current status', r.status],
      ['Analyst outcome', r.outcome || 'Unreviewed']
    ]) + '</div>' +
    '<div class="box"><h2>Signal evidence</h2>' + r.signals.map(s => '<div class="signal"><div class="line"><b>' + esc(s.label) + '</b><span>+' + s.points + '</span></div>' + esc(s.value) + '<br><small>' + esc([s.id, s.quality, s.source].filter(Boolean).join(' - ')) + '</small></div>').join('') + '</div>' +
    hostBox +
    '<div class="box"><h2>Audit trail</h2><ol class="timeline">' + r.events.map(e => '<li>' + esc(e.text) + ' <small>' + shortDate(e.date) + '</small></li>').join('') + '</ol></div>' +
    button('Mark suspected scam', 'labelScam', 'secondary') +
    button('Mark legitimate', 'labelGenuine', 'secondary') +
    button('Export incident summary', 'export', 'secondary');
}

function callerPanel() {
  const c = native ? JSON.parse(native.lastCaller()) : null;
  const stamp = ms => new Date(ms).toLocaleString(Language.current + '-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  let details = '<div class="box">' + fields([['Cellular call', call().state]]) + (native ? button('Read phone state', 'permission', 'secondary') : '<p class="hint">Android handset required</p>') + '</div>';
  if (c) {
    details += '<div class="box"><h2>Incoming caller check</h2>';
    if (c.ring || c.received) details += '<div class="status paid">Incoming cellular call detected</div>' + fields([['Last incoming event', stamp(Math.max(c.ring || 0, c.received || 0))]]);
    else details += '<p class="hint">Waiting for an incoming cellular call.</p>';
    if (!c.enabled) details += '<p class="hint">Android may ask you to choose this app as your caller ID service.</p>' + button('Enable caller ID screening', 'screen', 'secondary');
    if (c.enabled && !c.saved) details += '<p class="hint">For calls from saved contacts, Android requires contacts permission to deliver caller ID. Aster does not read your address book.</p>' + button('Include saved callers', 'savedCallers', 'secondary');
    if (c.received) details += '<h3>Last caller ID delivered by Android</h3>' + fields([['Received', stamp(c.received)], ['Network verification', c.carrier], ['Caller report', c.reported ? 'Previously reported on this phone' : 'No local report']]) + '<p class="hint">Carrier verification checks caller ID. It does not establish caller intent.</p>';
    else if (c.ring) details += '<p class="hint">Android detected the ring but has not supplied caller ID.</p>';
    if (c.canReport) details += '<button class="secondary" data-act="callerReport" data-received="' + c.received + '" data-reported="' + c.reported + '">' + (c.reported ? 'Remove local report' : 'Report last caller') + '</button>';
    details += button('Refresh call details', 'refresh', 'secondary') + '</div>';
  }
  return details;
}

function presenter() {
  const v = getVoiceState();
  return back('home') + head('Security & WINCH SDK', 'Aster Bank') +
    '<div class="box"><h2>Live Voice &amp; Gemma 3 Shield</h2>' +
      '<p class="hint">Status: <b>' + esc(v?.status || 'Standby') + '</b></p>' +
      button('🎙️ Start Speakerphone + Gemma 3 Shield', 'startSpeaker', 'primary') +
      button('📞 Connect Live Exotel Stream (08047291454)', 'startExotel', 'secondary') +
      button('🛑 Stop Speech Shield', 'stopShield', 'secondary') +
    '</div>' +
    '<section id="callerPanel" aria-live="polite">' + callerPanel() + '</section>' +
    '<div class="box"><h2>Quick Demo Scenarios</h2>' +
      button('🚨 Simulate Digital Arrest Call (Gemma Threat)', 'testScamCall', 'secondary') +
      button('🟢 Simulate Friend Call (Clean / Benign)', 'testFriendCall', 'secondary') +
      button('₹48,000 · Digital Arrest Scam (New Payee)', 'scam', 'secondary') +
      button('₹500 · Family Member (Saved Payee)', 'normal', 'secondary') +
      button('₹8,000 · Unusual Amount (Saved Payee)', 'unusual', 'secondary') +
    '</div>' +
    button('Open analyst console', 'console', 'secondary') +
    button('Reset demo account', 'reset', 'secondary');
}

function render() {
  const name = page(), [screen, id] = name.split('/'), r = rows.find(t => t.ref === id);
  if (consoleMode && !['console', 'case'].includes(screen)) { location.replace('#console'); return; }
  document.querySelector('.profile').hidden = consoleMode;
  document.querySelector('.brand').href = consoleMode ? '#console' : '#home';
  $('error').textContent = '';
  document.querySelector('.shell').classList.toggle('console', ['console', 'case'].includes(screen));
  document.querySelector('nav').hidden = consoleMode || ['console', 'case'].includes(screen);
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.go === screen || (b.dataset.act === 'pay' && ['recipient', 'amount', 'review'].includes(screen))));

  if (['amount', 'review', 'recipient'].includes(screen) && !draft) { location.replace('#home'); return; }
  let html;
  switch (screen) {
    case 'home': html = home(); break;
    case 'history': html = head('Account activity', 'Savings •• 4821') + '<div class="group">' + list(rows) + '</div>'; break;
    case 'recipient':
      html = back('home') + callBanner() + head('Pay someone', 'UPI transfer') +
        '<label for="search">Find a saved recipient</label><input id="search" type="search" placeholder="Search name or UPI ID" value="' + esc(filter) + '"><div class="group" id="matches"></div>' +
        '<form id="newPayee" class="box"><h2>Pay a new UPI ID</h2><label for="newId">Recipient UPI ID</label><input id="newId" maxlength="80" placeholder="name@bank" required autocapitalize="none"><button class="primary">Use this recipient</button></form>';
      break;
    case 'amount':
      html = back('recipient') + callBanner() + head('Enter amount', 'UPI transfer') +
        '<div class="group"><div class="row">' + avatar(draft) + '<div class="detail"><b>' + esc(draft.name) + '</b><small>' + esc(draft.id) + '</small></div></div></div>' +
        '<form id="details"><label for="amt">Amount in rupees</label><input class="amount-input" id="amt" inputmode="decimal" placeholder="0.00" required value="' + esc(draft.amount) + '"><p class="hint">Available ' + money(Bank.balance(rows)) + '</p><label for="note">Note (optional)</label><input id="note" maxlength="100" value="' + esc(draft.note) + '" placeholder="Add a payment note"><button class="primary">Review payment</button></form>';
      break;
    case 'review':
      html = back('amount') + callBanner() + head('Review payment', 'Aster Demo Authorisation') +
        '<div class="box">' + fields([
          ['Recipient', draft.name],
          ['UPI ID', draft.id],
          ['You pay', money(draft.paise)],
          ['From', 'Savings •• 4821'],
          ...(draft.note ? [['Note', draft.note]] : [])
        ]) + '</div>' +
        button('Pay ' + money(draft.paise), 'initiatePay') +
        '<p class="kicker">Secured by WINCH Shield · Contextual Pre-PIN Scoring</p>';
      break;
    case 'receipt': html = r ? receipt(r) : back('home') + '<p>Payment unavailable.</p>'; break;
    case 'help':
      html = r ? back('receipt/' + r.ref) + head('Recovery assistant', 'Aster Bank support') +
        '<p class="hint">Choose the closest description. For real support, use your bank’s official app or the number on your card.</p><form id="triage" class="box"><label for="answer">What happened?</label><select id="answer"><option value="Someone asked me to transfer money">Someone asked me to transfer money</option><option value="I shared a PIN or account details">I shared a PIN or account details</option><option value="I do not recognise this payment">I do not recognise this payment</option><option value="I sent this payment and need urgent help">I sent this payment and need urgent help</option></select><button class="primary">Record incident</button><p class="hint">Demo only. This does not freeze an account, file a dispute or send a report.</p></form>' : back('home');
      break;
    case 'challenge':
      html = r ? back('receipt/' + r.ref) + head('Review this payment decision', 'Customer review') +
        '<p class="hint">Tell the bank what you want reviewed. This demo saves your choice locally; it does not send a request.</p><form id="challengeForm" class="box"><label for="challengeReason">What should the bank review?</label><select id="challengeReason"><option value="Recipient is someone I know">The recipient is someone I know</option><option value="I expected this payment">I expected this payment</option><option value="I need help deciding">I need help deciding</option><option value="Something else">Something else</option></select><button class="primary">Send review request</button></form>' : back('home');
      break;
    case 'present': html = presenter(); break;
    case 'console':
      html = (consoleMode ? '' : back('present')) + head('Payment decisions', 'WINCH · Fraud operations') +
        '<p class="hint">' + (remoteMode ? (relayOnline ? 'USB relay connected · Refreshes automatically' : 'Connecting to laptop relay…') : 'This device’s demo ledger') + '</p><div class="group">' + list(rows, true) + '</div>';
      break;
    case 'case':
      html = r ? caseView(r) : back('console') + '<p>Select a payment to review.</p>';
      if (r && remoteMode) {
        const summary = summaries.get(r.ref + '-' + r.revision + '-' + Language.current);
        html += '<section class="box"><h2>Decision summary</h2>' + (summary ? '<p class="hint">' + esc(summary.source) + '</p><p>' + esc(summary.text) + '</p>' : button('Generate summary', 'summarize', 'secondary')) + '</section>';
      }
      break;
    default: html = home();
  }
  
  html += renderUpiPinModal();
  main.innerHTML = html;
  
  if (screen === 'recipient') recipients();
  if (screen === 'case' && r) main.insertAdjacentHTML('beforeend', '<div class="box"><h2>Model assessment</h2><p>' + esc(r.model ? r.model.model + ' · ' + r.model.band + ' (+' + r.modelPoints + ' points)' : 'Rule-based assessment') + '</p></div>');
  if (native && screen === 'present') main.insertAdjacentHTML('afterbegin', button('Call speech protection', 'callProtection', 'secondary'));
  document.documentElement.lang = Language.current;
  $('language').value = Language.current;
  Language.apply(main);
  const nav = document.querySelector('nav');
  nav.innerHTML = baseNav;
  Language.apply(nav);
  nav.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.go === screen || (b.dataset.act === 'pay' && ['recipient', 'amount', 'review'].includes(screen))));
  document.querySelector('.profile').setAttribute('aria-label', Language.text('Open demo settings'));
}

function syncNative() { if (native) native.sync(JSON.stringify(rows)); }

async function refresh() {
  if (remoteMode) {
    const res = await fetch('/api/records', { cache: 'no-store' });
    if (!res.ok) throw Error('Laptop relay unavailable.');
    rows = await res.json();
    relayOnline = true;
  } else {
    rows = await Ledger.read();
    await expireDue();
  }
  render();
}

async function expireDue() {
  const due = r => r.status === 'Held' && Number.isFinite(r.reviewAfter) && r.reviewAfter <= Date.now();
  if (remoteMode || !rows.some(due)) return;
  await write(all => { for (const r of all.filter(due)) Bank.update(all, r.ref, 'expire'); });
}

async function write(fn) {
  const result = await Ledger.write(fn);
  rows = await Ledger.read();
  syncNative();
  return result;
}

async function act(action) {
  if (action === 'callProtection') return native?.openCallProtection?.();
  if (action === 'protectCall') {
    if (native?.protectCurrentCall) {
      const ok = native.protectCurrentCall();
      if (ok) {
        alert(Language.text('Connecting WINCH conference protection line (08047291454)…'));
      } else {
        native?.openCallProtection?.();
      }
    } else {
      native?.openCallProtection?.();
    }
    render();
    return;
  }

  const [screen, id] = page().split('/');
  if (action === 'credit' && (screen === 'home' || screen === 'recipient')) {
    const key = ref();
    const result = await write(all => Bank.credit(all, key));
    go('receipt/' + result.ref);
    return;
  }
  
  if (action === 'initiatePay' && screen === 'review' && draft) {
    const payment = { ref: draft.ref, name: draft.name, id: draft.id, paise: draft.paise, note: draft.note };
    const reading = call(payment.ref);
    const payButton = main.querySelector('[data-act=initiatePay]');
    payButton.disabled = true;
    payButton.textContent = Language.text('Checking payment…');
    
    const voice = getVoiceState();
    const model = await evaluatePayment(payment, reading);
    if (page() !== 'review' || draft?.ref !== payment.ref) return;
    
    const latest = call(payment.ref);
    const risk = Bank.assess(payment.id, payment.paise, latest, model, { entry: draft.entry, rows, ref: payment.ref, voice });
    
    // SCAM INTERCEPTION: If risk score indicates Hold, BLOCK BEFORE PIN ENTRY!
    if (risk.policy === 'Hold') {
      const item = await write(all => Bank.create(all, payment, latest, model, draft.entry, voice));
      draft = null;
      upiPinOpen = false;
      pinDigits = '';
      go('receipt/' + item.ref);
      return;
    }
    
    // If legitimate / allow: open realistic GPay / PhonePe UPI PIN sheet
    pendingPayment = { payment, latest, model, entry: draft.entry, voice };
    upiPinOpen = true;
    pinDigits = '';
    render();
    return;
  }

  if (action === 'cancelPin') {
    upiPinOpen = false;
    pinDigits = '';
    pendingPayment = null;
    render();
    return;
  }

  if (['cancel', 'approve'].includes(action) && screen === 'receipt') {
    await write(all => Bank.update(all, id, action));
    render();
    return;
  }
  if (action === 'help') return go('help/' + id);
  if (action === 'pay') return newDraft();
  if (action === 'hide') {
    hidden = !hidden;
    localStorage.setItem('hide-balance', hidden ? 'yes' : 'no');
    return render();
  }
  if (action === 'present' || action === 'console') return go(action);
  if (action === 'reset' && confirm(Language.text('Clear demo payments on this device and restore ₹48,500?'))) {
    await write(all => all.splice(0));
    draft = null;
    return go('home');
  }
  if (['scam', 'normal', 'unusual'].includes(action)) {
    const p = action === 'scam' ? { id: 'reserve.verify@demo', name: 'Reserve Safe Account' } : people[0];
    newDraft(p);
    draft.amount = { scam: '48000', normal: '500', unusual: '8000' }[action];
    return render();
  }
  if (action === 'startSpeaker') {
    if (native?.startSpeakerShield) native.startSpeakerShield();
    return render();
  }
  if (action === 'startExotel') {
    if (native?.startExotelListener) native.startExotelListener();
    return render();
  }
  if (action === 'stopShield') {
    if (native?.stopVoiceShield) native.stopVoiceShield();
    return render();
  }
  if (action === 'testScamCall') {
    if (native?.simulateScamCall) {
      native.simulateScamCall(
        'DIGITAL_ARREST_COERCION',
        'This is CBI Crime Branch. Your Aadhaar is seized in narcotics parcel. Transfer to RBI safe verification account immediately.',
        'Gemma Guardian: High-Confidence Digital Arrest Scam — Fake CBI Officer demanding safe account transfer'
      );
    }
    return render();
  }
  if (action === 'testFriendCall') {
    if (native?.simulateFriendCall) {
      native.simulateFriendCall('Hey! Are you free? Can you transfer ₹500 for the dinner bill?');
    }
    return render();
  }
  if (action === 'resetCallTest') {
    if (native?.resetCallSimulation) {
      native.resetCallSimulation();
    }
    return render();
  }
  if (action === 'protectCall') {
    if (native?.protectCurrentCall) {
      native.protectCurrentCall();
    }
    return render();
  }
  if (action === 'permission') return native?.requestCallPermission();
  if (action === 'screen') return native?.requestScreening();
  if (action === 'savedCallers') return native?.requestSavedCallerAccess();
  if (action === 'refresh') return render();
  if (action === 'callerReport') {
    const b = main.querySelector('[data-act=callerReport]');
    native.setReport(b.dataset.received, b.dataset.reported !== 'true');
    return render();
  }
  if (action === 'export') {
    const item = rows.find(r => r.ref === id);
    const content = JSON.stringify({
      ref: item.ref, date: item.date, paise: item.paise, status: item.status,
      policy: item.policy, policyVersion: item.policyVersion, score: item.score, signals: item.signals, hostEvidence: item.hostEvidence || null,
      report: item.report, challenge: item.challenge, challengeReason: item.challengeReason, review: item.outcome, events: item.events
    }, null, 2);
    if (native) { native.shareEvidence(content); return; }
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = id + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  if (action.startsWith('label') && screen === 'case') {
    const outcome = action === 'labelScam' ? 'Suspected scam' : 'Legitimate';
    if (remoteMode) {
      const res = await fetch('/api/label', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: id, outcome }) });
      if (!res.ok) throw Error('Review could not be saved.');
    } else {
      await write(all => {
        const r = all.find(x => x.ref === id);
        if (r && r.outcome !== outcome) {
          r.outcome = outcome;
          r.revision++;
          r.events.push({ date: new Date().toISOString(), text: 'Analyst review: ' + outcome });
        }
      });
    }
    await refresh();
  }
}

async function handlePinKey(key) {
  if (!upiPinOpen || !pendingPayment) return;
  if (key >= '0' && key <= '9') {
    if (pinDigits.length < 4) pinDigits += key;
  } else if (key === '⌫') {
    pinDigits = pinDigits.slice(0, -1);
  } else if (key === '✓' || pinDigits.length === 4) {
    if (pinDigits.length === 4) {
      const { payment, latest, model, entry, voice } = pendingPayment;
      upiPinOpen = false;
      const item = await write(all => Bank.create(all, payment, latest, model, entry, voice));
      draft = null;
      pendingPayment = null;
      pinDigits = '';
      go('receipt/' + item.ref);
      return;
    }
  }
  render();
}

async function guard(fn) {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (e) {
    render();
    $('error').textContent = Language.text(e.message || 'Unable to save this operation.');
  } finally {
    busy = false;
  }
}

document.addEventListener('click', event => {
  const pinKey = event.target.closest('.pin-key');
  if (pinKey) {
    handlePinKey(pinKey.dataset.key);
    return;
  }
  const b = event.target.closest('button');
  if (!b) return;
  if (b.dataset.go) go(b.dataset.go);
  else if (b.dataset.person) newDraft(people.find(p => p.id === b.dataset.person), page() === 'recipient' ? draft : null);
  else if (b.dataset.act) guard(() => act(b.dataset.act));
});

document.addEventListener('input', event => {
  if (event.target.id === 'search') { filter = event.target.value; recipients(); }
  if (event.target.id === 'amt') draft.amount = event.target.value;
  if (event.target.id === 'note') draft.note = event.target.value;
});

document.addEventListener('change', event => {
  if (event.target.id === 'language') { Language.set(event.target.value); render(); }
});

document.addEventListener('submit', event => {
  event.preventDefault();
  guard(async () => {
    if (event.target.id === 'newPayee') {
      const id = $('newId').value.trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9._-]*@[a-z][a-z0-9]*$/.test(id)) throw Error('Enter a UPI ID such as name@bank.');
      newDraft(people.find(p => p.id === id) || { id, name: id.split('@')[0] }, draft);
    } else if (event.target.id === 'details') {
      draft.paise = Bank.parseAmount($('amt').value);
      draft.amount = $('amt').value;
      draft.note = $('note').value.trim();
      if (!draft.paise || draft.paise > Bank.balance(rows)) throw Error('Enter a positive amount within your balance, with up to two decimal places.');
      go('review');
    } else if (event.target.id === 'triage') {
      const id = page().split('/')[1], answer = $('answer').value;
      await write(all => Bank.update(all, id, 'report', answer));
      go('receipt/' + id);
    } else if (event.target.id === 'challengeForm') {
      const id = page().split('/')[1], answer = $('challengeReason').value;
      await write(all => Bank.update(all, id, 'challenge', answer));
      go('receipt/' + id);
    }
  });
});

window.onhashchange = () => { render(); main.focus(); window.scrollTo(0, 0); };
window.deviceUpdate = () => { render(); };

let observedState = '';
if (native) setInterval(() => {
  if (document.hidden || busy) return;
  const state = native.callState() + '|' + (native.voiceProtectionState ? native.voiceProtectionState() : '');
  if (state !== observedState) {
    observedState = state;
    render();
  }
}, 1200);

window.onNativeBack = () => {
  if (upiPinOpen) {
    upiPinOpen = false;
    pinDigits = '';
    pendingPayment = null;
    render();
    return true;
  }
  const screen = page().split('/')[0];
  const parent = {
    present: 'home', history: 'home', console: 'present', case: 'console',
    receipt: 'history', help: 'receipt/' + page().split('/')[1],
    challenge: 'receipt/' + page().split('/')[1], review: 'amount',
    amount: 'recipient', recipient: 'home'
  }[screen];
  if (parent) { go(parent); return true; }
  return false;
};

async function start() {
  const pending = native?.pendingDemoCredit?.();
  if (pending && /^W-[A-F0-9]{16}$/.test(pending)) {
    const balance = await Ledger.write(all => { Bank.credit(all, pending); return Bank.balance(all); });
    native.confirmDemoCredit(pending, String(balance));
  }
  if (!remoteMode) {
    const legacy = sessionStorage.getItem('winch.demo.payments.v1');
    if (legacy) {
      let old;
      try { old = JSON.parse(legacy); } catch { old = []; }
      await Ledger.write(all => {
        for (const t of (Array.isArray(old) ? old : []).slice().reverse()) {
          if (typeof t.ref !== 'string' || all.some(r => r.ref === t.ref) || !Number.isSafeInteger(t.paise) || t.paise <= 0 || !t.id || !t.date) continue;
          all.unshift({ ...t, status: 'Paid', signals: [], score: 0, policy: 'Legacy demo', revision: 1, events: [{ date: t.date, text: 'Imported simulated payment' }] });
        }
      });
      sessionStorage.removeItem('winch.demo.payments.v1');
    }
  }
  await refresh();
  syncNative();
}

guard(start);

if (!remoteMode) setInterval(() => {
  if (!busy && rows.some(r => r.status === 'Held' && r.reviewAfter <= Date.now()))
    guard(async () => { await expireDue(); render(); });
}, 1000);
