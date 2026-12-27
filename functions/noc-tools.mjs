import {suppressedUntil,maintenanceWindows} from './maintenance.mjs';

const fail=(message,status=400)=>Object.assign(Error(message),{status});
const validId=value=>typeof value==='string'&&/^[\w-]{1,128}$/.test(value);
const eligible=alert=>alert?.status==='active'&&alert.severity==='critical'&&!alert.acknowledgedAt;

export async function escalationStillNeeded(root,event){
 const [alert,handoff,policy]=await Promise.all([
  root.collection('alerts').doc(event.alertId).get(),
  root.collection('incidentHandoffs').doc(event.alertId).get(),
  root.collection('settings').doc('nocEscalation').get()
 ]);
 return policy.data()?.enabled===true&&eligible(alert.data())&&!handoff.data()?.investigation;
}

export async function queueNocEscalations(root,config,now){
 if(!config.notifications?.telegram)return;
 const policy=(await root.collection('settings').doc('nocEscalation').get()).data();
 if(!policy?.enabled)return;
 const [alerts,windows]=await Promise.all([
  root.collection('alerts').where('status','==','active').limit(500).get(),maintenanceWindows(root)
 ]);
 let queued=0;
 for(const doc of alerts.docs){
  if(queued>=5)break;
  const a=doc.data(),ref=root.collection('notificationOutbox').doc('escalation_'+doc.id);
  if(!eligible(a)||!Number.isFinite(a.firstSeen)||now-Math.max(a.firstSeen,policy.enabledAt||0)<policy.minutes*60000||
   suppressedUntil(a,windows,now)||windows.some(w=>w.key===a.deviceKey&&w.maintenance?.until>now))continue;
  if((await ref.get()).exists)continue;
  const event={alertId:doc.id,type:'noc-escalation',deviceKey:a.deviceKey||null,deviceName:a.deviceName||'Router',
   endpoint:a.endpoint||'',title:'Unacknowledged critical incident',message:(a.title||'Critical alert')+
   '\nhttps://swiftstream-portal-routerdesk.web.app/incident-timeline',severity:'critical',status:'active',time:now};
  if(!await escalationStillNeeded(root,event))continue;
  try{
   await ref.create({event,status:'pending',createdAt:now,nextAttemptAt:now,attempts:0,expiresAt:now+30*86400000,targetChannels:['telegram']});
   queued++;
  }catch(error){if(error.code!==6&&error.code!=='already-exists')throw error}
 }
}

export async function nocTools({root,devices,role,actorEmail,actorUid,body,now=Date.now()}){
 const {action}=body;
 if(action==='escalation-get'||action==='escalation-save'){
  if(role!=='owner')throw fail('Only the owner can manage escalation.',403);
  const ref=root.collection('settings').doc('nocEscalation');
  const old=(await ref.get()).data();
  if(action==='escalation-save'){
   if(typeof body.enabled!=='boolean'||!Number.isInteger(body.minutes)||body.minutes<5||body.minutes>1440)
    throw fail('Choose an escalation delay of 5–1440 minutes.');
   const value={enabled:body.enabled,minutes:body.minutes,enabledAt:old?.enabled?old.enabledAt||now:now};
   await ref.set(value);
   return {status:200,data:value};
  }
  return {status:200,data:old||{enabled:false,minutes:30}};
 }
 if(action==='snapshot'){
  const [inventory,alerts,states,optics]=await Promise.all([
   devices.limit(50).select('name','host','port','maintenance','lastMaintenance').get(),
   root.collection('alerts').where('status','==','active').limit(100).get(),
   root.collection('monitorStates').limit(50).select('sampledAt','lastSuccessAt','error').get(),
   root.collection('opticalStates').limit(50).select('latest').get()
  ]);
  const monitors=new Map(states.docs.map(d=>[d.id,d.data()]));
  const optical=new Map(optics.docs.map(d=>[d.id,d.data().latest]));
  return {status:200,data:{checkedAt:now,limited:inventory.size===50||alerts.size===100,
   routers:inventory.docs.map(doc=>{
    const d=doc.data(),s=monitors.get(doc.id),m=d.maintenance||d.lastMaintenance;
    const end=m?.endedAt||m?.until;
    const sample=optical.get(doc.id);
    return {id:doc.id,name:d.name||doc.id,time:s?.sampledAt??null,
     status:!s?.sampledAt?'Unknown':now-s.sampledAt>180000?'Stale':s.error?'Check failed':'Reporting',
     maintenance:Number.isFinite(end)&&end>=now-86400000?{end,active:end>now,
      recovered:Number.isFinite(s?.lastSuccessAt)&&s.lastSuccessAt>=end,recoveredAt:s?.lastSuccessAt>=end?s.lastSuccessAt:null}:null,
     optics:sample?{port:sample.interfaceName,time:sample.time,rx:sample.rxPowerDbm??null,tx:sample.txPowerDbm??null,signal:sample.signal||'unknown'}:null};
   }),
   alerts:alerts.docs.map(doc=>{const a=doc.data();return {title:a.title||'Incident',name:a.deviceName||'Router',
    time:a.firstSeen??null,severity:a.severity||'warning'}})}};
 }
 if(!['drills','record-drill'].includes(action)||!validId(body.deviceId))throw fail('Select a saved router.');
 const device=await devices.doc(body.deviceId).get();
 if(!device.exists)throw fail('Router not found.',404);
 const drills=device.ref.collection('restoreDrills');
 if(action==='record-drill'){
  if(!['owner','operator'].includes(role))throw fail('Only owners and operators can log restore drills.',403);
  const {backupId,outcome,testedAt,requestId}=body;
  const spare=typeof body.spare==='string'?body.spare.trim():'';
  const notes=typeof body.notes==='string'?body.notes.trim():'';
  if(!validId(backupId)||!validId(requestId)||!spare||spare.length>100||notes.length>500||
   !['passed','failed','partial'].includes(outcome)||!Number.isSafeInteger(testedAt)||testedAt<=0||testedAt>now)
   throw fail('Choose a backup, spare router, outcome and past test date.');
  const b=(await root.collection('backups').doc(backupId).get()).data();
  if(!b||b.deviceId!==device.id)throw fail('Backup not found for this router.',404);
  try{await drills.doc(requestId).create({backupId,backupName:b.filename||backupId,spare,outcome,testedAt,notes,
   actor:actorEmail||actorUid||role,recordedAt:now})}catch(error){if(error.code!==6&&error.code!=='already-exists')throw error}
 }
 const [rows,backups]=await Promise.all([drills.orderBy('testedAt','desc').limit(30).get(),
  root.collection('backups').where('deviceId','==',device.id).orderBy('createdAt','desc').limit(20).select('filename','createdAt').get()]);
 return {status:200,data:{drills:rows.docs.map(doc=>doc.data()),backups:backups.docs.map(doc=>({id:doc.id,...doc.data()}))}};
}
