import {createHash,randomUUID} from 'node:crypto';
import {assertRole} from './access.mjs';
export const DASHBOARD_LIMITS=Object.freeze({all:{count:2400},telemetry:{count:1800,lease:30},reads:{count:600,lease:20},writes:{count:60,lease:1},accounts:{count:10,lease:1},exports:{count:6,lease:1}});
export function dashboardRateCategory(path,body={}){
 if(['poll','traffic','sessions','resources','logs','latency','sfp'].includes(path))return'telemetry';
 if(path==='backups'&&['create','download','verify','save-drive','copy-device-file-drive','drive-record'].includes(body.action)||path==='config-changes'&&body.action==='check-now')return'exports';
 if(path==='connect'||path==='access'&&['grant','revoke'].includes(body.action)||path==='pppoe-accounts'&&['create','update','set-enabled','disconnect','reveal-password'].includes(body.action)||path==='devices'&&body.action==='delete'||path==='automation'&&['save','save-notification-channel','authorize-drive','disconnect-drive'].includes(body.action)||path==='work-connection'&&body.action==='configure')return'accounts';
 if(['save','reset','mark-read','acknowledge','sync','start-maintenance','end-maintenance','set-group','configure','configure-checks'].includes(body.action))return'writes';
 if(path==='access'&&body.action==='list'||['signin-history','api-usage'].includes(path)&&body.action==='list'||path==='work-connection'&&body.action==='status'||path==='automation'&&['notification-health','drive-setup'].includes(body.action)||path==='config-changes'&&['list','compare','check-status'].includes(body.action))return'reads';
 try{assertRole('viewer',path,body);return'reads'}catch{return'writes'}
}
const unavailable=()=>Object.assign(Error('Request protection is temporarily unavailable. Try again shortly.'),{status:503,code:'request-protection-unavailable',retryAfter:5});
export function createDashboardRateLimiter(limits=DASHBOARD_LIMITS){
 const cache=new Map(),pending=new Map(),reportedThrottles=new Set(),instance=randomUUID();
 return async function consume({root,actorUid,path,body={},actorEmail=null,actorRole=null,now=Date.now()}){
  if(typeof actorUid!=='string'||!actorUid||actorUid.length>128||!Number.isFinite(now)||now<0)throw unavailable();
  const category=dashboardRateCategory(path,body),policy=limits[category],window=Math.floor(now/60000),resetAt=(window+1)*60000,actorHash=createHash('sha256').update(actorUid).digest('hex'),key=[root.path,actorHash,window,category].join('|');
  const limited=(bucket)=>Object.assign(Error('Dashboard '+(bucket==='all'?'request':bucket)+' limit reached. Try again in '+Math.max(1,Math.ceil((resetAt-now)/1000))+' seconds.'),{status:429,code:'dashboard-rate-limit',category,limitedBucket:bucket,retryAfter:Math.max(1,Math.ceil((resetAt-now)/1000)),resetAt,limit:limits[bucket].count});
  const metadata={actorHash,window,category,email:typeof actorEmail==='string'?actorEmail.slice(0,254):null,role:['owner','operator','viewer'].includes(actorRole)?actorRole:null,expiresAt:resetAt+2*3600000};
  while(true){const local=cache.get(key);if(local?.remaining>0){local.remaining--;local.accepted++;if(local.accepted%10===0||local.remaining===0){const checkpoint=local.accepted;try{const ref=root.collection('apiUsage').doc(local.shard);await root.firestore.runTransaction(async tx=>{const old=await tx.get(ref);if((old.data()?.accepted||0)<checkpoint)tx.set(ref,{...metadata,accepted:checkpoint})})}catch{}}return{category,resetAt}}
   let reservation=pending.get(key);
   if(!reservation){reservation=(async()=>{let granted;try{const collection=root.collection('apiRateLimits'),allRef=collection.doc(actorHash+'_'+window+'_all'),bucketRef=collection.doc(actorHash+'_'+window+'_'+category);granted=await root.firestore.runTransaction(async tx=>{const [a,b]=await Promise.all([tx.get(allRef),tx.get(bucketRef)]),used=a.data()?.used||0,bucketUsed=b.data()?.used||0;if(!Number.isSafeInteger(used)||used<0||!Number.isSafeInteger(bucketUsed)||bucketUsed<0)throw unavailable();const allRemaining=limits.all.count-used,bucketRemaining=policy.count-bucketUsed;if(allRemaining<=0)throw limited('all');if(bucketRemaining<=0)throw limited(category);const count=Math.min(policy.lease,allRemaining,bucketRemaining),expiresAt=resetAt+2*3600000;tx.set(allRef,{...metadata,category:'all',used:used+count,expiresAt});tx.set(bucketRef,{...metadata,used:bucketUsed+count,expiresAt});return count})}catch(error){if(error.code==='dashboard-rate-limit'){if(!reportedThrottles.has(key)){if(reportedThrottles.size>=1000)reportedThrottles.delete(reportedThrottles.values().next().value);reportedThrottles.add(key);try{await root.collection('apiThrottles').doc(actorHash+'_'+window+'_'+category+'_'+instance).set({...metadata,time:now,limitedBucket:error.limitedBucket})}catch{}}throw error}throw unavailable()}
    if(cache.size>=2000)cache.delete(cache.keys().next().value);cache.set(key,{remaining:granted,accepted:0,shard:randomUUID()});
   })();pending.set(key,reservation);reservation.finally(()=>{if(pending.get(key)===reservation)pending.delete(key)}).catch(()=>{});
   }
   await reservation;
  }
 };
}
export const consumeDashboardRate=createDashboardRateLimiter();
