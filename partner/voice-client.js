'use strict';
function voiceControls({role,api,stream}){
  const by=id=>document.getElementById(id);
  const consent=by('listen'),state=by('voiceState'),warning=by('warning');
  const labels={credential_request:'Someone may be asking for a secret code or password.',
    safe_account_transfer:'Someone may be directing money to a so-called safe account.',
    remote_control_request:'Someone may be requesting remote control or screen sharing.',
    payment_threat:'Someone may be using a threat to demand payment.',
    receive_money_trick:'Someone may be asking for a payment approval to receive money.'};
  const packs={
    en:{...labels,action:'Pause before paying and verify independently.'},
    ta:{...labels,credential_request:'ரகசியக் குறியீடு அல்லது கடவுச்சொல் கேட்கப்பட்டிருக்கலாம்.',
      safe_account_transfer:'பாதுகாப்புக் கணக்கு என்று கூறி பணம் அனுப்பச் சொல்லியிருக்கலாம்.',
      remote_control_request:'திரையைப் பகிர அல்லது சாதனத்தைக் கட்டுப்படுத்த அனுமதி கேட்டிருக்கலாம்.',
      payment_threat:'மிரட்டிப் பணம் கேட்கப்பட்டிருக்கலாம்.',action:'பணம் அனுப்பும் முன் நிறுத்தி, வங்கியை நேரடியாகத் தொடர்புகொண்டு சரிபார்க்கவும்.'},
    hi:{...labels,credential_request:'कोई आपसे गोपनीय कोड या पासवर्ड माँग रहा हो सकता है।',
      safe_account_transfer:'आपसे किसी कथित सुरक्षित खाते में पैसे भेजने को कहा गया हो सकता है।',
      remote_control_request:'स्क्रीन साझा करने या डिवाइस का नियंत्रण देने को कहा गया हो सकता है।',
      payment_threat:'धमकी देकर पैसे माँगे गए हो सकते हैं।',action:'भुगतान रोकें और अपने बैंक से अलग से पुष्टि करें।'}};
  let audio=null,node=null,epoch=null,userEnabled=false,busy=false,generation=0,closed=false;
  const paymentText={
    en:['Payment discussed.','Payment requested. No specific warning sign heard in this excerpt.','Verify the recipient independently before paying.','Someone may be asking you to authorise a payment to receive money.'],
    ta:['பணம் பற்றிப் பேசப்படுகிறது.','பணம் கேட்கப்பட்டது. இந்தப் பகுதியில் குறிப்பிட்ட அபாய அறிகுறி கேட்கவில்லை.','பணம் அனுப்பும் முன் பெறுநரைத் தனியாகச் சரிபார்க்கவும்.','பணத்தைப் பெறுவதற்காகப் பணம் செலுத்த ஒப்புதல் கேட்டிருக்கலாம்.'],
    hi:['भुगतान की चर्चा हुई।','पैसे माँगे गए। इस अंश में कोई खास चेतावनी संकेत नहीं सुना गया।','भुगतान से पहले प्राप्तकर्ता की अलग से पुष्टि करें।','पैसे प्राप्त करने के लिए भुगतान मंज़ूर करने को कहा गया हो सकता है।']};
  function paymentMessage(code){
    const words=paymentText[by('warningLanguage').value]||paymentText.en;
    return words[['payment_discussion','payment_request','verify_recipient','receive_money_trick'].indexOf(code)];
  }
  by('voiceControls').hidden=false;
  function halt(){
    generation++;epoch=null;
    if(node){node.port.onmessage=null;node.disconnect();node=null;}
    if(audio){audio.close().catch(()=>{});audio=null;}
  }
  consent.onchange=async()=>{
    userEnabled=consent.checked;consent.disabled=true;
    if(!userEnabled){halt();warning.textContent='';}
    try{
      // Create from a user gesture for browsers with audio autoplay restrictions.
      if(userEnabled && role==='caller'){
        audio=new AudioContext({sampleRate:16000});
        await audio.resume();await audio.audioWorklet.addModule('/voice-worklet.js');
      }
      await api('consent',{enabled:userEnabled});
    }catch{halt();consent.checked=false;userEnabled=false;state.textContent='Analysis unavailable. You can continue speaking.';}
    finally{consent.disabled=false;}
  };
  function apply(data){
    if(closed)return;
    if(!data.listening || !userEnabled){
      epoch=null;if(node){node.disconnect();node.port.onmessage=null;node=null;generation++;}
      warning.textContent='';state.textContent=userEnabled?'Waiting for both participants to allow analysis.':'Speech analysis off.';
      by('transcript').textContent='Transcript hidden while analysis is off.';by('englishTranscript').textContent='';by('speechIntent').textContent='';return;
    }
    const heard=data.transcription;
    if(heard){
      const names={en:'English',ta:'Tamil',hi:'Hindi'};
      by('transcript').lang=heard.language==='ta'?'ta':heard.language==='hi'?'hi':'en';
      by('transcript').textContent=(names[heard.language]||heard.language||'Detected language')+': '+heard.text;
      by('englishTranscript').textContent=heard.english&&heard.english!==heard.text?'English analysis rendering: '+heard.english:'';
      const pack=packs[by('warningLanguage').value]||packs.en;
      const localized=(heard.reasons||[]).map(code=>pack[code]||paymentMessage(code)).filter(Boolean);
      by('speechIntent').textContent=localized.length?localized.join(' '):({payment_discussion:paymentMessage('payment_discussion'),payment_request:paymentMessage('payment_request'),verify_recipient:paymentMessage('verify_recipient'),no_indicator:'No listed high-risk phrase recognized in this excerpt.',insufficient_speech:'Not enough clear speech to interpret.'})[heard.state]||'';
    }else{
      by('transcript').textContent='Waiting for clear speech.';by('englishTranscript').textContent='';by('speechIntent').textContent='';
    }
    if(epoch!==data.epoch){
      epoch=data.epoch;state.textContent='WINCH is analysing the caller’s speech on the lab laptop.';
      if(role==='caller' && audio && !node){
        node=new AudioWorkletNode(audio,'winch-speech-window');
        const source=audio.createMediaStreamSource(stream);source.connect(node);
        // The worklet produces silence; connecting it keeps the render graph active.
        node.connect(audio.destination);
        const active=++generation;
        node.port.onmessage=async e=>{
          if(active!==generation || epoch===null)return;
          if(busy){state.textContent='Analysis behind live audio. A speech window was skipped.';return;}
          busy=true;
          try{
            const bytes=new Uint8Array(e.data);let raw='';
            for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
            const result=await api('audio',{epoch,pcm:btoa(raw),language:by('speechLanguage').value});
            if(active!==generation)return;
            state.textContent=paymentMessage(result.state)||({warning:'Potential scam request detected.',no_indicator:'No indicator detected in the last speech window.',
              insufficient_speech:'Insufficient clear speech.',busy:'Speech window skipped. Processor busy.',unavailable:'Speech analysis unavailable.'})[result.state];
          }catch{if(active===generation)state.textContent='Speech analysis interrupted.';}finally{busy=false;}
        };
      }
    }
    if(data.alert && Date.now()-data.alert.at<60000){
      const pack=packs[by('warningLanguage').value]||packs.en;
      warning.textContent=data.alert.reasons.map(r=>pack[r]||paymentMessage(r)).filter(Boolean).join(' ')+' '+pack.action;
    }else warning.textContent='';
    if(role==='customer' && data.payment && Date.now()-data.payment.at<30000)state.textContent=paymentMessage(data.payment.state);
  }
  return {apply,stop(){closed=true;userEnabled=false;halt();consent.disabled=true;warning.textContent='';state.textContent='Speech analysis ended.';}};
}
