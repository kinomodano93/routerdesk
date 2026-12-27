import {watchdogHealth} from './collector-watchdog.mjs';
const MINUTE=60000;
export function collectorHealth(config,heartbeat,now=Date.now()){
 if(!config?.monitorEnabled)return{state:'disabled',message:'Background monitoring is disabled. Live browser traffic can still run.'};
 if(!heartbeat)return{state:'waiting',message:'Waiting for the first scheduled collector run.'};
 const last=heartbeat.status==='running'?heartbeat.startedAt:heartbeat.completedAt||heartbeat.startedAt;
 if(!Number.isFinite(last)||now-last>180000)return{state:'stale',message:'No recent collector heartbeat. Check Cloud Scheduler and function logs.'};
 if(heartbeat.status==='error')return{state:'error',message:heartbeat.error||'The collector reported an error.'};
 if(heartbeat.status==='running')return{state:'running',message:'The collector is running.'};
 return{state:'healthy',message:'The scheduled collector is responding.'};
}
export async function monitoringStatus({root,now=Date.now()}){
 const settings=await root.collection('settings').doc('automation').get(),record=settings.exists?settings.data():{},config=record.config||{},heartbeat=record.collectorHeartbeat||record.heartbeat||null,watchdogState=(await root.collection('collectorWatchdog').doc('status').get()).data()||{},devices=await root.collection('devices').limit(51).select('name').get(),states=await root.collection('monitorStates').select('sampledAt','lastSuccessAt','failures','error').get(),stateById=new Map(states.docs.map(d=>[d.id,d.data()])),end=Math.floor(now/MINUTE)*MINUTE,start=end-60*MINUTE,rows=[];
 for(const device of devices.docs.slice(0,50)){
  const data=device.data(),state=stateById.get(device.id)||{},history=device.ref.collection('rdHistory');
  try{
   const recent=await history.where('time','>=',start).where('time','<',end).orderBy('time','asc').limit(120).select('time','online').get(),first=await history.where('time','>=',now-(config.historyDays||7)*86400000).orderBy('time','asc').limit(1).select('time').get();
   const bins=new Map();for(const doc of recent.docs){const p=doc.data(),bucket=Math.floor(p.time/MINUTE);bins.set(bucket,(bins.get(bucket)||false)||p.online===true)}
   const received=bins.size,successful=[...bins.values()].filter(Boolean).length,lastSample=Number.isFinite(state.sampledAt)?state.sampledAt:null,lastSuccess=Number.isFinite(state.lastSuccessAt)?state.lastSuccessAt:null;
   rows.push({deviceId:device.id,name:String(data.name||'Unnamed device'),lastSampleAt:lastSample,lastSuccessAt:lastSuccess,failures:state.failures||0,error:state.error||null,state:!config.monitorEnabled?'disabled':!lastSample?'waiting':now-lastSample>180000?'stale':state.error?'error':'healthy',history:{start,end,expected:60,received,successful,missing:60-received,coveragePercent:Math.round(successful/60*100),firstAvailableAt:first.docs[0]?.data().time||null}});
  }catch{rows.push({deviceId:device.id,name:String(data.name||'Unnamed device'),state:'unavailable',error:'Could not read monitoring history. Check Firestore access and function logs.',history:null,lastSampleAt:state.sampledAt||null,lastSuccessAt:state.lastSuccessAt||null,failures:state.failures||0})}
 }
 return{watchdog:watchdogHealth(record,watchdogState,now),checkedAt:now,enabled:!!config.monitorEnabled,collector:collectorHealth(config,heartbeat,now),heartbeat:heartbeat?{startedAt:heartbeat.startedAt||null,completedAt:heartbeat.completedAt||null,status:heartbeat.status||'unknown',error:heartbeat.error||null}:null,devices:rows,truncated:devices.size>50,window:{start,end,expected:60},retentionDays:config.historyDays||7};
}
