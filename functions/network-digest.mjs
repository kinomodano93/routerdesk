const HOUR=3600000,DAY=24*HOUR,MANILA_OFFSET=8*HOUR;

export async function queueNetworkDigest({root,config,devices,now=Date.now()}){
 const frequency=config.digest;
 if(!['daily','weekly'].includes(frequency)||!config.notifications?.telegram&&!config.notifications?.email)return;
 const local=now+MANILA_OFFSET;
 const day=Math.floor(local/DAY)*DAY,weekday=new Date(day).getUTCDay();
 const end=day+8*HOUR-MANILA_OFFSET;
 if(now<end||(frequency==='weekly'&&weekday!==1))return;
 const start=end-(frequency==='weekly'?7:1)*DAY;
 const job=root.collection('notificationOutbox').doc('digest_'+frequency+'_'+day);
 if((await job.get()).exists)return;
 const [alerts,updates,capacity]=await Promise.all([
  root.collection('alerts').where('firstSeen','>=',start).where('firstSeen','<',end)
   .orderBy('firstSeen','desc').limit(500).select('type','deviceName').get(),
  Promise.all(devices.map(doc=>root.collection('updateChecks').doc(doc.id).get())),
  Promise.all(devices.filter(doc=>doc.data().networkOperations?.capacity>0&&doc.data().networkOperations?.primary).map(async doc=>{
   const {primary,capacity,threshold}=doc.data().networkOperations;
   const hours=await doc.ref.collection('rdHourly').where('time','>=',start).where('time','<',end)
    .orderBy('time','desc').limit(168).select('interfaces').get();
   let known=0,busy=0;
   for(const hour of hours.docs){
    const entry=hour.data().interfaces?.find(row=>row.name===primary);
    if(!entry?.count||!Number.isFinite(entry.rxSum)||!Number.isFinite(entry.txSum))continue;
    known++;
    if(Math.max(entry.rxSum,entry.txSum)/entry.count/capacity*100>=(threshold||80))busy++;
   }
   return {known,busy};
  }))
 ]);
 const records=alerts.docs.map(doc=>doc.data()),types=records.map(row=>row.type),limited=alerts.size===500?' (alert scan capped at 500)':'';
 const names=updates.flatMap((doc,index)=>doc.data()?.report?.software?.state==='available'?[String(devices[index].data().name||devices[index].id).slice(0,32)]:[]);
 const outageCounts=new Map();
 for(const row of records)if(row.type==='connection'){
  const name=String(row.deviceName||'Unnamed router').slice(0,32);
  outageCounts.set(name,(outageCounts.get(name)||0)+1);
 }
 const recurring=[...outageCounts].filter(([,count])=>count>1).sort((left,right)=>right[1]-left[1])
  .slice(0,8).map(([name,count])=>name+' ('+count+')');
 const busy=capacity.reduce((total,row)=>total+row.busy,0),known=capacity.reduce((total,row)=>total+row.known,0);
 const event={type:'network-digest',frequency,status:'active',severity:'info',deviceName:'RouterDesk',
  endpoint:'Network operations',title:frequency==='daily'?'Daily network digest':'Weekly network digest',time:end,
  message:[
   'Period ending '+new Date(day).toISOString().slice(0,10)+' at 08:00 PHT',
   'Router outages opened: '+types.filter(type=>type==='connection').length+limited,
   'Recurring outages: '+(recurring.join(', ')||'None recorded')+limited,
   'Scheduled backup failures opened: '+types.filter(type=>type==='scheduled-backup').length+limited,
   'Busy uplink hours: '+(known?busy+' of '+known+' measured':'No saved capacity readings'),
   'Routers with updates in saved checks: '+names.length+(names.length?' · '+names.slice(0,8).join(', '):'')
  ].join('\n')};
 await root.firestore.runTransaction(async tx=>{
  if((await tx.get(job)).exists)return;
  tx.set(job,{status:'pending',createdAt:now,nextAttemptAt:now,expiresAt:now+30*DAY,attempts:0,event});
 });
}
