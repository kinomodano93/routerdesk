import {backupScheduleStatus} from './backup-status.mjs';
import {deviceKey,publicMaintenance} from './maintenance.mjs';
export async function deviceHealth({root,devices,body,now=Date.now()}){
 if(body.action!=='get'||!/^[A-Za-z0-9_-]{1,128}$/.test(body.deviceId||''))throw Object.assign(Error('Select a device.'),{status:400});
 const doc=await devices.doc(body.deviceId).get();if(!doc.exists)throw Object.assign(Error('Device not found.'),{status:404});
 const d=doc.data(),key=deviceKey(d);
 const [active,monitor,settings,schedule,checks,backups]=await Promise.all([
  root.collection('alerts').where('status','==','active').limit(500).get(),root.collection('monitorStates').doc(doc.id).get(),root.collection('settings').doc('automation').get(),root.collection('backupSchedules').doc(doc.id).get(),root.collection('configurationCheckStates').doc(doc.id).get(),root.collection('backups').where('deviceId','==',doc.id).orderBy('createdAt','desc').limit(100).select('createdAt','configurationCheck','scheduled','driveFileId','driveUploadedAt','driveStatus','verification').get()
 ]);
 const config=settings.data()?.config||{},m=monitor.data()||{},c=checks.data()||{},backup=backups.docs.find(b=>!b.data().configurationCheck||b.data().scheduled||b.data().driveFileId),b=backup?.data();
 const eligible=backups.docs.filter(row=>{
  const x=row.data();
  return !x.configurationCheck||x.scheduled||x.driveFileId;
 });
 const lastDrive=Math.max(0,...backups.docs.map(row=>Number(row.data().driveUploadedAt)||0))||null;
 const verification=eligible.map(row=>row.data().verification)
  .filter(v=>Number.isFinite(v?.checkedAt)&&v.checkedAt>0)
  .sort((a,b)=>b.checkedAt-a.checkedAt)[0]||b?.verification;
 const backupConfig={...config.backups,enabledAt:config.backups?.enabledAt||settings.data()?.updatedAt||now};
 const backupSchedule=backupScheduleStatus(backupConfig,schedule.data()||{},now);
 backupSchedule.overdue=backupSchedule.enabled&&now>backupSchedule.dueAt+600000;
 const issues=active.docs.filter(a=>a.data().deviceKey===key).map(a=>{const v=a.data();return{id:a.id,type:String(v.type||'unknown').slice(0,100),title:String(v.title||'Active incident').slice(0,300),severity:v.severity==='critical'?'critical':'warning',firstSeen:Number(v.firstSeen)||null,lastSeen:Number(v.lastSeen)||null,acknowledged:!!v.acknowledgedAt}}).sort((a,b)=>(a.severity==='critical'?-1:1)-(b.severity==='critical'?-1:1)||(b.lastSeen||0)-(a.lastSeen||0));
 return{status:200,data:{deviceId:doc.id,checkedAt:now,maintenance:publicMaintenance(d.maintenance),issues:issues.slice(0,50),issuesLimited:active.size===500||issues.length>50,monitoring:{enabled:config.monitorEnabled===true,lastSuccessAt:Number(m.lastSuccessAt)||null,lastAttemptAt:Number(m.sampledAt)||null,state:!config.monitorEnabled?'disabled':!m.sampledAt?'waiting':m.error?'failed':!m.lastSuccessAt||now-m.lastSuccessAt>180000?'stale':'reporting'},backup:{lastExportAt:Number(b?.createdAt)||null,id:backup?.id||null,verification:verification?{checkedAt:Number(verification.checkedAt)||null,local:['verified','failed'].includes(verification.local?.status)?verification.local.status:'not_checked',drive:['verified','missing','trashed','mismatch','unavailable','not_checked','not_copied'].includes(verification.drive?.status)?verification.drive.status:'not_checked'}:null,lastDriveUploadAt:lastDrive,driveStatus:b?.driveFileId?'uploaded':b?.driveStatus==='failed'?'failed':'not_copied',old:!!b&&now-b.createdAt>(config.backups?.intervalHours||24)*3600000,searchLimited:backups.size===100,schedule:backupSchedule},configuration:{enabled:config.configurationChecks?.enabled===true,intervalHours:config.configurationChecks?.intervalHours||24,status:c.runningUntil>now?'running':c.status==='running'?'unfinished':c.status||'never',lastSuccessAt:Number(c.lastSuccessAt)||null,lastAttemptAt:Number(c.lastAttemptAt)||null,lastResult:['baseline','changed','unchanged'].includes(c.lastResult)?c.lastResult:null},note:'Saved incidents and background status. No router request or configuration export was made. Missing data is unknown.'}};
}
