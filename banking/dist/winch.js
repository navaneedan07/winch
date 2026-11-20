'use strict';

// Partner rendering contract. Values are categorical; identifiers, OTPs and audio
// are unnecessary here. Each host remains responsible for its ledger and outcomes.
const Winch = (() => {
  const minute = 60000;
  const definitions = [
    ['S01','Cellular call',20,minute],
    ['S02','Active call at payment entry',0,30*minute],
    ['S03','Remote access or screen sharing indicator',30,minute],
    ['S04','Reported caller match',30,minute],
    ['S05','Beneficiary',30,minute],
    ['S06','Payment size',45,minute],
    ['S07','Recent transfer attempts',15,minute],
    ['S08','Recent device registration',15,minute],
    ['S09','Recent security or limit change',15,minute],
    ['S10','Related authentication challenge',10,minute],
    ['S11','Unusual payment behaviour',15,minute],
    ['S12','Clustered risky actions',0,minute],
    ['S13','Recent device or SIM event',25,minute]
  ];
  function modelVector(signals){
    return Object.fromEntries(signals.map(s=>[s.id,s.match===null?'unknown':(s.quality==='fixture'?'fixture-':'')+(s.match?'match':'clear')]));
  }
  function assess(observations, at, model=null) {
    if (!Number.isSafeInteger(at)) throw Error('Invalid decision time');
    const signals=definitions.map(([id,label,weight,ttl])=>{
      const obs=observations[id];
      const fresh=obs && Number.isSafeInteger(obs.at) && obs.at<=at && at-obs.at<=ttl;
      const available=fresh && typeof obs.match==='boolean' && ['observed','fixture'].includes(obs.quality);
      return {id,label,points:available && obs.match ? weight : 0,
        quality:available ? obs.quality : obs && !fresh ? 'stale' : 'unknown',
        value:available ? obs.value : 'Unavailable',source:obs?.source || 'No feed',
        observedAt:obs?.at ?? null,match:available ? obs.match : null};
    });
    const points=id=>signals.find(s=>s.id===id).points;
    const base=signals.reduce((n,s)=>n+s.points,0);
    if(model?.vector && JSON.stringify(model.vector)!==JSON.stringify(modelVector(signals))) model=null;
    const corroborated=!model?.vector || model.reasons?.some(id=>
      !['S01','S02'].includes(id) && signals.some(s=>s.id===id && s.points>0));
    const modelPoints=base>=30 && corroborated ? ({high:10,medium:5}[model?.band] || 0) : 0;
    const policyFor=score=>score>=85 && (points('S01') || points('S03') || points('S04') || points('S13')) ? 'Hold' : score>=40 ? 'Warn' : 'Allow';
    const rulesScore=Math.min(100,base), score=Math.min(100,base+modelPoints);
    return {contractVersion:1,policyVersion:'sandbox-2',decisionAt:at,signals,score,
      rulesScore,rulesPolicy:policyFor(rulesScore),policy:policyFor(score),model,modelPoints};
  }
  return {assess,definitions,modelVector};
})();
if(typeof module!=='undefined') module.exports=Winch;
