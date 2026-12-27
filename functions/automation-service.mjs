import {deviceAvailability} from './availability.mjs';
import {saveNotificationChannel} from './notification-settings.mjs';
import {notificationHealth,testNotificationChannel} from './notification-health.mjs';
import {invokeDevice} from './monitoring.mjs';
import {monitoringStatus} from './monitoring-status.mjs';
import {knownPppSubscribers,summarizeDisconnects,matchingSubscriberLogs} from './ppp-diagnostics.mjs';
import {publicAutomation,saveAutomation,decryptAutomationSecrets,defaults} from './automation-settings.mjs';
import {authorizeDrive,ORIGIN} from './drive-offline.mjs';
import {deliverNotifications} from './notifications.mjs';
const ID=/^[a-zA-Z0-9_-]{1,128}$/;
export function hourlyPoint(hour,names,username=null,callerId=null){const entries=username!==null?(hour.ppp||[]).filter(p=>p.username===username&&(!callerId||p.callerId===callerId)):names.map(name=>(hour.interfaces||[]).find(i=>i.name===name));const valid=entries.length>0&&entries.every(i=>i&&i.count>0),rx=valid?entries.reduce((a,i)=>a+i.rxSum/i.count,0):null,tx=valid?entries.reduce((a,i)=>a+i.txSum/i.count,0):null;return{time:hour.time,rx,tx,pingAvg:hour.pingCount?hour.pingSum/hour.pingCount:null,pingLoss:hour.lossCount?hour.lossSum/hour.lossCount:null,onlineRatio:hour.count?hour.onlineCount/hour.count:null,samples:hour.count||0,trafficSamples:valid?Math.min(...entries.map(i=>i.count)):0,rxPeak:valid&&entries.length===1?entries[0].rxPeak:null,txPeak:valid&&entries.length===1?entries[0].txPeak:null}}
export async function automationService({db,root,devices,uid,key,ownerEmail,body}){const settings=root.collection('settings').doc('automation');if(body.action==='get'){const doc=await settings.get();const deliveries=await root.collection('notificationOutbox').orderBy('createdAt','desc').limit(10).get();return{status:200,data:{...publicAutomation(doc.exists?doc.data():{}),deliveries:deliveries.docs.map(d=>({id:d.id,status:d.data().status,attempts:d.data().attempts,lastError:d.data().lastError||null,createdAt:d.data().createdAt}))}}}
if(body.action==='save-notification-channel')return{status:200,data:await saveNotificationChannel({root,uid,key,ownerEmail,body})};
if(body.action==='notification-health')return{status:200,data:await notificationHealth(root)};
if(body.action==='test-notification-channel')return{status:200,data:await testNotificationChannel({root,uid,key,ownerEmail,channel:body.channel})};
if(body.action==='availability')return{status:200,data:await deviceAvailability({root,devices,body})};
if(body.action==='monitoring-status')return{status:200,data:await monitoringStatus({root})};
if(body.action==='save')return{status:200,data:await saveAutomation({root,uid,key,ownerEmail,body})};
if(body.action==='drive-setup'){const doc=await settings.get();return{status:200,data:{clientId:doc.exists?doc.data().config?.drive?.clientId||'':'',redirectUri:ORIGIN+'/api/automation/drive/callback',consoleUrl:'https://console.cloud.google.com/apis/credentials?project=swiftstream-portal'}}};
if(body.action==='authorize-drive')return{status:200,data:await authorizeDrive({db,root,uid,key,ownerEmail})};
if(body.action==='disconnect-drive'){const doc=await settings.get();if(!doc.exists)return{status:200,data:{disconnected:true}};const record=doc.data(),secrets=decryptAutomationSecrets(record,uid,key);delete secrets.driveRefreshToken;const {encryptAutomationSecrets}=await import('./automation-settings.mjs');await settings.set({config:{...record.config,drive:{...record.config.drive,connected:false,connectedEmail:''},backups:{...record.config.backups,enabled:false}},secrets:encryptAutomationSecrets(secrets,uid,key)},{merge:true});return{status:200,data:{disconnected:true}}}
if(body.action==='test-notifications'){const doc=await settings.get();if(!doc.exists)throw Object.assign(Error('Save notification settings first.'),{status:400});const record=doc.data(),config=record.config||defaults();if(!config.notifications.telegram&&!config.notifications.email)throw Object.assign(Error('Enable at least one notification channel and save first.'),{status:400});try{const channels=await deliverNotifications({event:{status:'active',severity:'warning',deviceName:'RouterDesk',endpoint:'Notification test',title:'Test notification',message:'Your RouterDesk notification channel is configured.',time:Date.now()},config,secrets:decryptAutomationSecrets(record,uid,key),ownerEmail,eventId:'test-'+Date.now()});return{status:200,data:{channels}}}catch(error){return{status:502,data:{error:error.message,channels:error.delivered||[]}}}}
if(!['history','traffic-history','ppp-users','ppp-history'].includes(body.action))return{status:400,data:{error:'Unsupported automation action.'}};
if(!ID.test(body.deviceId||''))return{status:400,data:{error:'Select a device.'}};const device=await devices.doc(body.deviceId).get();if(!device.exists)return{status:404,data:{error:'Device not found.'}};const stateDoc=await root.collection('monitorStates').doc(body.deviceId).get(),state=stateDoc.exists?stateDoc.data():{};
if(body.action==='traffic-history'){
 const hours=Number(body.hours);if(![1,6,24].includes(hours))return{status:400,data:{error:'Choose 1, 6 or 24 hours.'}};
 const pingOnly=body.pingOnly===true;
 if(!Array.isArray(body.interfaces)||(!body.interfaces.length&&!pingOnly)||(pingOnly&&body.interfaces.length)||body.interfaces.length>100||body.interfaces.some(n=>typeof n!=='string'||!n||n.length>255))return{status:400,data:{error:'Select 1–100 interfaces.'}};
 const end=Date.now(),start=end-hours*3600000,docs=await devices.doc(body.deviceId).collection('rdHistory').where('time','>=',start).orderBy('time','asc').limit(1500).select(...(pingOnly?['time','ping']:['time','interfaces','ping'])).get(),settingsDoc=await settings.get();
 return{status:200,data:{start,end,collectionEnabled:!!settingsDoc.data()?.config?.monitorEnabled,samples:docs.docs.map(d=>d.data()).filter(p=>p.time<=end).map(p=>({time:p.time,pingAvg:Number.isFinite(p.ping?.avg)?p.ping.avg:null,interfaces:body.interfaces.map(name=>{const rate=(p.interfaces||[]).find(i=>i.name===name);return{name,rx:Number.isFinite(rate?.rx)?rate.rx:null,tx:Number.isFinite(rate?.tx)?rate.tx:null}})}))}};
}
if(body.action==='ppp-users')return{status:200,data:await knownPppSubscribers({deviceRef:devices.doc(body.deviceId),state})};
const minuteRanges=new Map([['5m',5],['1h',60],['12h',720]]);
const minuteCount=minuteRanges.get(body.range),minuteMode=minuteCount!==undefined&&body.range!=='12h';
const duration=minuteCount!==undefined?minuteCount*60000:(['week','capacity-week'].includes(body.range)?7:1)*86400000;
const hourly12=body.range==='12h',capacityWeek=body.action==='history'&&body.range==='capacity-week';
const completedHours=hourly12||capacityWeek,now=Date.now();
const end=completedHours?Math.floor(now/3600000)*3600000:now,start=end-duration,compare=!capacityWeek&&body.compare===true;
let names=[];if(body.action==='history'){if(!Array.isArray(body.interfaces)||!body.interfaces.length||body.interfaces.length>100)return{status:400,data:{error:'Select at least one interface (maximum 100).'}};names=[...new Set(body.interfaces)];if(names.some(name=>typeof name!=='string'||name.length>255))return{status:400,data:{error:'Invalid interface name.'}}}else if(typeof body.username!=='string'||!body.username||body.username.length>128)return{status:400,data:{error:'Enter a PPPoE username.'}};
const earliest=start-(compare?duration:0);
const history=devices.doc(body.deviceId).collection(minuteMode?'rdHistory':'rdHourly');
let query=history.where('time','>=',earliest).where('time','<',completedHours?end:end+1).orderBy('time','asc').limit(capacityWeek?168:hourly12?(compare?24:12):minuteMode?121:400);
if(minuteMode)query=query.select('time','online','ping',body.action==='ppp-history'?'ppp':'interfaces');
const docs=await query.get();
const username=body.action==='ppp-history'?body.username:null,callerId=typeof body.callerId==='string'?body.callerId:null;
const points=docs.docs.map(doc=>{
 const row=doc.data();
 if(!minuteMode)return hourlyPoint(row,names,username,callerId);
 const entries=username!==null?(row.ppp||[]).filter(p=>p.username===username&&(!callerId||p.callerId===callerId)):names.map(name=>(row.interfaces||[]).find(i=>i.name===name));
 const valid=entries.length>0&&entries.every(e=>Number.isFinite(e?.rx)&&Number.isFinite(e?.tx));
 return {time:row.time,rx:valid?entries.reduce((sum,e)=>sum+e.rx,0):null,tx:valid?entries.reduce((sum,e)=>sum+e.tx,0):null,
  pingAvg:Number.isFinite(row.ping?.avg)?row.ping.avg:null,pingLoss:Number.isFinite(row.ping?.loss)?row.ping.loss:null,
  samples:1,trafficSamples:valid?1:0,onlineRatio:typeof row.online==='boolean'?Number(row.online):null};
});
const data={start,end,duration,resolution:minuteMode?'minute':'hour',completedHours,gapMs:minuteMode?90000:5400000,current:points.filter(p=>p.time>=start),previous:compare?points.filter(p=>p.time<start&&p.time>=earliest):[],lastSample:state.sampledAt||null};
if(body.action==='ppp-history'){const eventDocs=await devices.doc(body.deviceId).collection('rdEvents').where('time','>=',start).orderBy('time','desc').limit(200).get();const matched=eventDocs.docs.flatMap(d=>d.data().events||[]).filter(e=>e.username===body.username&&(!body.callerId||e.callerId===body.callerId)&&e.time>=start&&e.time<=end).sort((a,b)=>b.time-a.time);data.events=matched.slice(0,100);data.disconnectSummary=summarizeDisconnects(matched,{start,end});data.eventsLimited=eventDocs.size===200||matched.length>100;data.routerLogs={entries:[],error:null,requested:body.includeLogs===true};if(body.includeLogs===true)try{const logs=await invokeDevice(uid,device.data().credential,key,'logs');data.routerLogs.entries=matchingSubscriberLogs(logs.entries,body.username)}catch{data.routerLogs.error='Router logs unavailable. Check access and try again.'};data.latestSession=(state.sessions||[]).filter(s=>s.name===body.username&&(!body.callerId||s.callerId===body.callerId)).map(s=>({username:s.name,callerId:s.callerId,uptime:s.uptime,sessionId:s.sessionId,address:s.address||'',trafficInterface:s.trafficInterface||''}));data.pppLastObserved=state.lastPppAt||null;const configDoc=await settings.get(),config=configDoc.exists?configDoc.data().config:defaults();data.collectionEnabled=!!config?.monitorEnabled&&!!config?.pppEnabled;data.pppError=state.pppoeError||state.error||null}return{status:200,data}}
