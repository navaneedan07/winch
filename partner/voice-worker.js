'use strict';
const {spawn}=require('node:child_process');
const path=require('node:path');
function processor(){
  let worker=null,pending=null,buffer='';
  function settle(value){
    if(!pending)return;
    clearTimeout(pending.timer);const done=pending.resolve;pending=null;done(value);
  }
  function close(){
    const child=worker;worker=null;buffer='';if(child)child.kill();settle({state:'unavailable',reasons:[]});
  }
  function run(pcm,language){
    if(pending)return Promise.resolve({state:'busy',reasons:[]});
    if(!worker){
      const child=spawn(process.env.WINCH_PYTHON||'python',['-u',path.join(__dirname,'voice.py')],{
        stdio:['pipe','pipe','ignore'],windowsHide:true,env:{...process.env,HF_HUB_OFFLINE:'1'}});
      worker=child;
      const failed=()=>{if(worker===child)close();};
      child.on('error',failed);child.on('exit',failed);child.stdin.on('error',failed);
      child.stdout.setEncoding('utf8');child.stdout.on('data',s=>{
        if(worker!==child)return;buffer+=s;
        if(buffer.includes('\n')){try{settle(JSON.parse(buffer.trim()));buffer='';}catch{failed();}}
      });
    }
    return new Promise(resolve=>{
      pending={resolve,timer:setTimeout(close,18000)};
      worker.stdin.write(JSON.stringify({pcm,language})+'\n');
    });
  }
  return {run,close};
}
module.exports={processor};
