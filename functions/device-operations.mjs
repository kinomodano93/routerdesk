import {open,router} from './routeros.mjs';
import {deviceKey} from './maintenance.mjs';

const fail=(message,status=400)=>Object.assign(Error(message),{status});
const text=(value,length=100)=>typeof value==='string'?value.trim().slice(0,length):'';
const DAY=86400000;

export async function collectDeviceChanges({root,uid,key,device,cycle,fetcher}){
 if(cycle%15!==0||device.data().trackDeviceChanges!==true)return;
 const c=await open(device.data().credential,uid,{DEVICE_CREDENTIAL_KEY:key});
 const read=(path,body)=>router(c,path,fetcher,body||null,6000);
 const [resource,ports,profiles]=await Promise.allSettled([
  read('system/resource?.proplist=version'),
  read('interface/ethernet?.proplist=default-name,name,running,disabled'),
  read('ppp/profile?.proplist=.id,name,rate-limit,only-one')
 ]);
 const fields={};
 if(resource.status==='fulfilled'){
  const row=Array.isArray(resource.value)?resource.value[0]:resource.value;
  if(row?.version)fields.version=text(row.version);
 }
 if(profiles.status==='fulfilled'&&Array.isArray(profiles.value)&&profiles.value.length<=100){
  fields.profiles=profiles.value.map(p=>[text(p['.id']),text(p.name),text(p['rate-limit']),text(p['only-one'])]).sort();
 }
 if(ports.status==='fulfilled'&&Array.isArray(ports.value)&&ports.value.length<=100){
  fields.interfaces=ports.value.filter(p=>p['default-name']&&p.name).map(p=>[text(p['default-name']),text(p.name)]).sort();
  const port=device.data().networkOperations?.primary||device.data().opticalPolicy?.interfaceName;
  const row=ports.value.find(p=>p.name===port);
  if(row&&row.running==='true'&&row.disabled!=='true'){
   try{
    const result=await read('interface/ethernet/monitor',{numbers:row.name,once:''});
    const rate=(Array.isArray(result)?result[0]:result)?.rate;
    if(rate)fields['speed '+port]=text(rate);
   }catch{}
  }
 }
 if(!Object.keys(fields).length)return;
 const ref=device.ref.collection('deviceOperations').doc('changes');
 await root.firestore.runTransaction(async tx=>{
  const previous=(await tx.get(ref)).data()||{};
  if(previous.cycle>=cycle)return;
  const changes=Object.entries(fields).flatMap(([field,after])=>{
   const before=previous.fields?.[field];
   if(before===undefined||JSON.stringify(before)===JSON.stringify(after))return [];
   if(!Array.isArray(after))return [{field,before,after,time:cycle*60000}];
   const old=new Map(before.map(row=>[row[0],row.slice(1)]));
   const next=new Map(after.map(row=>[row[0],row.slice(1)]));
   return [...new Set([...old.keys(),...next.keys()])].flatMap(id=>{
    const was=old.get(id)||null,value=next.get(id)||null;
    return JSON.stringify(was)!==JSON.stringify(value)?[{field:field+' · '+id,before:was,after:value,time:cycle*60000}]:[];
   });
  });
  tx.set(ref,{cycle,fields:{...previous.fields,...fields},changes:[...changes,...(previous.changes||[])].slice(0,30)});
 });
}

