import {createHash} from 'node:crypto';
import {isIP} from 'node:net';
const seen=new Map(),RETENTION=90*86400000;
export function publicIp(value){if(typeof value!=='string'||value.length>64||value.includes('%'))return null;let ip=value.trim().toLowerCase();if(ip.startsWith('::ffff:')&&isIP(ip.slice(7))===4)ip=ip.slice(7);const kind=isIP(ip);if(kind===4){const [a,b,c]=ip.split('.').map(Number);if(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===100&&b>=64&&b<=127||a===192&&b===0||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113)return null;return ip}if(kind===6){const normalized=new URL('http://['+ip+']/').hostname.slice(1,-1);if(/^[23]/.test(normalized)&&!normalized.startsWith('2001:db8:'))return normalized}return null}
export function requestIpInfo(req){const direct=publicIp(req.ip);if(direct)return{publicIp:direct,ipSource:'request-framework',ipAdvisory:true};const header=typeof req.get==='function'?req.get('x-forwarded-for'):null;if(typeof header==='string'&&header.length<=2048){const first=publicIp(header.split(',')[0]);if(first)return{publicIp:first,ipSource:'forwarded-header-unverified',ipAdvisory:true}}return{publicIp:null,ipSource:'unavailable',ipAdvisory:true}}
export async function recordSignIn({root,principal,identity,ipInfo,now=Date.now()}){
 const at=Number(identity.auth_time)*1000;if(!Number.isFinite(at)||at<=0||at>now+60000||identity.uid!==principal.actorUid)return false;
 const ip=publicIp(ipInfo?.publicIp),source=ip?['request-framework','forwarded-header-unverified'].includes(ipInfo?.ipSource)?ipInfo.ipSource:'unavailable':'unavailable';
 const id=createHash('sha256').update(JSON.stringify([principal.actorUid,at,principal.role,ip,source])).digest('hex'),cacheKey=root.path+'/'+id;
 if((seen.get(cacheKey)||0)>now)return true;
 const record={time:now,authTime:at,expiresAt:now+RETENTION,event:'authorized-session-observed',actorUid:principal.actorUid,email:String(principal.email).slice(0,254),role:principal.role,publicIp:ip,ipSource:source,ipAdvisory:true,provider:String(identity.firebase?.sign_in_provider||'unknown').slice(0,50)};
 try{const ref=root.collection('rdSignIns').doc(id);await root.firestore.runTransaction(async tx=>{const existing=await tx.get(ref);if(existing.exists)return;tx.set(ref,record);tx.set(root,{signInAuditEnabled:true},{merge:true})})}catch{console.warn('RouterDesk sign-in audit could not be saved');return false}
 if(seen.size>=1000)seen.delete(seen.keys().next().value);seen.set(cacheKey,now+300000);return true;
}
export async function signInHistory({root,body,now=Date.now()}){
 if(body.action!=='list'||Object.keys(body).some(k=>!['action','cursor'].includes(k)))throw Object.assign(Error('Use sign-in history list.'),{status:400});
 let query=root.collection('rdSignIns').where('time','>=',now-RETENTION).orderBy('time','desc').limit(21);
 if(body.cursor){if(!/^[a-f0-9]{64}$/.test(body.cursor))throw Object.assign(Error('Invalid history cursor.'),{status:400});const cursor=await root.collection('rdSignIns').doc(body.cursor).get();if(!cursor.exists||cursor.data().time<now-RETENTION)throw Object.assign(Error('History cursor expired. Refresh history.'),{status:400});query=query.startAfter(cursor)}
 const result=await query.get(),docs=result.docs.slice(0,20);
 return{status:200,data:{entries:docs.map(d=>{const v=d.data();return{id:d.id,time:v.time,authTime:v.authTime,email:v.email,role:v.role,publicIp:v.publicIp||null,ipSource:v.ipSource||'unavailable',provider:v.provider||'unknown'}}),nextCursor:result.docs.length>20?docs.at(-1).id:null,retentionDays:90,checkedAt:now,note:'First observed authorized session per account, authentication time, role and reported IP. Refreshing tokens and polling do not create new sign-ins. IPs are advisory: VPNs/proxies may show gateways and forwarded headers can be spoofed. Google password failures and events before this release are not available.'}};
}
