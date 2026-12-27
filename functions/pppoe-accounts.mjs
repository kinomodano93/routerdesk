import {disconnectPppoe} from './pppoe-disconnect.mjs';
import {isIPv4} from 'node:net';
import {randomUUID} from 'node:crypto';
import {open,router} from './routeros.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const ID=/^[A-Za-z0-9_-]{1,128}$/,RID=/^\*[0-9a-f]{1,16}$/i;
const SECRET_FIELDS='.id,name,service,profile,local-address,remote-address,comment,disabled';
const text=(v,max,label,empty=false)=>{if(typeof v!=='string'||v.length>max||(!empty&&!v.trim())||/[\x00-\x1f\x7f]/.test(v))throw fail('Enter a valid '+label+'.');return v};
const disabled=v=>v===true||v==='true'||v==='yes'?true:v===false||v==='false'||v==='no'?false:null;
export function publicSecret(v){return{id:RID.test(v['.id']||'')?v['.id']:null,name:String(v.name||'').slice(0,128),profile:String(v.profile||'').slice(0,128),localAddress:String(v['local-address']||'').slice(0,64),remoteAddress:String(v['remote-address']||'').slice(0,64),comment:String(v.comment||'').slice(0,256),disabled:disabled(v.disabled)}}
export function validateAccount(body,{creating=false}={}){
 const name=text(body.name,128,'username');if(name!==name.trim())throw fail('Remove leading or trailing spaces from the username.');
 const p={name,profile:text(body.profile,128,'PPP profile'),'local-address':text(body.localAddress??'',64,'local IP address',true),'remote-address':text(body.remoteAddress??'',64,'remote IP address',true),comment:text(body.comment??'',256,'comment',true)};
 for(const key of ['local-address','remote-address'])if(p[key]&&!isIPv4(p[key]))throw fail('Local and remote addresses must be IPv4 addresses. Leave blank to use the profile.');
 for(const field of ['local-address','remote-address'])if(!p[field]){if(creating)delete p[field];else p[field]='0.0.0.0'}
 if(creating||body.password!==undefined&&body.password!=='')p.password=text(body.password,128,'password');
 if(typeof body.enabled!=='boolean')throw fail('Choose enabled or disabled.');p.disabled=body.enabled?'false':'true';return p;
}
export async function pppoeAccounts({root,devices,uid,key,role,body,fetcher=fetch}){
 if(!ID.test(body.deviceId||''))throw fail('Select a router.');if(!['list','create','update','set-enabled','session-list','disconnect','reveal-password'].includes(body.action))throw fail('Unsupported PPPoE account action.');
 if(body.action==='reveal-password'&&role!=='owner')throw fail('Only the owner can reveal a PPPoE password.',403);
 const device=await devices.doc(body.deviceId).get();if(!device.exists)throw fail('Device not found.',404);
 const credentials=await open(device.data().credential,uid,{DEVICE_CREDENTIAL_KEY:key});
 if(['session-list','disconnect'].includes(body.action))return disconnectPppoe({root,uid,key,credentials,body,fetcher});
 if(body.action==='reveal-password'){
  if(typeof body.accountId!=='string'||!RID.test(body.accountId)||typeof body.name!=='string'||!body.name||body.name.length>128)
   throw fail('Select a valid PPPoE account.');
  const rows=await router(credentials,'ppp/secret/print',fetcher,{
   '.query':['.id='+body.accountId],'.proplist':'.id,name,service,password'
  });
  if(!Array.isArray(rows)||rows.length!==1||rows[0]['.id']!==body.accountId||
   rows[0].service!=='pppoe'||rows[0].name!==body.name)throw fail('Account changed. Refresh the PPPoE account list.',409);
  if(typeof rows[0].password!=='string'||!rows[0].password||/^\*+$/.test(rows[0].password))
   throw fail('RouterOS did not expose a readable password. Check the router account’s sensitive permission.',403);
  return {status:200,data:{password:rows[0].password}};
 }
 const read=async()=>{const [secrets,profiles]=await Promise.all([router(credentials,'ppp/secret/print',fetcher,{'.proplist':SECRET_FIELDS}),router(credentials,'ppp/profile/print',fetcher,{'.proplist':'name,rate-limit,local-address,remote-address'})]);if(!Array.isArray(secrets)||!Array.isArray(profiles))throw fail('RouterOS did not return PPP account and profile lists.',502);if(secrets.length>10000||profiles.length>1000)throw fail('Router PPP inventory is too large for account management.',413);return{secrets,profiles}};
 const inventory=await read();
 if(body.action==='list')return{status:200,data:{deviceId:device.id,accounts:inventory.secrets.filter(s=>s.service==='pppoe').map(publicSecret),profiles:inventory.profiles.map(p=>({name:String(p.name||'').slice(0,128),rateLimit:String(p['rate-limit']||'').slice(0,128),localAddress:String(p['local-address']||'').slice(0,128),remoteAddress:String(p['remote-address']||'').slice(0,128)})).filter(p=>p.name),checkedAt:Date.now()}};
 let payload;
 if(body.action==='set-enabled'){if(typeof body.enabled!=='boolean')throw fail('Choose enabled or disabled.');payload={disabled:body.enabled?'false':'true'}}else payload=validateAccount(body,{creating:body.action==='create'});
 if(body.action!=='create'&&!RID.test(body.accountId||''))throw fail('Select a valid PPPoE account.');
 const lock=root.collection('pppoeAccountLocks').doc(device.id),claim=randomUUID(),now=Date.now();
 await root.firestore.runTransaction(async tx=>{const old=(await tx.get(lock)).data();if(old?.until>now)throw fail('Another account change is in progress on this router. Refresh before retrying.',409);tx.set(lock,{claim,until:now+60000})});
 try{
  // Re-read under the lock; never mutate another PPP service or a stale selection.
  const fresh=await read(),existing=body.action==='create'?null:fresh.secrets.find(s=>s['.id']===body.accountId);
  if(body.action!=='create'&&existing?.service!=='pppoe')throw fail('PPPoE account no longer exists on this router. Refresh the list.',404);
  if(payload.name&&fresh.secrets.some(s=>s.name===payload.name&&s['.id']!==body.accountId))throw fail('This username already exists on the selected router.',409);
  if(payload.profile&&!fresh.profiles.some(p=>p.name===payload.profile))throw fail('That PPP profile no longer exists on this router. Refresh profiles.',409);
  try{await router(credentials,'ppp/secret/'+(body.action==='create'?'add':'set'),fetcher,body.action==='create'?{...payload,service:'pppoe'}:{...payload,'.id':body.accountId})}catch(error){throw fail('Could not confirm the account change. Refresh the router account list before retrying. Check RouterOS read, write, sensitive and REST permissions.',error.status||502)}
  return{status:200,data:{saved:true,deviceId:device.id,action:body.action,note:'Account change accepted by RouterOS. Existing active sessions are not disconnected. Refresh to verify the current account.'}};
 }finally{await root.firestore.runTransaction(async tx=>{const current=await tx.get(lock);if(current.data()?.claim===claim)tx.set(lock,{until:0},{merge:true})})}
}
