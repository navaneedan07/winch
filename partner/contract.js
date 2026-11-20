'use strict';
// The schema uses closed payloads so integrators can discover what may leave a host.
const token={type:'string',pattern:'^[A-Za-z0-9_-]{1,64}$'};
const integer={type:'integer',minimum:0};
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const optionalObj=properties=>({type:'object',properties,additionalProperties:false});
const enumeration=(...values)=>({type:'string',enum:values});
const {eventFields}=require('./features');
const eventTypes={state:enumeration('Active','Idle','Ringing','Unknown'),detected:{type:'boolean'},
  matched:{type:'boolean'},expires:integer,paise:{type:'integer',minimum:1},hour:{type:'integer',minimum:0,maximum:23},
  purpose:enumeration('payee-add','login')};
const event={oneOf:Object.entries(eventFields).map(([type,fields])=>{
  const properties={id:token,account:token,at:integer,type:{type:'string',const:type}};
  for(const field of fields)properties[field]=field==='change'?(type==='sim'?enumeration('swap','port','default-subscription'):enumeration('limit-increase','security-reset','limit-decrease','other')):eventTypes[field]||token;
  return obj(properties);
})};
const attempt={attempt:token};
const payment=obj({...attempt,account:token,device:token,payee:token,rail:token,paise:eventTypes.paise,hour:eventTypes.hour});
const routes={
  events:['issuer',event,'Acknowledge a tenant event'],
  decisions:['issuer',payment,'Return the original versioned risk decision on retry'],
  outcomes:['issuer',obj({...attempt,status:enumeration('Held','Paid','Cancelled','Declined')}),'Record the simulated issuer outcome'],
  reviews:['analyst',obj({...attempt,review:enumeration('Suspected scam','Legitimate','Unresolved')}),'Adjudicate a case'],
  queue:['analyst',optionalObj({term:{type:'string',maxLength:64},outcome:{type:'string',maxLength:32},review:{type:'string',maxLength:32},limit:{type:'integer',minimum:1,maximum:200}}),'Search the tenant case queue with SLA and escalation metadata'],
  'audit/search':['analyst',optionalObj({attempt:token,action:{type:'string',maxLength:80},since:integer,limit:{type:'integer',minimum:1,maximum:500}}),'Search only this tenant’s audit history'],
  escalate:['supervisor',obj({...attempt,reason:enumeration('SLA breach','High risk','Data quality','Customer complaint')}),'Record an idempotent supervisor escalation for a case'],
  assign:['analyst or supervisor',obj(attempt),'Claim an unassigned case; a supervisor may reassign a claimed case'],
  export:['analyst',obj(attempt),'Export decision evidence and record access'],
  'support/request':['issuer',obj({...attempt,kind:enumeration('Callback','Dispute','Secure account')}),'Request simulated bank support'],
  'support/room':['issuer',obj({...attempt,consent:{const:true}}),'Request a separate support room and invitations'],
  'support/agent':['analyst',obj(attempt),'Get this case’s bank participant invitation'],
  'support/update':['analyst',obj({...attempt,kind:enumeration('Callback','Dispute','Secure account'),status:enumeration('Accepted','Completed','Failed')}),'Acknowledge a simulated recovery action'],
  cases:['analyst',obj(attempt),'Read a case and append an access audit entry'],
  'policy/propose':['maker',obj({warn:integer,hold:integer}),'Replay thresholds and propose a version'],
  'policy/activate':['checker',obj({version:integer}),'Approve and activate a version'],
  'policy/rollback':['checker',obj({version:integer}),'Restore a previously approved version']
};
const paths={};
for(const [route,[role,schema,summary]] of Object.entries(routes)){
  paths['/v1/'+route]={post:{summary,description:'Required role: '+role,security:[{tenantKey:[]}],
    requestBody:{required:true,content:{'application/json':{schema}}},
    responses:{200:{description:'Success'},400:{description:'Invalid request'},401:{description:'Unknown key'},403:{description:'Role denied'},
      404:{description:'Unknown tenant resource'},409:{description:'Conflicting retry or transition'}}}};
}
module.exports={openapi:'3.1.0',info:{title:'WINCH partner sandbox',version:'1.0.0'},servers:[{url:'http://127.0.0.1:8771'}],
  components:{securitySchemes:{tenantKey:{type:'http',scheme:'bearer'}}},paths};