export async function deviceOperations({root,devices,role,body,uid,key,fetcher,now=Date.now()}){
 const {action,deviceId}=body;
 if(typeof deviceId!=='string'||! /^[\w-]{1,128}$/.test(deviceId))throw fail('Select a router.');
 const device=await devices.doc(deviceId).get();
 if(!device.exists)throw fail('Router not found.',404);
 const plans=device.ref.collection('deviceOperations').doc('plan');
 if(action==='save'){
  if(role!=='owner')throw fail('Only owners can edit device plans.',403);
  if(typeof body.track!=='boolean'||!Array.isArray(body.services)||body.services.length>30||
   !['planned','upgraded','passed','failed'].includes(body.stage))throw fail('Check the service and rollout fields.');
  const services=body.services.map(row=>({name:text(row.name,80),vlan:text(row.vlan,20),uplink:text(row.uplink,128),pppoe:text(row.pppoe,80)}));
  if(services.some(row=>!row.name))throw fail('Enter a name for each service.');
  await root.firestore.runTransaction(async tx=>{
   if(!(await tx.get(device.ref)).exists)throw fail('Router not found.',404);
   tx.set(device.ref,{trackDeviceChanges:body.track},{merge:true});
   tx.set(plans,{services,batch:text(body.batch,60),version:text(body.version,60),stage:body.stage,updatedAt:now,notes:text(body.notes,500)});
  });
  return {status:200,data:{saved:true}};
 }
 if(!['get','bundle'].includes(action))throw fail('Unsupported operation.');
 const [plan,history,monitor,backupRows]=await Promise.all([
  plans.get(),device.ref.collection('deviceOperations').doc('changes').get(),
  root.collection('monitorStates').doc(deviceId).get(), 
  root.collection('backups').where('deviceId','==',deviceId).orderBy('createdAt','desc').limit(50)
   .select('createdAt','driveUploadedAt','verification').get()
 ]);
 const saved=history.data()||{},state=monitor.data()||{};
 const verified=backupRows.docs.map(doc=>doc.data()).filter(b=>b.verification?.drive?.status==='verified'&&
  Number.isFinite(b.driveUploadedAt)&&b.verification.checkedAt>=b.driveUploadedAt)
  .sort((a,b)=>b.verification.checkedAt-a.verification.checkedAt)[0];
 const data={name:device.data().name||deviceId,track:device.data().trackDeviceChanges===true,
  plan:plan.data()||null,changes:saved.changes||[],checkedAt:saved.cycle?saved.cycle*60000:null,
  version:saved.fields?.version||null,verifiedBackup:verified?{copiedAt:verified.driveUploadedAt,verifiedAt:verified.verification.checkedAt}:null,
  monitoring:{time:state.sampledAt||null,success:state.lastSuccessAt||null,status:!state.sampledAt?'Unknown':now-state.sampledAt>180000?'Stale':state.error?'Failed':'Reporting',
   pingLoss:Number.isFinite(state.ping?.loss)?state.ping.loss:null}};
 if(action==='get')return {status:200,data};
 if(!['owner','operator'].includes(role))throw fail('Only owners and operators can export support bundles.',403);
 const [alerts,optical,traffic]=await Promise.all([
  root.collection('alerts').where('firstSeen','>=',now-DAY).orderBy('firstSeen','desc').limit(300).get(),
  root.collection('opticalStates').doc(deviceId).get(),
  device.ref.collection('rdHourly').where('time','>=',now-DAY).orderBy('time','desc').limit(24).select('time','interfaces').get()
 ]);
 let logCategories=null;
 try{
  const creds=await open(device.data().credential,uid,{DEVICE_CREDENTIAL_KEY:key});
  const logs=await router(creds,'log?.proplist=topics',fetcher,null,6000);
  if(Array.isArray(logs)){
   logCategories={critical:0,error:0,warning:0};
   for(const row of logs.slice(-200)){
    const topics=String(row.topics||'').split(',');
    const severity=Object.keys(logCategories).find(level=>topics.includes(level));
    if(severity)logCategories[severity]++;
   }
  }
 }catch{}
 const sample=optical.data()?.latest;
 return {status:200,data:{generatedAt:now,recentLogSeverityCounts:logCategories,router:data.name,version:data.version,monitoring:data.monitoring,
  incidents:alerts.docs.map(doc=>doc.data()).filter(a=>a.deviceKey===deviceKey(device.data())).map(a=>({
   type:String(a.type||'').split(':')[0],severity:a.severity,status:a.status,start:a.firstSeen,end:a.resolvedAt??null
  })),alertsLimited:alerts.size===300,
  optics:sample?{time:sample.time,rx:sample.rxPowerDbm??null,tx:sample.txPowerDbm??null,signal:sample.signal||'unknown'}:null,
  traffic:traffic.docs.map(doc=>({time:doc.data().time,interfaceCount:(doc.data().interfaces||[]).length,
   interfaces:(doc.data().interfaces||[]).filter(row=>row.count>0&&Number.isFinite(row.rxSum)&&Number.isFinite(row.txSum))
    .map(row=>({port:text(row.name),averageRxMbps:row.rxSum/row.count,averageTxMbps:row.txSum/row.count}))}))}};
}
