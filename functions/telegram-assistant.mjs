import {decryptAutomationSecrets} from './automation-settings.mjs';
import {backupStatusSummary} from './backup-status.mjs';

const privateId=value=>/^[1-9]\d{0,15}$/.test(String(value??''));
const stamp=time=>Number.isFinite(time)?new Intl.DateTimeFormat('en-PH',{
 timeZone:'Asia/Manila',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'
}).format(time)+' PHT':'Unknown';
const label=value=>String(value||'Unnamed').replace(/[\r\n]/g,' ').slice(0,120);
export function telegramCommand(text){
 const value=String(text||'').slice(0,200).trim().toLowerCase();
 if(/^\/(start|help)(?:@\w+)?$/.test(value))return 'help';
 for(const name of ['status','wan3','incidents','backups','digest']){
  if(new RegExp('^/'+name+'(?:@\\w+)?$').test(value))return name;
 }
 if(/last 24 hours|what changed|digest/.test(value))return 'digest';
 if(/\bwan3\b|optical power/.test(value))return 'wan3';
 if(/\b(backups?|drive copies)\b/.test(value))return 'backups';
 if(/\b(incidents?|outages?)\b/.test(value))return 'incidents';
 if(/\b(status|online|offline|health)\b/.test(value))return 'status';
 return 'help';
}

async function telegram(token,method,body,fetcher){
 const response=await fetcher('https://api.telegram.org/bot'+token+'/'+method,{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)
 });
 const payload=await response.json();
 if(!response.ok||!payload.ok)throw Error('Telegram request failed ('+response.status+').');
 return payload.result;
}

export async function telegramAssistantSettings({root,role,body}){
 if(role!=='owner')throw Object.assign(Error('Only the owner can manage the Telegram assistant.'),{status:403});
 const ref=root.collection('settings').doc('telegramAssistant');
 if(body.action==='save'){
  if(typeof body.enabled!=='boolean'||typeof body.digest!=='boolean'||!Number.isInteger(body.hour)||body.hour<0||body.hour>23)
   throw Object.assign(Error('Choose a valid Philippine digest hour.'),{status:400});
  if(body.enabled){
   const record=(await root.collection('settings').doc('automation').get()).data();
   if(record?.config?.monitorEnabled!==true||record.config.notifications?.telegram!==true||!privateId(record.config.notifications.chatId))
    throw Object.assign(Error('Enable background monitoring and Telegram notifications, and configure your private Telegram chat ID first.'),{status:409});
  }
  await ref.set({enabled:body.enabled,digest:body.digest,hour:body.hour},{merge:true});
 }
 else if(body.action!=='get')throw Object.assign(Error('Unsupported assistant action.'),{status:400});
 const saved=(await ref.get()).data();
 return {status:200,data:{enabled:saved?.enabled===true,digest:saved?.digest===true,hour:saved?.hour??8}};
}

