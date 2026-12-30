import {networkEventReplay,reviewFailover,summarizeNetworkIncidents,validateSubscriberGroups} from './network-event-review.mjs';
import {open,router,summarizePing} from './routeros.mjs';

const MINUTE=60000,HOUR=60*MINUTE,WEEK=168*HOUR;
const validId=value=>typeof value==='string'&&/^[\w-]{1,128}$/.test(value);
const ipv4=value=>typeof value==='string'&&/^\d{1,3}(\.\d{1,3}){3}$/.test(value)&&value.split('.').every(x=>+x<=255);
const ipNumber=value=>value.split('.').reduce((total,part)=>total*256+Number(part),0);
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const finite=value=>value!==null&&value!==''&&value!==undefined&&Number.isFinite(Number(value))?Number(value):null;

export function poolCapacity(pools,leases){
 return pools.slice(0,100).map(pool=>{
  const ranges=String(pool.ranges||'').split(',').map(range=>range.trim().split('-'));
  const intervals=ranges.map(([start,end=start])=>ipv4(start)&&ipv4(end)&&ipNumber(start)<=ipNumber(end)?[ipNumber(start),ipNumber(end)]:null);
  if(intervals.some(range=>!range))return {name:String(pool.name||''),total:null,used:null};
  intervals.sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for(const [start,end] of intervals){
   const last=merged.at(-1);
   if(last&&start<=last[1]+1)last[1]=Math.max(last[1],end);
   else merged.push([start,end]);
  }
  const total=merged.reduce((n,[start,end])=>n+end-start+1,0);
  const used=new Set(leases.filter(row=>row.pool===pool.name&&ipv4(row.address)).map(row=>ipNumber(row.address))
   .filter(ip=>merged.some(([start,end])=>ip>=start&&ip<=end))).size;
  return {name:String(pool.name||''),total,used,available:total-used,chained:!!pool['next-pool']&&pool['next-pool']!=='none'};
 });
}

