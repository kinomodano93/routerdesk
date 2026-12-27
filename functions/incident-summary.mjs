const SAMPLE_WINDOW=15*60000;
const relatedType=type=>/^(interfaces$|critical-interface:|pppoe|session-drop$|latency$|packet-loss$|ping-check$|optical)/.test(type);

export async function summarizeIncidents({root,records,events,range,now,filterType,filterStatus,showConfiguration}){
  if(!['all','outage'].includes(filterType))return [];
  const outbreaks=records.filter(({alert})=>['connection','stale'].includes(alert.type))
    .sort((a,b)=>a.alert.firstSeen-b.alert.firstSeen);
  const groups=[];
  for(const {device,alert,id} of outbreaks){
    const start=alert.firstSeen;
    const end=alert.status==='resolved'&&Number.isFinite(alert.resolvedAt)&&alert.resolvedAt>=start?alert.resolvedAt:null;
    if(!Number.isFinite(start)||start>now||start>=range.end||(end??now)<range.start)continue;
    const previous=groups.findLast(g=>g.device.id===device.id);
    if(previous&&(previous.end===null||start<=previous.end)){
      previous.end=previous.end===null||end===null?null:Math.max(previous.end,end);
      previous.refs.push(id);
    }else groups.push({device,start,end,refs:[id]});
  }
  const visible=groups.filter(g=>filterStatus==='all'||filterStatus===(g.end===null?'active':'resolved'))
    .sort((a,b)=>b.start-a.start).slice(0,10);
  return Promise.all(visible.map(async ({device,start,end,refs})=>{
    const related=records.filter(({device:d,alert})=>d.id===device.id&&relatedType(alert.type)&&
      alert.firstSeen>=start&&alert.firstSeen<=Math.min(end??now,range.end-1))
      .sort((a,b)=>a.alert.firstSeen-b.alert.firstSeen);
    let before=null,after=null;
    try{
      const history=device.ref.collection('rdHistory');
      const sample=async (from,to,dir)=>{
        if(to<from)return null;
        const result=await history.where('time','>=',from).where('time','<',to+1).orderBy('time',dir).limit(16).get();
        const row=result.docs.map(d=>d.data()).find(d=>Number.isSafeInteger(d.pppoeSessionCount)&&d.pppoeSessionCount>=0);
        return row?{time:row.time,count:row.pppoeSessionCount,pingLoss:Number.isFinite(row.ping?.loss)?row.ping.loss:null}:null;
      };
      [before,after]=await Promise.all([sample(start-SAMPLE_WINDOW,start-1,'desc'),
        end===null?null:sample(end,Math.min(end+SAMPLE_WINDOW,range.end-1,now),'desc')]);
    }catch{
      // Keep the incident visible if its sample history cannot be read.
    }
    let optical=null;
    try{
      const day=Math.floor(start/86400000);
      const buckets=await Promise.all([day-1,day].map(n=>root.collection('opticalDays').doc(device.id+'_'+n).get()));
      const candidate=buckets.flatMap(doc=>Object.values(doc.data()?.samples||{}))
        .filter(sample=>sample.time<start&&sample.time>=start-SAMPLE_WINDOW&&Number.isFinite(sample.rxPowerDbm)&&sample.status==='reported')
        .sort((a,b)=>b.time-a.time)[0];
      if(candidate)optical={time:candidate.time,port:candidate.interfaceName,rx:candidate.rxPowerDbm};
    }catch{
      // Optical evidence may be missing or expired.
    }
    const context=await incidentContext({root,device,start,end,now,range,events,showConfiguration});
    const handoff=await root.collection('incidentHandoffs').doc(refs[0]).get();
    const assignment=end===null?handoff.data()?.assignment||null:null;
    return {context,optical,assignment,deviceId:device.id,deviceName:String(device.data().name||device.id).slice(0,200),start,end,refs,
      related:related.slice(0,20).map(({id,alert})=>({id,title:String(alert.title||alert.type).slice(0,200),time:alert.firstSeen})),
      relatedCount:related.length,before,after};
  }));
}

const CONTEXT_WINDOW=30*60000;
const LINK_STATES=new Set(['up','down','disabled']);

async function incidentContext({root,device,start,end,now,range,events,showConfiguration}){
  const from=start-CONTEXT_WINDOW,to=Math.min((end??now)+CONTEXT_WINDOW,now,range.end-1);
  const within=time=>Number.isFinite(time)&&time>=from&&time<=to;
  const context=[];
  for(const event of events){
    if(event.deviceId!==device.id||!['maintenance','reboot'].includes(event.category))continue;
    if(!within(event.time)&&!(event.category==='maintenance'&&event.time<from&&event.plannedUntil>=from))continue;
    context.push({kind:event.category,time:event.time,title:event.title,plannedUntil:event.plannedUntil??null});
  }
  const links=device.ref.collection('rdEvents').where('time','>=',from).where('time','<',to+1)
    .orderBy('time','desc').limit(21).select('linkEvents').get();
  const configuration=showConfiguration?root.collection('backups').where('deviceId','==',device.id)
    .where('createdAt','>=',from).where('createdAt','<',to+1).orderBy('createdAt','desc')
    .limit(21).select('createdAt','tracking').get():null;
  const [linkResult,configResult,changesResult]=await Promise.allSettled([links,configuration,
    device.ref.collection('deviceOperations').doc('changes').get()]);
  if(changesResult.status==='fulfilled'){
    for(const change of changesResult.value.data()?.changes||[]){
      if(within(change.time))context.push({kind:'device-change',time:change.time,title:'Device change observed · '+String(change.field).slice(0,140)});
    }
  }
  if(linkResult.status==='fulfilled'){
    for(const doc of linkResult.value.docs.slice(0,20)){
      for(const link of doc.data().linkEvents||[]){
        if(!within(link.time)||!LINK_STATES.has(link.from)||!LINK_STATES.has(link.to)||link.from===link.to)continue;
        context.push({kind:'link',time:link.time,title:String(link.name||'Ethernet port').slice(0,128)+' · '+link.from+' → '+link.to});
      }
    }
  }
  if(configResult.status==='fulfilled'&&configResult.value){
    for(const doc of configResult.value.docs.slice(0,20)){
      const data=doc.data();
      if(data.tracking?.state==='changed'&&within(data.createdAt)){
        context.push({kind:'configuration',time:data.createdAt,title:'Configuration change detected in saved export'});
      }
    }
  }
  context.sort((a,b)=>b.time-a.time);
  const latest=[...new Map(context.slice().reverse().map(event=>[event.kind,event])).values()]
    .sort((a,b)=>a.time-b.time);
  return {events:latest,partial:[linkResult,configResult,changesResult].some(r=>r.status==='rejected'||r.value?.size===21)};
}
