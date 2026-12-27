import {createHash} from 'node:crypto';
import {invokeDevice} from './monitoring.mjs';

const fail=(message,status=400)=>Object.assign(Error(message),{status});
const watchId=(username,callerId)=>createHash('sha256').update(JSON.stringify([username,callerId])).digest('hex');
const refFor=(root,id)=>root.collection('subscriberWatch').doc(id);

export async function saveWatchedComparison(root,deviceId,username,data){
 const ref=refFor(root,deviceId),id=watchId(username,data.callerId||'');
 await root.firestore.runTransaction(async tx=>{
  const rows=(await tx.get(ref)).data()?.rows||[];
  const row=rows.find(item=>item.id===id);
  if(!row)return;
  const {checkedAt,subscriber,internet}=data;
  row.samples=[{checkedAt,subscriber,internet},...row.samples].slice(0,30);
  tx.set(ref,{rows});
 });
}

export async function subscriberWatch({root,devices,uid,key,role,body}){
 const {deviceId,action}=body;
 if(typeof deviceId!=='string'||! /^[\w-]{1,128}$/.test(deviceId))throw fail('Select a saved router.');
 const device=await devices.doc(deviceId).get();
 if(!device.exists)throw fail('Router not found.',404);
 const ref=refFor(root,deviceId);
 if(action==='get'){
  const rows=(await ref.get()).data()?.rows||[];
  const recent=rows.filter(row=>row.samples.some(s=>s.checkedAt>=Date.now()-900000&&s.subscriber?.loss>0));
  const cutoff=Date.now()-900000;
  const events=await device.ref.collection('rdEvents').where('time','>=',cutoff).orderBy('time','desc').limit(20).get();
  const reconnects=new Set(events.docs.flatMap(doc=>doc.data().events||[])
   .filter(event=>event.time>=cutoff&&event.type==='connected').map(event=>event.username).filter(Boolean));
  return {status:200,data:{rows,lossAccounts:new Set(recent.map(row=>row.username)).size,
   reconnectAccounts:reconnects.size,eventsLimited:events.size===20}};
 }
 if(!['owner','operator'].includes(role))throw fail('Only owners and operators can update the watchlist or read logs.',403);
 if(action==='failures'){
  const {entries}=await invokeDevice(uid,device.data().credential,key,'logs');
  const groups=new Map();
  for(const entry of (entries||[]).slice(0,200)){
   if(!/ppp|radius/i.test(entry.topics)||!/authentication failed|login failed|access.reject/i.test(entry.message))continue;
   const match=entry.message.match(/\buser(?:name)?[ =:]+([\w.@-]{1,128})\s+(?:authentication|login) failed/i);
   const user=match?.[1]||'Unattributed';
   const group=groups.get(user)||{user,count:0,latest:String(entry.time||'').slice(0,64)};
   group.count++;
   groups.set(user,group);
  }
  return {status:200,data:{groups:[...groups.values()].sort((a,b)=>b.count-a.count)}};
 }
 if(!['pin','unpin','schedule'].includes(action))throw fail('Unsupported watchlist action.');
 const {username,callerId}=body;
 if(typeof username!=='string'||!username.trim()||username.length>128||typeof callerId!=='string'||callerId.length>128)
  throw fail('Select a subscriber and exact caller ID.');
 const id=watchId(username,callerId);
 const rows=await root.firestore.runTransaction(async tx=>{
  let rows=(await tx.get(ref)).data()?.rows||[];
  if(action==='unpin')rows=rows.filter(row=>row.id!==id);
  else if(action==='schedule'){
   if(role!=='owner'||typeof body.enabled!=='boolean')throw fail('Only the owner can change scheduled checks.',403);
   const row=rows.find(item=>item.id===id);
   if(!row)throw fail('Pin this session first.',409);
   row.scheduled=body.enabled;
  }
  else if(!rows.some(row=>row.id===id)){
   if(rows.length>=20)throw fail('A router can watch up to 20 subscriber sessions.');
   rows.push({id,username,callerId,samples:[]});
  }
  tx.set(ref,{rows});
  return rows;
 });
 return {status:200,data:{rows}};
}
