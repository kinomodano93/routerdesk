import {saveWatchedComparison} from './subscriber-watch.mjs';
import {isIP} from 'node:net';
import {open,router,summarizePing,pingMilliseconds} from './routeros.mjs';

export async function networkDiagnostics({devices,root,uid,key,body,fetcher}){
 const fail=(message,status)=>({status,data:{error:message}});
 if(typeof body.deviceId!=='string'||! /^[\w-]{1,128}$/.test(body.deviceId))return fail('Select a saved router.',400);
 const device=await devices.doc(body.deviceId).get();
 if(!device.exists)return fail('Router not found.',404);
 const creds=await open(device.data().credential,uid,{DEVICE_CREDENTIAL_KEY:key});
 if(body.action==='internet-latency'){
  const address='8.8.8.8';
  const replies=await router(creds,'tool/ping',fetcher,{address,count:'3',interval:'500ms'},8000);
  return {status:200,data:{address,...summarizePing(replies),checkedAt:Date.now()}};
 }
 if(['pppoe-latency','pppoe-compare'].includes(body.action)){
  const {username,callerId}=body;
  if(typeof username!=='string'||!username||username.length>128||
    callerId!==undefined&&(typeof callerId!=='string'||callerId.length>128))return fail('Choose a PPPoE subscriber.',400);
  const rows=await router(creds,'ppp/active/print',fetcher,{'.proplist':'name,service,caller-id,address,uptime'},8000);
  if(!Array.isArray(rows))return fail('RouterOS did not provide an active session list.',502);
  const matches=rows.filter(row=>row.service==='pppoe'&&row.name===username&&(!callerId||row['caller-id']===callerId));
  if(!matches.length)return fail('No matching active PPPoE session.',404);
  if(matches.length!==1)return fail('Multiple sessions match. Choose a specific caller ID.',409);
  const address=matches[0].address;
  if(typeof address!=='string'||!isIP(address))return fail('RouterOS did not report a valid assigned IP address.',409);
  if(body.action==='pppoe-compare'){
   const probe=async target=>{
    try{
     const rows=await router(creds,'tool/ping',fetcher,{address:target,count:'10',interval:'500ms'},12000);
     return summarizeComparisonPing(rows);
    }catch{return {unavailable:true}}
   };
   const [subscriber,internet]=await Promise.all([probe(address),probe('8.8.8.8')]);
   const data={address,callerId:matches[0]['caller-id']||'',uptime:matches[0].uptime||null,
    subscriber,internet,checkedAt:Date.now()};
   if(root)try{await saveWatchedComparison(root,device.id||body.deviceId,username,data)}
   catch{data.watchSaveFailed=true}
   return {status:200,data};
  }
  const replies=await router(creds,'tool/ping',fetcher,{address,count:'3',interval:'500ms'},8000);
  return {status:200,data:{address,...summarizePing(replies),checkedAt:Date.now()}};
 }
 if(body.action==='neighbors'){
  const rows=await router(creds,'ip/neighbor?.proplist=interface,identity,discovered-by',fetcher,null,8000);
  if(!Array.isArray(rows))return fail('RouterOS did not provide a neighbor list.',502);
  const neighbors=rows.filter(row=>String(row['discovered-by']||'').toLowerCase().split(/[,\s]+/).includes('lldp'))
   .slice(0,100).map(row=>({port:String(row.interface||'').slice(0,128),identity:String(row.identity||'').slice(0,128)}));
  return {status:200,data:{neighbors,limited:rows.length>100,checkedAt:Date.now()}};
 }
 if(body.action!=='reachability')return fail('Unsupported diagnostic action.',400);
 const settings=(await root.collection('settings').doc('automation').get()).data();
 const configured=settings?.config?.pingTarget;
 const targets=[...new Set(['8.8.8.8','1.1.1.1',...(/^[a-zA-Z0-9][a-zA-Z0-9.:-]{0,252}$/.test(configured||'')?[configured]:[])])];
 const results=await Promise.all(targets.map(async address=>{
  try{
   const replies=await router(creds,'tool/ping',fetcher,{address,count:'3',interval:'500ms'},8000);
   return {address,...summarizePing(replies)};
  }catch{return {address,unavailable:true}}
 }));
 return {status:200,data:{results,checkedAt:Date.now()}};
}

export function summarizeComparisonPing(rows){
 if(!Array.isArray(rows))return {unavailable:true};
 const attempts=rows.filter(row=>row&&('time' in row||'status' in row)).slice(0,10);
 if(!attempts.length)return {unavailable:true};
 const values=attempts.map(row=>row.status?null:pingMilliseconds(row.time));
 const replies=values.filter(Number.isFinite);
 const differences=values.flatMap((value,i)=>Number.isFinite(value)&&Number.isFinite(values[i-1])?[Math.abs(value-values[i-1])]:[]);
 const mean=list=>list.length?list.reduce((sum,value)=>sum+value,0)/list.length:null;
 return {sent:attempts.length,received:replies.length,loss:Math.round((attempts.length-replies.length)/attempts.length*100),
  avg:mean(replies),min:replies.length?Math.min(...replies):null,max:replies.length?Math.max(...replies):null,jitter:mean(differences)};
}