export async function collectNetworkOperations({root,uid,key,device,cycle,config,fetcher}){
 const policy=device.data().networkOperations;
 if(!policy?.enabled||cycle%5!==0)return;
 const time=cycle*MINUTE,ref=root.collection('networkOperationsState').doc(device.id);
 const check=async operation=>{try{return await operation()}catch{return null}};
 const creds=await check(()=>open(device.data().credential,uid,{DEVICE_CREDENTIAL_KEY:key}));
 const run=(path,body=null)=>router(creds,path,fetcher,body,7000);
 const ping=async address=>address?check(async()=>summarizePing(await run('tool/ping',{address,count:'3',interval:'500ms'}))):null;
 const target=config.pingTarget||'8.8.8.8';
 const [gateway,upstream,dns,routes,ports]=creds?await Promise.all([
  ping(policy.gateway),ping(target),
  check(async()=>{
   const response=await run('tool/fetch',{url:'https://cloudflare-dns.com/dns-query?name=example.com&type=A',
    'http-header-field':'accept:application/dns-json',output:'user','check-certificate':'yes'});
   const reply=Array.isArray(response)?response[0]:response;
   if(typeof reply?.data!=='string')return null;
   const result=JSON.parse(reply.data);
   return result.Status===0&&Array.isArray(result.Answer)&&result.Answer.some(answer=>answer.type===1);
  }),
  check(()=>run('ip/route/print',{'.query':['dst-address=0.0.0.0/0'],'.proplist':'dst-address,active,routing-table,immediate-gw,gateway'})),
  check(()=>run('interface/ethernet/print',{stats:'','.proplist':'name,running,disabled,rx-fcs-error,rx-error,tx-error,rx-drop,tx-drop,link-downs,rx-byte,tx-byte'}))
 ]):[null,null,null,null,null];
 const optical=(await root.collection('opticalStates').doc(device.id).get()).data()?.latest;
 const port=name=>{
  const row=Array.isArray(ports)?ports.find(item=>item.name===name):null;
  if(!row)return null;
  return {state:row.disabled===true||row.disabled==='true'?'disabled':row.running===true||row.running==='true'?'up':
   row.running===false||row.running==='false'?'down':'unknown',
   rxBytes:finite(row['rx-byte']),txBytes:finite(row['tx-byte']),fcs:finite(row['rx-fcs-error']),
   rxErrors:finite(row['rx-error']),txErrors:finite(row['tx-error']),rxDrops:finite(row['rx-drop']),
   txDrops:finite(row['tx-drop']),flaps:finite(row['link-downs'])};
 };
 const primary=port(policy.primary),backup=port(policy.backup);
 const services={gateway:gateway?.loss??null,upstream:upstream?.loss??null,dns,upstreamRtt:upstream?.avg??null,gatewayRtt:gateway?.avg??null};
 const health={gateway:gateway?gateway.loss===100:null,upstream:upstream?upstream.loss===100:null,dns:dns===null?null:!dns};
 await root.firestore.runTransaction(async tx=>{
  const [state,current]=await Promise.all([tx.get(ref),tx.get(device.ref)]);
  const prior=state.data();
  if(prior?.time>=time||current.data()?.networkOperations?.revision!==policy.revision)return;
  const same=prior?.revision===policy.revision;
  const previous=same?prior:null,adjacent=previous?.time===time-5*MINUTE;
  const inc=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&a>=b?a-b:null;
  const errors=Object.fromEntries(['fcs','rxErrors','txErrors','rxDrops','txDrops','flaps'].map(field=>
   [field,adjacent?inc(primary?.[field],previous.primary?.[field]):null]));
  const events=[];
  const gateways=Array.isArray(routes)?[...new Set(routes.filter(row=>row['dst-address']==='0.0.0.0/0'&&
    (row.active===true||row.active==='true')&&(!row['routing-table']||row['routing-table']==='main'))
    .map(row=>String(row['immediate-gw']||row.gateway||'').slice(0,128)).filter(Boolean))].sort().slice(0,16):null;
  if(adjacent&&gateways&&previous.gateways&&JSON.stringify(gateways)!==JSON.stringify(previous.gateways)){
   events.push('Active IPv4 default gateway changed · '+(previous.gateways.join(', ')||'None')+' → '+(gateways.join(', ')||'None'));
  }
  if(adjacent&&['up','down'].includes(primary?.state)&&['up','down'].includes(previous.primary?.state)&&primary.state!==previous.primary.state)
   events.push(primary.state==='down'?'Primary reported down':'Primary reported up');
  const backupTraffic=adjacent&&backup?.state==='up'&&
   (inc(backup.rxBytes,previous.backup?.rxBytes)>0||inc(backup.txBytes,previous.backup?.txBytes)>0);
  const backupObserved=primary?.state==='down'&&(backupTraffic||previous?.backupObserved===true);
  if(primary?.state==='down'&&backupTraffic&&!previous?.backupObserved)events.push('Backup interface observed carrying traffic while primary was down');
  const checks={};
  for(const [name,failed] of Object.entries(health)){
   const old=previous?.checks?.[name]||{},streak=failed===true?(adjacent?old.streak||0:0)+1:0;
   const active=failed===false?false:old.active===true||streak>=3;
   const notified=old.notified===true;
   checks[name]={streak,active,notified};
   const d=device.data(),m=d.maintenance;
   if(!config.notifications?.telegram&&!config.notifications?.email||m&&time>=m.startedAt&&time<m.until)continue;
   if(failed===true&&active&&!notified||failed===false&&notified){
    checks[name].notified=active;
    tx.set(root.collection('notificationOutbox').doc('service_'+device.id+'_'+name+'_'+cycle),{
     status:'pending',createdAt:time,nextAttemptAt:time,attempts:0,expiresAt:time+30*86400000,
     targetChannels:['telegram','email'].filter(channel=>config.notifications[channel]),
     event:{deviceId:device.id,type:'service-check',deviceName:d.name,deviceKey:JSON.stringify([d.host,Number(d.port||443)]),endpoint:d.host+':'+d.port,
      severity:'critical',status:active?'active':'resolved',time,title:'Service check '+(active?'failed':'recovered'),
      message:name+' · '+(active?'Three or more consecutive checks failed.':'A successful check was recorded.')}
    });
   }
  }
  const sample={time,revision:policy.revision,port:policy.primary,services,errors,events,
   rxPowerDbm:optical?.interfaceName===policy.primary&&Math.abs(time-optical.time)<=5*MINUTE&&optical.status==='reported'?optical.rxPowerDbm:null};
  tx.set(ref,{time,revision:policy.revision,checks,primary,backup,backupObserved,gateways});
  tx.set(root.collection('networkOperationsSamples').doc(device.id+'_'+cycle),{...sample,deviceId:device.id,expiresAt:time+2*WEEK});
 });
}

