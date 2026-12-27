import {deviceKey} from './maintenance.mjs';

const fresh=(time,now,age=180000)=>Number.isFinite(time)&&time<=now&&now-time<age;
const label=(time,now,age)=>!Number.isFinite(time)?'Unknown':fresh(time,now,age)?'Current':'Stale';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const DAY=86400000;

export function downstreamLinks(core,links){
 const reached=new Set([core]);
 for(const id of reached)for(const link of links)if(link.from===id)reached.add(link.to);
 reached.delete(core);
 return reached;
}

export async function outageNotificationContext(root,record,now){
 const [inventory,map,states]=await Promise.all([
  root.collection('devices').limit(50).select('name','host','port').get(),
  root.collection('settings').doc('networkMap').get(),
  root.collection('monitorStates').limit(50).select('sampledAt','lastPppAt','sessions','pppTruncated').get()
 ]);
 const router=inventory.docs.find(d=>deviceKey(d.data())===record.deviceKey);
 if(!router)return '';
 const stateById=new Map(states.docs.map(d=>[d.id,d.data()]));
 const affected=downstreamLinks(router.id,map.data()?.links||[]);
 const names=inventory.docs.filter(d=>affected.has(d.id)).map(d=>String(d.data().name||d.id).slice(0,80));
 const s=stateById.get(router.id);
 const count=Number.isFinite(s?.lastPppAt)&&s.lastPppAt===s.sampledAt&&Array.isArray(s.sessions)
  ?(s.pppTruncated?'At least ':'')+s.sessions.length+' at '+new Date(s.lastPppAt).toISOString(): 'Unknown';
 return '\nPPPoE sessions on this router: '+count+
  (names.length?'\nPotentially affected mapped routers (alternate paths unverified): '+names.slice(0,8).join(', ')+(names.length>8?' and more':''):'')+
  '\nIncident timeline: https://swiftstream-portal-routerdesk.web.app/incident-timeline';
}

export async function operationsReadiness({root,devices,body,now=Date.now()}){
 if(body.action==='coverage'){
  const [inventory,topology]=await Promise.all([devices.limit(50).get(),root.collection('settings').doc('networkMap').get()]);
  const rows=await Promise.all(inventory.docs.map(async doc=>{
   const [monitor,ops,optics]=await Promise.all([
    root.collection('monitorStates').doc(doc.id).get(),root.collection('networkOperationsState').doc(doc.id).get(),
    root.collection('opticalStates').doc(doc.id).get()
   ]);
   const d=doc.data(),s=monitor.data(),o=ops.data(),sample=optics.data()?.latest;
   const row=(time,error,age)=>({time:time??null,status:fresh(time,now,age)&&error?'Failed':label(time,now,age)});
   const links=(topology.data()?.links||[]).filter(link=>link.from===doc.id).map(link=>{
    const port=s?.counters?.find(i=>i.name===link.port);
    return {port:link.port||'Unspecified',status:!port||s?.interfaceError||s?.error?'Unknown':
     !fresh(s.sampledAt,now)?'Stale':port.disabled===true?'Disabled':port.running===true?'Up':port.running===false?'Down':'Unknown'};
   });
   return {id:doc.id,name:d.name||doc.id,router:row(s?.sampledAt,s?.error),pppoe:row(s?.lastPppAt,s?.pppoeError,180000),
    service:d.networkOperations?.enabled?row(o?.time,Object.values(o?.checks||{}).some(check=>check.active),600000):{status:'Disabled',time:null},
    optical:d.opticalPolicy&&d.opticalPolicy.enabled!==false?row(sample?.interfaceName===d.opticalPolicy.interfaceName?sample.time:null,sample?.status==='unavailable',180000):{status:'Disabled',time:null},links};
  }));
  return {status:200,data:{rows,limited:inventory.size===50}};
 }
 if(!['backup','failover'].includes(body.action)||typeof body.deviceId!=='string'||! /^[\w-]{1,128}$/.test(body.deviceId))throw fail('Choose a router and report.');
 const device=await devices.doc(body.deviceId).get();
 if(!device.exists)throw fail('Router not found.',404);
 if(body.action==='backup'){
  const [rows,settings]=await Promise.all([
   root.collection('backups').where('deviceId','==',device.id).orderBy('createdAt','desc').limit(100)
    .select('driveFileId','driveUploadedAt','verification').get(),
   root.collection('settings').doc('automation').get()
  ]);
  const copies=rows.docs.map(d=>d.data()).filter(d=>d.driveFileId).sort((a,b)=>(b.driveUploadedAt||0)-(a.driveUploadedAt||0));
  const copy=copies[0],verified=copy?.verification?.drive?.status==='verified'&&Number.isFinite(copy.verification.checkedAt)&&copy.verification.checkedAt>=copy.driveUploadedAt;
  const age=(settings.data()?.config?.backups?.intervalHours||24)*3600000;
  const status=!copy?'No Drive copy found':!verified?'Verification needed':!fresh(copy.verification.checkedAt,now,age)||
   !fresh(copy.driveUploadedAt,now,age)?'Recheck needed':'Recent copy verified';
  return {status:200,data:{status,uploadedAt:copy?.driveUploadedAt||null,verifiedAt:verified?copy.verification.checkedAt:null,limited:rows.size===100}};
 }
 const {start,end}=body;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||end<=start||end>now||end-start>DAY)throw fail('Choose a completed test window of up to 24 hours.');
 const [events,samples]=await Promise.all([
  root.collection('networkOperationsSamples').where('deviceId','==',device.id).where('time','>=',start)
   .where('time','<',end+1).orderBy('time','desc').limit(289).select('time','events').get(),
  device.ref.collection('rdHistory').where('time','>=',start-900000).where('time','<',end+1)
   .orderBy('time','asc').limit(1460).select('time','pppoeSessionCount').get()
 ]);
 const counts=samples.docs.map(d=>d.data()).filter(s=>Number.isSafeInteger(s.pppoeSessionCount));
 const baseline=counts.findLast(s=>s.time<start);
 const observed=counts.filter(s=>s.time>=start);
 const last=observed.at(-1);
 return {status:200,data:{events:events.docs.flatMap(d=>(d.data().events||[]).map(event=>({time:d.data().time,event}))).sort((a,b)=>a.time-b.time),
  baseline:baseline||null,last:last||null,lowest:observed.length?Math.min(...observed.map(s=>s.pppoeSessionCount)):null}};
}
