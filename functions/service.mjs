import {deviceOperations} from './device-operations.mjs';
import {nocTools} from './noc-tools.mjs';
import {operationsReadiness} from './operations-readiness.mjs';
import {telegramAssistantSettings} from './telegram-assistant.mjs';
import {subscriberWatch} from './subscriber-watch.mjs';
import {networkOperations} from './network-operations.mjs';
import {networkDiagnostics} from './network-diagnostics.mjs';
import {incidentHandoff} from './incident-handoff.mjs';
import {networkMap} from './network-map.mjs';
import {opticalHistory} from './optical-history.mjs';
import {sfpReadings} from './sfp.mjs';
import {apiUsage} from './api-usage.mjs';
import {signInHistory} from './signin-history.mjs';
import {pppoeAccounts} from './pppoe-accounts.mjs';
import {deviceHealth} from './device-health.mjs';
import {metricSettings,observeMetrics} from './metric-alerts.mjs';
import {notificationCenter} from './notification-center.mjs';
import {personalPreferences} from './preferences.mjs';
import {incidentTimeline} from './incident-timeline.mjs';
import {listAlertPolicies} from './alert-policies.mjs';
import {diskSettings,observeDisk} from './disk-storage.mjs';
import {rebootService} from './reboots.mjs';
import {criticalInterfaceSettings} from './critical-interfaces.mjs';
import {sessionDropSettings,observeSessionDrop} from './session-drop.mjs';
import {temperatureSettings,observeTemperature} from './temperature.mjs';
import {routerUpdates} from './router-updates.mjs';
import {effectiveGroup,assignDeviceGroup} from './device-groups.mjs';
import {pppTrends} from './ppp-trends.mjs';
import {assertRole,accessService} from './access.mjs';
import {dailyReport} from './reports.mjs';
import {configurationChanges} from './config-changes.mjs';
import {subscriberService} from './subscribers.mjs';
import {storageService} from './storage.mjs';
import {interfaceHealth} from './interface-health.mjs';
import {recordActivity,listActivity,serviceActivity} from './activity.mjs';
import {publicMaintenance,setMaintenance} from './maintenance.mjs';
import {systemStatus} from './release.mjs';
import {usageSummary} from './usage.mjs';
import {workConnection} from './work-service.mjs';
import {automationService} from './automation-service.mjs';
import {handleBackups} from './backups.mjs';
import {handle as routerApi} from './routeros.mjs';
const ID=/^[a-zA-Z0-9_-]{1,128}$/;
export const cleanDevice=(doc)=>{const d=doc.data();return{id:doc.id,name:d.name,location:d.location,group:effectiveGroup(d),groupSource:typeof d.group==='string'?'custom':'location',host:d.host,port:d.port,protocol:d.protocol,username:d.username,model:d.model,temperaturePolicy:d.temperaturePolicy||null,metricPolicies:d.metricPolicies||null,hardware:d.hardware||null,maintenance:publicMaintenance(d.maintenance)}};
export function sanitizeAlertRecord(value){if(!value||!ID.test(value.id||''))throw Object.assign(Error('Invalid alert ID.'),{status:400});const out={id:value.id};for(const field of ['key','deviceKey','deviceName','endpoint','type','severity','title','message','status']){if(typeof value[field]!=='string'||value[field].length>512)throw Object.assign(Error('Invalid alert fields.'),{status:400});out[field]=value[field]}if(!['active','resolved'].includes(out.status)||!['critical','warning'].includes(out.severity))throw Object.assign(Error('Invalid alert state.'),{status:400});for(const field of ['firstSeen','lastSeen']){if(!Number.isFinite(value[field])||value[field]<0)throw Object.assign(Error('Invalid alert time.'),{status:400});out[field]=value[field]}out.resolvedAt=Number.isFinite(value.resolvedAt)?value.resolvedAt:null;out.autoResolved=out.status==='resolved'&&value.autoResolved===true;return out}
export function storedHardware(hardware){if(!hardware)return null;const keys=['model','boardName','platform','architecture','cpuName','cpuCount','totalMemoryBytes','totalStorageBytes','routerboard','serialNumber','firmwareType','factoryFirmware','currentFirmware','upgradeFirmware'];return Object.fromEntries(keys.map(key=>[key,hardware[key]??null]))}
async function serviceImpl({uid,path,body,origin,key,db,ownerEmail,role='owner',actorEmail,actorUid,call=routerApi,fetcher=fetch}){
  const root=db.collection('routerdeskUsers').doc(uid),devices=root.collection('devices');
  const invoke=async(route,payload)=>{const req=new Request(origin+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,'oai-authenticated-user-id':uid},body:JSON.stringify(payload)});const r=await call(req,{DEVICE_CREDENTIAL_KEY:key});return{status:r.status,data:await r.json()}};
  const deviceRef=()=>{if(!ID.test(body.token||''))throw Object.assign(Error('Invalid device ID.'),{status:400});return devices.doc(body.token)};
  if(path==='api-usage')return apiUsage({root,body});
  if(path==='signin-history')return signInHistory({root,body});
  if(path==='pppoe-accounts')return pppoeAccounts({root,devices,uid,key,role,body,fetcher});
  if(path==='device-health')return deviceHealth({root,devices,body});
  if(path==='notification-center')return notificationCenter({root,actorUid:actorUid||(role==='owner'?uid:null),body});
  if(path==='preferences')return personalPreferences({root,actorUid:actorUid||(role==='owner'?uid:null),body});
  if(path==='access')return accessService({db,root,uid,role,actorEmail,ownerEmail,body});
  if(path==='router-updates')return routerUpdates({root,devices,uid,key,body});
  if(path==='ppp-trends')return pppTrends({root,devices,body});
  if(path==='reports')return dailyReport({root,devices,body});
  if(path==='config-changes')return configurationChanges({root,uid,key,body});
  if(path==='subscribers')return subscriberService({db,root,devices,uid,key,ownerEmail,body});
  if(path==='storage')return storageService({root,devices,body});
  if(path==='activity'){if(body.action!=='list')return{status:400,data:{error:'Unsupported activity action.'}};return{status:200,data:await listActivity(root,body)}}
  if(path==='subscriber-watch')return subscriberWatch({root,devices,uid,key,role,body});
  if(path==='network-diagnostics')return networkDiagnostics({devices,root,uid,key,body,fetcher});
  if(path==='network-operations')return networkOperations({root,devices,uid,key,role,body,fetcher});
  if(path==='device-operations')return deviceOperations({root,devices,role,body,uid,key,fetcher});
  if(path==='noc-tools')return nocTools({root,devices,role,actorEmail,actorUid,body});
  if(path==='network-map')return networkMap({root,devices,role,body});
  if(path==='incident-timeline')return body.action==='list'?incidentTimeline({root,devices,body,role}):incidentHandoff({db,uid,ownerEmail,root,role,actorUid:actorUid||(role==='owner'?uid:null),actorEmail,body});
  if(path==='alert-policies')return listAlertPolicies({root,devices,body});
  if(path==='disk-alerts')return diskSettings({devices,body});
  if(path==='reboots')return rebootService({root,devices,body});
  if(path==='critical-interface-settings')return criticalInterfaceSettings({devices,root,body});
  if(path==='session-drop-settings')return sessionDropSettings({devices,body});
  if(path==='metric-alerts')return metricSettings({devices,body});
  if(path==='temperature-settings')return temperatureSettings({devices,body});
  if(path==='optical-history')return opticalHistory({root,devices,uid,key,role,body,fetcher});
  if(path==='sfp')return sfpReadings({devices,uid,key,body,fetcher});
  if(path==='interface-health')return interfaceHealth({root,devices,uid,key,body});
  if(path==='system')return{status:200,data:systemStatus()};
  if(path==='work-connection')return workConnection({db,uid,ownerEmail,body});
  if(path==='usage'){if(body.action!=='summary'||!['today','week','month'].includes(body.range||'today'))return{status:400,data:{error:'Choose a valid usage period.'}};return{status:200,data:await usageSummary({root,devices,range:body.range,group:body.group||'all'})}}
  if(path==='operations-readiness')return operationsReadiness({root,devices,body});
  if(path==='telegram-assistant')return telegramAssistantSettings({root,role,body});
  if(path==='automation')return automationService({db,root,devices,uid,key,ownerEmail,body});
  if(path==='backups')return handleBackups({uid,body,key,root,devices,actorEmail,role});
  if(path==='devices'){
    if(body.action==='set-group')return assignDeviceGroup({root,devices,body,actorEmail});
    if(['start-maintenance','end-maintenance'].includes(body.action))return setMaintenance({devices,id:body.token,action:body.action,minutes:body.minutes,note:body.note});
    if(body.action==='maintenance-list'){const docs=await devices.limit(500).get();return{status:200,data:{devices:docs.docs.map(d=>({id:d.id,maintenance:publicMaintenance(d.data().maintenance)}))}}}
    if(body.action==='list'){const docs=await devices.limit(500).get();return{status:200,data:{devices:docs.docs.map(cleanDevice)}}}
    if(body.action==='delete'){const ref=deviceRef(),doc=await ref.get();if(!doc.exists)return{status:404,data:{error:'Device not found.'}};await ref.delete();return{status:200,data:{deleted:true}}}
    return{status:400,data:{error:'Unsupported device action.'}};
  }
  if(path==='alerts'){
    const alerts=root.collection('alerts');
    if(body.action==='list'){const [recent,active]=await Promise.all([alerts.orderBy('firstSeen','desc').limit(200).get(),alerts.where('status','==','active').limit(500).get()]);const records=new Map([...recent.docs,...active.docs].map(doc=>[doc.id,{...doc.data(),id:doc.id}]));return{status:200,data:{alerts:[...records.values()].sort((a,b)=>b.firstSeen-a.firstSeen)}}}
    if(body.action==='sync'){if(!Array.isArray(body.alerts)||body.alerts.length>10)return{status:400,data:{error:'Send at most 10 alerts per update.'}};const records=body.alerts.map(sanitizeAlertRecord);await Promise.all(records.map(record=>alerts.doc(record.id).set(record,{merge:true})));return{status:200,data:{saved:true}}}
    if(body.action==='acknowledge'){if(!ID.test(body.id||''))return{status:400,data:{error:'Invalid alert ID.'}};const ref=alerts.doc(body.id),doc=await ref.get();if(!doc.exists)return{status:404,data:{error:'Alert not found.'}};const acknowledgedAt=Date.now();await ref.set({acknowledgedAt},{merge:true});return{status:200,data:{acknowledgedAt}}}
    return{status:400,data:{error:'Unsupported alert action.'}};
  }
  if(path==='settings'){
    const ref=root.collection('settings').doc('workspace');
    if(body.action==='get'){const doc=await ref.get();return{status:200,data:{trafficSources:doc.exists?doc.data().trafficSources||[]:[]}}}
    if(body.action==='save'){if(!Array.isArray(body.trafficSources)||body.trafficSources.length>200)return{status:400,data:{error:'Invalid interface settings.'}};const trafficSources=body.trafficSources.map(s=>{if(!s||typeof s.host!=='string'||s.host.length>253||typeof s.name!=='string'||s.name.length>255||!Number.isInteger(s.port)||s.port<1||s.port>65535)throw Object.assign(Error('Invalid interface selection.'),{status:400});return{host:s.host,port:s.port,name:s.name}});await ref.set({trafficSources,updatedAt:Date.now()});return{status:200,data:{saved:true}}}
    return{status:400,data:{error:'Unsupported settings action.'}};
  }
  if(path==='connect'){
    const name=String(body.name||'').trim(),location=String(body.location||'').trim();
    if(!name||name.length>60||location.length>60)return{status:400,data:{error:'Enter a device name of up to 60 characters.'}};
    let ref;if(body.deviceId){if(!ID.test(body.deviceId))return{status:400,data:{error:'Invalid device ID.'}};ref=devices.doc(body.deviceId);if(!(await ref.get()).exists)return{status:404,data:{error:'Device not found.'}}}else ref=devices.doc();
    const result=await invoke('connect',body);if(result.status!==200)return result;
    const {token:credential,...telemetry}=result.data;if(!credential)throw Error('Missing encrypted credentials.');
    await ref.set({name,location,host:telemetry.host,port:telemetry.port,protocol:telemetry.protocol,username:telemetry.username,model:telemetry.model,hardware:storedHardware(telemetry.hardware),credential,updatedAt:Date.now()},{merge:true});
    return{status:200,data:{...telemetry,token:ref.id}};
  }
  if(['poll','logs','latency','traffic','sessions','resources'].includes(path)){
    const doc=await deviceRef().get();if(!doc.exists)return{status:404,data:{error:'Device not found.'}};
    const result=await invoke(path,{token:doc.data().credential,...(path==='latency'?{address:body.address}:{})});if(['poll','sessions'].includes(path)&&result.status===200){try{result.data.sessionDropObservation=await observeSessionDrop({root,deviceId:doc.id,count:!result.data.pppoeError&&Array.isArray(result.data.pppoeSessions)?result.data.pppoeSessions.length:null,policy:doc.data().sessionDropPolicy,at:result.data.checkedAt||Date.now()})}catch{result.data.sessionDropObservation=null}}if(['poll','resources'].includes(path)&&result.status===200){try{result.data.diskObservation=await observeDisk({root,deviceId:doc.id,disk:result.data.disk,policy:doc.data().diskPolicy})}catch{result.data.diskObservation=null}result.data.temperaturePolicy=doc.data().temperaturePolicy||null;try{result.data.temperatureObservation=await observeTemperature({root,deviceId:doc.id,sensors:result.data.sensors,policy:doc.data().temperaturePolicy})}catch{result.data.temperatureObservation=null}}if(result.status===200&&['poll','resources','latency'].includes(path)){result.data.metricPolicies=doc.data().metricPolicies||null;try{result.data.metricObservations=await observeMetrics({root,deviceId:doc.id,policies:doc.data().metricPolicies,values:path==='latency'?{latency:result.data.avg,'packet-loss':result.data.loss}:{cpu:result.data.cpu,memory:result.data.memory},at:result.data.checkedAt||Date.now()})}catch{result.data.metricObservations={}}}if(path==='poll'&&result.status===200&&result.data.hardware){const hardware=storedHardware(result.data.hardware);if(Object.keys(hardware).some(key=>doc.data().hardware?.[key]!==hardware[key])||doc.data().model!==result.data.model)try{await devices.doc(doc.id).set({hardware,model:result.data.model,updatedAt:Date.now()},{merge:true})}catch{result.data.hardwareStorageError='Hardware details were fetched but could not be saved to Firestore.'}}return result;
  }
  return{status:404,data:{error:'Not found.'}};
}