async function reply(command,root,devices,now,text=''){
 const lookup=String(text).trim().match(/^\/(status|optics)(?:@\w+)?\s+(.{1,150})$/i);
 if(lookup)command=lookup[1].toLowerCase();
 const args=lookup?.[2].trim();
 const port=command==='optics'?args.match(/\S+$/)?.[0]:'WAN3';
 const routerName=command==='optics'?args.slice(0,-port.length).trim():args;
 if(command==='optics'&&!routerName)return 'Use /optics Router name Port, for example /optics Core WAN3.';
 const optical=command==='wan3'||command==='optics';
 if(command==='help')return 'RouterDesk commands\n/status [router] · router health\n/optics Router name Port · monitored optical port\n/wan3 · WAN3 optical readings\n/incidents · open incidents\n/backups · Drive copies and schedules\n/digest · last 24 hours\n\nYou can also ask “Which routers are offline?” or “How are my backups?”';
 if(command==='backups'){
  const data=await backupStatusSummary({root,devices,now});
  return ['RouterDesk backups',...data.devices.slice(0,20).map(d=>label(d.deviceName)+' · Drive '+stamp(d.lastDriveUploadAt)+
   ' · '+d.schedule.status+(d.schedule.status==='failed'&&d.schedule.phase?' at '+label(d.schedule.phase):'')),
   ...(data.devices.length>20||data.limited?['Showing up to 20 routers.']:[])].join('\n');
 }
 if(command==='incidents'||command==='digest'){
  const active=command==='incidents';
  const query=active?root.collection('alerts').where('status','==','active').limit(100):
   root.collection('alerts').where('firstSeen','>=',now-86400000).orderBy('firstSeen','desc').limit(100);
  const alerts=await query.get();
  const digestLines=[];
  if(!active){
   const recovered=await root.collection('alerts').where('resolvedAt','>=',now-86400000).orderBy('resolvedAt','desc').limit(8).get();
   for(const doc of recovered.docs){
    const alert=doc.data();
    if(alert.status==='resolved')digestLines.push('Recovered · '+label(alert.deviceName)+' · '+label(alert.title)+' · '+stamp(alert.resolvedAt));
   }
   const inventory=await devices.limit(20).get();
   const watched=inventory.docs.filter(doc=>doc.data().networkOperations?.primary&&doc.data().networkOperations?.capacity>0).slice(0,8);
   const end=Math.floor(now/3600000)*3600000;
   const busy=await Promise.all(watched.map(async doc=>{
    const {primary,capacity,threshold}=doc.data().networkOperations;
    const hours=await doc.ref.collection('rdHourly').where('time','>=',end-86400000)
     .where('time','<',end).orderBy('time','desc').limit(24).select('interfaces').get();
    let count=0,known=0;
    for(const hour of hours.docs){
     const port=(hour.data().interfaces||[]).find(i=>i.name===primary&&i.count>0);
     if(!port||!Number.isFinite(port.rxSum)||!Number.isFinite(port.txSum))continue;
     known++;
     if(Math.max(port.rxSum,port.txSum)/port.count/capacity*100>=threshold)count++;
    }
    return label(doc.data().name)+' · '+label(primary)+' · '+(known?count+'/'+known+' observed hours at or above '+threshold+'%':'Utilization unknown');
   }));
   digestLines.push(...busy);
   if(!busy.length)digestLines.push('No uplink capacity records configured for the checked routers.');
  }
  const rows=alerts.docs.slice(0,10);
  const notes=active?await Promise.all(rows.map(doc=>root.collection('incidentHandoffs').doc(doc.id).get())):[];
  const lines=rows.map((doc,index)=>{
   const a=doc.data(),note=notes[index]?.data()?.notes?.at(-1);
   return label(a.deviceName)+' · '+label(a.title)+' · '+stamp(a.firstSeen)+
    (!active&&a.status==='resolved'?' · Recovered '+stamp(a.resolvedAt):'')+
    (note?' · Handoff '+label(note.text)+' ('+stamp(note.time)+')':'');
  });
  return [active?'Open incidents':'RouterDesk · last 24 hours',...lines,...digestLines,
   ...(!lines.length?['No matching saved alerts.']:[]),...(alerts.size>10?['Showing up to 10 alerts.']:[])].join('\n');
 }
 const inventory=await devices.limit(routerName?50:20).get();
 const matches=routerName?inventory.docs.filter(d=>String(d.data().name||'').toLowerCase()===routerName.toLowerCase()):inventory.docs;
 if(routerName&&matches.length!==1)return matches.length?'Router name is ambiguous. Choose a unique device name.':'Router name not found in the available inventory.';
 const snapshots=await Promise.all(matches.map(d=>root.collection(optical?'opticalStates':'monitorStates').doc(d.id).get()));
 const lines=matches.flatMap((d,i)=>{
  const state=snapshots[i].data(),name=label(d.data().name);
  if(optical){
   if(d.data().opticalPolicy?.interfaceName!==port)return [];
   const sample=state?.latest;
   if(sample?.interfaceName!==port)return [name+' · '+port+' readings unknown'];
   const dbm=n=>Number.isFinite(n)?n.toFixed(3)+' dBm':'Unknown';
   return [name+' · TX '+dbm(sample.txPowerDbm)+' · RX '+(sample.signal==='loss'?'Signal loss':dbm(sample.rxPowerDbm))+
    ' · '+stamp(sample.time)+(now-sample.time>=180000?' · Stale':'')+(d.data().opticalPolicy.enabled===false?' · Paused':'')];
  }
  const time=state?.sampledAt;
  const status=!Number.isFinite(time)?'Unknown':now-time>=180000?'Stale':state.error?'Check failed':'Reporting';
  return [name+' · '+status+' · '+stamp(time)];
 });
 return [optical?port+' optics':'RouterDesk monitoring status',...lines,
  ...(!lines.length?['No matching router readings.']:[]),...(inventory.size===20?['Showing up to 20 routers.']:[])].join('\n');
}

export async function runTelegramAssistant({root,devices,uid,key,record,fetcher=fetch,now=Date.now()}){
 const ref=root.collection('settings').doc('telegramAssistant'),settings=(await ref.get()).data();
 if(!settings?.enabled||record.config?.monitorEnabled!==true||record.config.notifications?.telegram!==true)return;
 const chat=String(record.config.notifications.chatId||'');
 if(!privateId(chat))return;
 const {telegramToken:token}=decryptAutomationSecrets(record,uid,key);
 if(typeof token!=='string'||!/^\d+:[\w-]+$/.test(token))return;
 const send=text=>telegram(token,'sendMessage',{chat_id:chat,text:text.slice(0,3900),link_preview_options:{is_disabled:true}},fetcher);
 const updates=await telegram(token,'getUpdates',{offset:settings.offset||0,limit:20,timeout:0,allowed_updates:['message']},fetcher);
 if(!Array.isArray(updates))throw Error('Unexpected Telegram update response.');
 let handled=0;
 for(const update of updates){
  if(!Number.isSafeInteger(update.update_id)||update.update_id<(settings.offset||0))continue;
  const m=update.message;
  if(m?.chat?.type==='private'&&String(m.chat.id)===chat&&String(m.from?.id)===chat&&
   typeof m.text==='string'&&Number.isFinite(m.date)&&m.date*1000>=now-300000&&handled<3){
   await send(await reply(telegramCommand(m.text),root,devices,now,m.text));
   handled++;
  }
  await ref.set({offset:update.update_id+1},{merge:true});
 }
 const local=new Date(now+8*3600000),day=local.toISOString().slice(0,10);
 if(settings.digest&&local.getUTCHours()===settings.hour&&settings.digestDay!==day){
  await send(await reply('digest',root,devices,now));
  await ref.set({digestDay:day},{merge:true});
 }
}
