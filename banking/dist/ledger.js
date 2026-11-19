'use strict';
const Ledger=(()=>{
  let opening;
  function database(){
    if(!opening) opening=new Promise((resolve,reject)=>{
      const req=indexedDB.open('aster-demo-ledger',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('ledger');
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    return opening;
  }
  async function access(fn){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('ledger',fn?'readwrite':'readonly');
      const store=tx.objectStore('ledger');
      const req=store.get('account');
      let result, failure;
      req.onsuccess=()=>{
        const rows=req.result||[];
        try {result=fn ? fn(rows) : rows;if(fn) store.put(rows,'account');}
        catch(error){failure=error;tx.abort();}
      };
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(failure||tx.error||Error('Storage unavailable.'));
      tx.onerror=()=>reject(tx.error);
    });
  }
  return {read:()=>access(),write:access};
})();
