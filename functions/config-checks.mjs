import {randomUUID} from 'node:crypto';
import {handleBackups,backupMetadata} from './backups.mjs';
import {publicAutomation} from './automation-settings.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const ID=/^[a-zA-Z0-9_-]{1,128}$/;
export function configurationCheckPolicy(value={}){const p={enabled:false,intervalHours:24,...value};if(typeof p.enabled!=='boolean'||!Number.isInteger(p.intervalHours)||p.intervalHours<6||p.intervalHours>168)throw fail('Choose an interval of 6–168 hours.');return{enabled:p.enabled,intervalHours:p.intervalHours}}
export function publicCheckState(s={}){return Object.fromEntries(['status','lastAttemptAt','lastSuccessAt','lastError','lastBackupId','lastResult','nextAttemptAt','runningUntil'].map(k=>[k,s[k]??null]))}
export async function configurationCheckSettings({root,devices,body,uid,key,fetcher}){
 if(body.action==='configure-checks'){
  const policy=configurationCheckPolicy(body.policy),ref=root.collection('settings').doc('automation');
  await root.firestore.runTransaction(async tx=>{const doc=await tx.get(ref),config=publicAutomation(doc.data()||{}).config;config.configurationChecks=policy;tx.set(ref,{config},{merge:true});tx.set(root,{automationEnabled:config.monitorEnabled||config.backups.enabled||config.notifications.configChanges||policy.enabled||['daily','weekly'].includes(config.digest)},{merge:true})});
  return{status:200,data:{policy}};
 }
 if(!ID.test(body.deviceId||''))throw fail('Select a device.');const device=await devices.doc(body.deviceId).get();if(!device.exists)throw fail('Device not found.',404);
 const saved=(await root.collection('settings').doc('automation').get()).data()||{},policy=configurationCheckPolicy(saved.config?.configurationChecks);
 if(body.action==='check-status'){const state=(await root.collection('configurationCheckStates').doc(device.id).get()).data()||{};if(state.status==='ok'&&state.lastSuccessAt)state.nextAttemptAt=state.lastSuccessAt+policy.intervalHours*3600000;return{status:200,data:{policy,state:publicCheckState(state),scope:'All configured devices, up to 50 per background cycle.'}}}
 if(body.action!=='check-now')throw fail('Unsupported configuration check action.');
 const result=await runConfigurationCheck({root,uid,key,device,policy,manual:true,fetcher});
 return{status:200,data:result};
}
export async function runConfigurationCheck({root,uid,key,device,policy,manual=false,now=Date.now(),fetcher=fetch,createExport=handleBackups}){
 const p=configurationCheckPolicy(policy),d=device.data();if(!manual&&!p.enabled)return{skipped:true,reason:'disabled'};
 if(!manual&&d.maintenance?.until>now&&d.maintenance?.startedAt<=now)return{skipped:true,reason:'maintenance'};
 const ref=root.collection('configurationCheckStates').doc(device.id),claim=randomUUID();
 const accepted=await root.firestore.runTransaction(async tx=>{const old=(await tx.get(ref)).data()||{};if(old.runningUntil>now)return{reason:'running',state:old};if(old.lastAttemptAt&&now-old.lastAttemptAt<60000)return{reason:'recent',state:old};if(!manual&&((old.status==='error'&&old.nextAttemptAt>now)||old.lastSuccessAt&&now-old.lastSuccessAt<p.intervalHours*3600000))return{reason:'not-due',state:old};tx.set(ref,{claim,status:'running',runningUntil:now+10*60000,lastAttemptAt:now,lastError:null},{merge:true});return{ok:true}});
 if(!accepted.ok){if(manual)throw fail(accepted.reason==='running'?'A configuration check is already running. Refresh status shortly.':'A check was just attempted. Wait one minute before retrying.',409);return{skipped:true,reason:accepted.reason}}
 try{
  let backup=null;
  // Reuse a fresh scheduled/manual export instead of making another router export in the same cycle.
  if(!manual){const candidates=await root.collection('backups').where('deviceId','==',device.id).orderBy('createdAt','desc').limit(1).get(),latest=candidates.docs[0];if(latest&&latest.data().createdAt<=now+5000&&now-latest.data().createdAt<=300000&&latest.data().tracking&&latest.data().tracking.state!=='unavailable')backup=backupMetadata(latest)}
  if(!backup){const result=await createExport({uid,key,root,devices:root.collection('devices'),body:{action:'create',deviceId:device.id},configurationCheck:true,source:manual?'user':'scheduler',fetcher});if(result.status!==200||!result.data?.backup)throw fail('Configuration export failed.',502);backup=result.data.backup}
  // Prune only snapshots created for checks. Preserve manual/scheduled exports and every Drive-linked copy.
  const candidates=await root.collection('backups').where('deviceId','==',device.id).orderBy('createdAt','desc').get();let kept=0;
  for(const doc of candidates.docs){const b=doc.data();if(!b.configurationCheck||b.scheduled||b.driveFileId)continue;if(++kept>10)await doc.ref.delete()}
  if(!backup.tracking||backup.tracking.state==='unavailable')throw fail('Configuration comparison failed. Verify the previous encrypted export and original encryption key.',409);
  const state={status:'ok',runningUntil:0,lastSuccessAt:now,lastError:null,lastBackupId:backup.id,lastResult:backup.tracking.state,nextAttemptAt:now+p.intervalHours*3600000};
  await root.firestore.runTransaction(async tx=>{const current=await tx.get(ref);if(current.data()?.claim===claim)tx.set(ref,state,{merge:true})});return{backup,state:publicCheckState({...state,lastAttemptAt:now}),reused:backup.configurationCheck!==true&&!manual};
 }catch(error){await root.firestore.runTransaction(async tx=>{const current=await tx.get(ref);if(current.data()?.claim===claim)tx.set(ref,{status:'error',runningUntil:0,lastError:'Export or comparison failed. Check RouterOS REST permissions, the previous export and the original encryption key.',nextAttemptAt:now+3600000},{merge:true})});if(manual)throw fail('Configuration check failed. Check RouterOS REST export permissions, the previous export and the original encryption key.',error.status||502);return{failed:true}}
}

// Bound router export work in each minute cycle; remaining due devices follow next cycle.
export async function runConfigurationCheckBatch({root,devices,policy,...options}){
 const p=configurationCheckPolicy(policy);if(!p.enabled)return;
 const now=Date.now(),states=await root.collection('configurationCheckStates').get(),byId=new Map(states.docs.map(d=>[d.id,d.data()]));
 const due=devices.filter(device=>{const d=device.data(),s=byId.get(device.id)||{};return !(d.maintenance?.until>now&&d.maintenance?.startedAt<=now)&&!(s.runningUntil>now)&&!(s.lastAttemptAt&&now-s.lastAttemptAt<60000)&&!(s.status==='error'&&s.nextAttemptAt>now)&&!(s.lastSuccessAt&&now-s.lastSuccessAt<p.intervalHours*3600000)}).slice(0,4);
 for(let i=0;i<due.length;i+=2)await Promise.all(due.slice(i,i+2).map(device=>runConfigurationCheck({root,device,policy:p,...options})));
}
