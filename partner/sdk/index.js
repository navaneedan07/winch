'use strict';

/** Minimal Node host adapter. It never moves money or logs payment evidence. */
class WinchError extends Error {
  constructor(status,body){super(body?.error||'WINCH request failed');this.name='WinchError';this.status=status;this.body=body;}
}
class WinchClient {
  constructor({baseUrl,apiKey,fetchImpl=globalThis.fetch,timeoutMs=1800}){
    const url=new URL(baseUrl);
    if(!['https:','http:'].includes(url.protocol)||
       (url.protocol==='http:'&&!['localhost','127.0.0.1','::1'].includes(url.hostname)))throw Error('WINCH requires HTTPS except for loopback development');
    if(typeof apiKey!=='string'||apiKey.length<24)throw Error('A service API key is required');
    if(typeof fetchImpl!=='function'||!Number.isInteger(timeoutMs)||timeoutMs<100||timeoutMs>10000)throw Error('Invalid client configuration');
    this.baseUrl=url.toString().replace(/\/$/,'');this.apiKey=apiKey;this.fetch=fetchImpl;this.timeoutMs=timeoutMs;
  }
  async request(route,payload){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),this.timeoutMs);
    try{
      const response=await this.fetch(this.baseUrl+'/v1/'+route,{method:'POST',signal:controller.signal,
        headers:{Authorization:'Bearer '+this.apiKey,'Content-Type':'application/json','Accept':'application/json'},
        body:JSON.stringify(payload)});
      let body;try{body=await response.json();}catch{body={error:'Invalid WINCH response'};}
      if(!response.ok)throw new WinchError(response.status,body);
      return body;
    }finally{clearTimeout(timer);}
  }
  publishEvent(event){return this.request('events',event);}
  decide(payment){return this.request('decisions',payment);}
  recordOutcome(attempt,status){return this.request('outcomes',{attempt,status});}
}
module.exports={WinchClient,WinchError};
