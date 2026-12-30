const MINUTE=60000, DAY=1440*MINUTE;

export function validateSubscriberGroups(groups){
 const validText=(value,max)=>typeof value==='string'&&value.trim()===value&&value.length>0&&value.length<=max&&!/[\x00-\x1f\x7f]/.test(value);
 if(!Array.isArray(groups)||groups.length>30||groups.some(row=>!row||!validText(row.name,80)||!validText(row.port,128)||
  !Array.isArray(row.users)||row.users.length>200||row.users.some(user=>!validText(user,128)))||
  new Set(groups.map(row=>row.name)).size!==groups.length)
  throw Object.assign(Error('Enter up to 30 unique group names, an uplink for each, and up to 200 PPPoE usernames per group.'),{status:400});
 return groups.map(({name,port,users})=>({name,port,users:[...new Set(users)]}));
}

export function reviewFailover(observations){
 const ordered=[...observations].sort((a,b)=>a.time-b.time);
 const changed=row=>row.events?.find(event=>event.startsWith('Active IPv4 default gateway changed'));
 const loss=row=>row?.services?.upstream;
 return ordered.flatMap((row,index)=>{
  const change=changed(row);
  if(!change)return [];
  const before=ordered[index-1],previousLoss=before?.time===row.time-5*MINUTE?loss(before):null;
  const probes=[row];
  for(let i=index+1;i<ordered.length&&ordered[i].time<=row.time+30*MINUTE&&!changed(ordered[i]);i++)probes.push(ordered[i]);
  const success=probes.find(probe=>Number.isFinite(loss(probe))&&loss(probe)<100);
  const failed=previousLoss===100||probes.some(probe=>probe.time<=(success?.time??Infinity)&&loss(probe)===100);
  return [{time:row.time,change,firstReplyAt:success?.time??null,
   status:success?(failed?'Recovery observed':'Reachable after change'):failed?'Recovery not observed':'No probe result',
   observedDelayMinutes:success&&failed?(success.time-row.time)/MINUTE:null}];
 }).reverse();
}

export function summarizeNetworkIncidents({events,outages,groups}){
 const disconnects=events.flatMap(row=>(row.events||[]).filter(e=>e.type==='disconnected'));
 const links=events.flatMap(row=>row.linkEvents||[]).filter(event=>event.to==='down');
 const counts=new Map();
 for(const {name,time} of links){
  const entry=counts.get(name)||{port:name,count:0,last:null};
  entry.count++;
  entry.last=Math.max(entry.last??time,time);
  counts.set(name,entry);
 }
 const impact=links.flatMap(({name,time})=>groups.filter(group=>group.port===name).map(group=>{
  const users=new Set(group.users);
  const observed=new Set(disconnects.filter(e=>e.time>=time&&e.time<=time+5*MINUTE&&users.has(e.username)).map(e=>e.username));
  return {time,port:name,group:group.name,mappedUsers:users.size,observedDisconnects:observed.size};
 })).sort((a,b)=>b.time-a.time).slice(0,100);
 const routerOutages=new Map();
 for(const outage of outages){
  const entry=routerOutages.get(outage.type)||{type:outage.type,count:0,last:null};
  entry.count++;
  entry.last=Math.max(entry.last??outage.start,outage.start);
  routerOutages.set(outage.type,entry);
 }
 return {impact,linkFlaps:[...counts.values()].sort((a,b)=>b.count-a.count),routerOutages:[...routerOutages.values()]};
}

export async function networkEventReplay({root,device,body,now=Date.now()}){
 const {start,end,port}=body;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<now-7*DAY||end>now||end<=start||end-start>DAY||
  typeof port!=='string'||!port.trim()||port.length>128||/[\x00-\x1f\x7f]/.test(port))
  throw Object.assign(Error('Choose an interface and a completed window of up to 24 hours within the last seven days.'),{status:400});
 const history=name=>device.ref.collection(name).where('time','>=',start).where('time','<',end+1).orderBy('time','asc').limit(1500);
 const days=Array.from({length:Math.floor(end/DAY)-Math.floor(start/DAY)+1},(_,i)=>Math.floor(start/DAY)+i);
 const [minutes,events,...optics]=await Promise.all([
  history('rdHistory').select('time','interfaces','ping').get(),
  history('rdEvents').select('time','events','linkEvents').get(),
  ...days.map(day=>root.collection('opticalDays').doc(device.id+'_'+day).get())
 ]);
 const points=minutes.docs.map(doc=>{
  const row=doc.data(),rate=row.interfaces?.find(item=>item.name===port);
  return {time:row.time,kind:'Telemetry',rx:rate?.rx??null,tx:rate?.tx??null,latency:row.ping?.avg??null,loss:row.ping?.loss??null};
 });
 for(const doc of optics)for(const point of Object.values(doc.data()?.samples||{})){
  if(point.time>=start&&point.time<=end&&point.interfaceName===port)
   points.push({time:point.time,kind:'Optical',rxPower:point.rxPowerDbm??null,txPower:point.txPowerDbm??null,status:point.status});
 }
 for(const doc of events.docs){
  const row=doc.data(),disconnects=(row.events||[]).filter(e=>e.type==='disconnected').length;
  if(disconnects)points.push({time:row.time,kind:'PPPoE',disconnects});
  for(const link of row.linkEvents||[])if(link.name===port)
   points.push({time:link.time,kind:'Link',status:link.from+' → '+link.to});
 }
 return {start,end,points:points.sort((a,b)=>a.time-b.time),limited:minutes.size===1500||events.size===1500};
}
