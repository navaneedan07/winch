'use strict';
// Signalling only. SDP and ICE are held in memory until consumed or expired.
const {randomBytes}=require('node:crypto');
function rooms(clock){
  const sessions=new Map(),secret=()=>randomBytes(24).toString('hex');
  function sweep(){
    for(const [id,s] of sessions)if(s.expires<=clock())sessions.delete(id);
  }
  const cleanup=setInterval(sweep,30000);cleanup.unref();
  function create(tenant,attempt,voice=false){
    sweep();
    for(const s of sessions.values())if(s.tenant===tenant && s.attempt===attempt)return s.id;
    if(sessions.size>=100)throw Error('Room capacity reached');
    const id=secret(), seats={};
    for(const role of voice?['customer','caller']:['customer','bank','support'])seats[role]={invite:secret(),token:null,queue:[],listen:false};
    sessions.set(id,{id,tenant,attempt,expires:clock()+15*60000,seats,voice,epoch:0,alert:null,transcription:null});
    return id;
  }
  function invitation(tenant,attempt,role){
    sweep();const s=[...sessions.values()].find(s=>s.tenant===tenant && s.attempt===attempt);
    if(!s || !Object.hasOwn(s.seats,role))throw Error('Room unavailable');
    const seat=s.seats[role];
    return {room:s.id,role,invite:seat.invite,expires:s.expires};
  }
  function interact(action,data){
    sweep();const s=sessions.get(data.room);
    if(!s||!Object.hasOwn(s.seats,data.role))throw Error('Room unavailable');
    const seat=s.seats[data.role];
    if(action==='join'){
      if(!seat.invite || seat.invite!==data.invite || data.consent!==true)throw Error('Invitation or consent unavailable');
      seat.invite=null;seat.token=secret();
      for(const peer of Object.values(s.seats))if(peer!==seat && peer.token)peer.queue.push({type:'joined',from:data.role});
      return {token:seat.token,voice:s.voice};
    }
    if(!seat.token || seat.token!==data.token)throw Error('Session unavailable');
    if(action==='leave'){
      sessions.delete(s.id);
      return {ended:true};
    }
    if(s.voice && Object.values(s.seats).some(p=>p.listen && clock()-p.seen>5000)){
      for(const p of Object.values(s.seats))if(clock()-p.seen>5000)p.listen=false;
      s.epoch++;s.alert=null;s.payment=null;s.transcription=null;
    }
    if(action==='poll')seat.seen=clock();
    const enabled=()=>s.voice && Object.values(s.seats).every(p=>p.token && p.listen);
    if(action==='consent'){
      if(!s.voice||typeof data.enabled!=='boolean')throw Error('Voice analysis unavailable');
      if(seat.listen!==data.enabled){seat.listen=data.enabled;seat.seen=clock();s.epoch++;s.alert=null;s.payment=null;s.transcription=null;}
      return {enabled:enabled(),epoch:s.epoch};
    }
    if(action==='authorizeAudio'){
      if(data.role!=='caller'||!enabled()||s.epoch!==data.epoch)throw Error('Voice consent changed');
      return s;
    }
    if(action==='poll'&&s.transcription&&clock()-s.transcription.at>=30000)s.transcription=null;
    if(action==='poll')return {events:seat.queue.splice(0),members:Object.keys(s.seats).filter(r=>s.seats[r].token),
      listening:enabled(),epoch:s.epoch,alert:s.alert,payment:enabled()?s.payment:null,
      transcription:enabled()&&s.transcription&&clock()-s.transcription.at<30000?s.transcription:null};
    if(action!=='signal'||!Object.hasOwn(s.seats,data.to)||data.to===data.role)throw Error('Invalid peer');
    const peer=s.seats[data.to];
    if(!peer.token||peer.queue.length>=100)throw Error('Peer unavailable');
    if(!['offer','answer','ice'].includes(data.type) || typeof data.payload!=='string'||data.payload.length>12000)throw Error('Invalid signalling message');
    peer.queue.push({from:data.role,type:data.type,payload:data.payload});
    return {};
  }
  return {create,invitation,interact,close:()=>{clearInterval(cleanup);sessions.clear();}};
}
module.exports={rooms};