export async function networkOperations({root,devices,uid,key,role,body,fetcher}){
 const {action,deviceId}=body;
 if(!validId(deviceId))throw fail('Select a saved router.');
 const device=await devices.doc(deviceId).get();
 if(!device.exists)throw fail('Router not found.',404);
 const settings=device.data().networkOperations||null;
 if(action==='replay')return {status:200,data:await networkEventReplay({root,device,body})};
 if(action==='save-subscriber-groups'){
  if(role!=='owner')throw fail('Only the owner can configure subscriber groups.',403);
  const groups=validateSubscriberGroups(body.groups);
  await device.ref.update({uplinkSubscriberGroups:groups});
  return {status:200,data:{saved:true}};
 }
 if(action==='save'){
  if(role!=='owner')throw fail('Only the owner can configure network operations.',403);
  const {enabled,gateway,primary,backup,capacity,threshold}=body;
  const port=value=>typeof value==='string'&&value.length<=128&&!/[\x00-\x1f\x7f]/.test(value);
  if(typeof enabled!=='boolean'||gateway!==''&&!ipv4(gateway)||!port(primary)||!port(backup)||primary&&primary===backup||
    !Number.isFinite(capacity)||capacity<0||capacity>1000000||!Number.isFinite(threshold)||threshold<1||threshold>100)
   throw fail('Enter a valid IPv4 gateway, distinct interface names, capacity and threshold.');
  const policy={enabled,gateway,primary,backup,capacity,threshold,revision:Date.now()};
  await root.firestore.runTransaction(async tx=>{
   if(!(await tx.get(device.ref)).exists)throw fail('Router not found.',404);
   tx.set(device.ref,{networkOperations:policy},{merge:true});
  });
  return {status:200,data:{settings:policy}};
 }
 if(action==='pools'){
  if(!['owner','operator'].includes(role))throw fail('Only owners and operators can refresh address pools.',403);
  const creds=await open(device.data().credential,uid,{DEVICE_CREDENTIAL_KEY:key});
  const [pools,leases,profiles]=await Promise.all([
   router(creds,'ip/pool?.proplist=name,ranges,next-pool',fetcher,null,8000),
   router(creds,'ip/pool/used?.proplist=pool,address',fetcher,null,8000),
   router(creds,'ppp/profile?.proplist=remote-address',fetcher,null,8000)
  ]);
  if(![pools,leases,profiles].every(Array.isArray))throw fail('RouterOS did not return pool information.',502);
  const named=new Set(profiles.map(row=>row['remote-address']));
  return {status:200,data:{pools:poolCapacity(pools.filter(pool=>named.has(pool.name)),leases),time:Date.now()}};
 }
 if(action!=='get')throw fail('Unsupported network operations action.');
 const end=Math.floor(Date.now()/HOUR)*HOUR,start=end-WEEK;
 const [samples,history,alerts,automation,linkEvents]=await Promise.all([
  root.collection('networkOperationsSamples').where('deviceId','==',deviceId)
   .where('time','>=',start).orderBy('time','desc').limit(2040).get(),
  device.ref.collection('rdHourly').where('time','>=',start).where('time','<',end).orderBy('time','desc').limit(168)
   .select('time','interfaces','lossCount','lossSum').get(),
  root.collection('alerts').where('firstSeen','>=',start).orderBy('firstSeen','desc').limit(500).get(),
  root.collection('settings').doc('automation').get(),
  device.ref.collection('rdEvents').where('time','>=',start).where('time','<',end).orderBy('time','desc')
   .limit(2016).select('time','events','linkEvents').get()
 ]);
 const observations=samples.docs.map(d=>d.data()).filter(row=>row.revision===settings?.revision);
 const hours=history.docs.map(doc=>{
  const row=doc.data(),port=(row.interfaces||[]).find(item=>item.name===settings?.primary);
  return {time:row.time,rx:port?.count>0?port.rxSum/port.count:null,tx:port?.count>0?port.txSum/port.count:null,
   lossCount:row.lossCount||0,lossSum:row.lossSum||0};
 });
 const d=device.data();
 const outages=alerts.docs.map(doc=>doc.data()).filter(a=>a.firstSeen<end&&['connection','stale'].includes(a.type)&&
   (a.deviceId===deviceId||a.endpoint===d.host+':'+d.port)).map(a=>({type:a.type,title:String(a.title||'Outage').slice(0,128),
    start:a.firstSeen,end:a.status==='resolved'&&Number.isFinite(a.resolvedAt)&&a.resolvedAt<end?a.resolvedAt:null}));
 const groups=d.uplinkSubscriberGroups||[];
 const incidentReview=summarizeNetworkIncidents({events:linkEvents.docs.map(doc=>doc.data()),outages,groups});
 return {status:200,data:{settings,start,end,observations,hours,outages,incidentReview,
  failover:reviewFailover(observations).slice(0,100),subscriberGroups:role==='owner'?groups:groups.map(({name,port})=>({name,port})),
  limited:alerts.size===500||linkEvents.size===2016,
  backgroundEnabled:automation.data()?.config?.monitorEnabled===true}};
}