export async function service(options){assertRole(options.role||'owner',options.path,options.body);const {uid,db,path,body}=options,action=serviceActivity(path,body);if(!action)return serviceImpl(options);const root=db.collection('routerdeskUsers').doc(uid);let deviceId=body.deviceId||body.token||null,deviceName=null;if(typeof deviceId==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(deviceId))try{deviceName=(await root.collection('devices').doc(deviceId).get()).data()?.name||null}catch{};try{const result=await serviceImpl(options);if(path==='connect'&&result.status<400){deviceId=result.data.token;try{deviceName=(await root.collection('devices').doc(deviceId).get()).data()?.name||null}catch{}}const saved=await recordActivity(root,{action,actorEmail:options.actorEmail||null,actorRole:options.role||'owner',outcome:result.status>=400?'failure':'success',deviceId,deviceName,statusCode:result.status,maintenanceUntil:result.data?.maintenance?.until||null});if(!saved&&result.status<400&&action==='pppoe_password_revealed')return{status:503,data:{error:'Password reveal is unavailable because the activity log could not be saved.'}};if(!saved&&result.status<400)result.data.activityWarning='The action completed, but its activity record could not be saved.';return result}catch(error){await recordActivity(root,{action,actorEmail:options.actorEmail||null,actorRole:options.role||'owner',outcome:'failure',deviceId,deviceName,statusCode:error.status||500});throw error}}
