# WINCH Node host SDK (sandbox)

This thin adapter shows how an issuer or PSP host calls the partner decision API. It is transport glue only: the host authenticates its user, supplies permitted facts, applies the returned recommendation under its own policy, and reports the actual bank outcome. WINCH never moves funds.

```js
const {WinchClient}=require('./partner/sdk');
const winch=new WinchClient({baseUrl:'http://127.0.0.1:8771',apiKey:process.env.WINCH_ISSUER_KEY});
await winch.publishEvent({id:'evt-1',account:'acct-token',type:'payeeAdded',at:Date.now(),payee:'payee-token'});
const decision=await winch.decide({attempt:'attempt-1',account:'acct-token',device:'device-token',payee:'payee-token',rail:'upi',paise:250000,hour:14});
// The issuer chooses and performs the real payment outcome. Never treat a WINCH
// recommendation as a bank debit, release, identity assertion or fraud finding.
await winch.recordOutcome('attempt-1','Held');
```

The same attempt and identical payment body are idempotent; a changed body for an existing attempt returns a conflict. Do not retry a changed attempt under the same identifier. The client uses HTTPS except for loopback development, bounded request timeouts, bearer auth and no automatic retries. Keep the API key server-side. Identifiers should be bank-approved opaque tokens; never send OTP values, PINs, contact data, free-text notes or raw audio.

The checked-in second host is the PSP sandbox in `partner/console.html`. It is not a second bank's integration, and its credentials and SQLite database are demo-only. For production, replace the sandbox identity map with the bank's approved identity/authentication integration and complete security and data-governance review.
