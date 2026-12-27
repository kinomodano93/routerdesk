import {temperaturePolicy,temperatureSettings} from './temperature.mjs';
const fail=message=>Object.assign(Error(message),{status:400});
export const metricDefaults={cpu:{warning:80,critical:95,recoveryWarning:75,recoveryCritical:90},memory:{warning:85,critical:95,recoveryWarning:80,recoveryCritical:90},latency:{warning:100,critical:250,recoveryWarning:80,recoveryCritical:200},'packet-loss':{warning:1,critical:50,recoveryWarning:0,recoveryCritical:40}};
export function metricPolicy(type,value={}){
 if(!Object.hasOwn(metricDefaults,type))throw fail('Choose CPU, memory, latency or packet loss.');
 if(!value||typeof value!=='object'||Array.isArray(value))throw fail('Enter a valid policy.');
 const p={enabled:true,...metricDefaults[type],delaySeconds:120,...value},max=type==='latency'?60000:100;
 if(typeof p.enabled!=='boolean'||!['warning','critical','recoveryWarning','recoveryCritical'].every(k=>Number.isFinite(p[k])&&p[k]>=0&&p[k]<=max)||p.warning<=0||p.critical<=p.warning||p.recoveryWarning>=p.warning||p.recoveryCritical>=p.critical||p.recoveryCritical<p.recoveryWarning||!Number.isInteger(p.delaySeconds)||p.delaySeconds<30||p.delaySeconds>900)throw fail('Critical must exceed warning; each recovery threshold must be below its trigger. Use a sustained delay of 30–900 seconds.');
 return Object.fromEntries(['enabled','warning','critical','recoveryWarning','recoveryCritical','delaySeconds'].map(k=>[k,p[k]]));
}
export function evaluateMetric(type,value,at,policy,previous={},now=Date.now()){
 const p=metricPolicy(type,policy),signature=JSON.stringify(p),old=previous.signature===signature?previous:{},max=type==='latency'?60000:100;
 if(!p.enabled)return{signature,known:true,checkedAt:now,severity:null,disabled:true};
 if(!Number.isFinite(value)||value<0||value>max||!Number.isFinite(at)||at>now+5000||now-at>180000||at<(old.checkedAt||0))return{...old,known:false};
 const continuous=Number.isFinite(old.checkedAt)&&at-old.checkedAt<=180000;
 const warningSince=value>=p.warning?(continuous?old.warningSince:null)??at:null,criticalSince=value>=p.critical?(continuous?old.criticalSince:null)??at:null;
 let severity=old.severity||null;
 if(value<=p.recoveryWarning)severity=null;else if(severity==='critical'&&value<=p.recoveryCritical)severity='warning';
 if(criticalSince!==null&&at-criticalSince>=p.delaySeconds*1000)severity='critical';else if(!severity&&warningSince!==null&&at-warningSince>=p.delaySeconds*1000)severity='warning';
 return{signature,known:true,value,checkedAt:at,warningSince,criticalSince,severity};
}
export async function observeMetrics({root,deviceId,policies,values,at,now=Date.now()}){
 if(!policies||typeof policies!=='object')return{};
 const ref=root.collection('metricAlertStates').doc(deviceId);
 return root.firestore.runTransaction(async tx=>{const old=(await tx.get(ref)).data()||{},state={...old},result={};for(const type of Object.keys(values)){if(!Object.hasOwn(policies,type))continue;try{result[type]=evaluateMetric(type,values[type],at,policies[type],old[type],now);if(result[type].known)state[type]=result[type]}catch{result[type]={known:false}}}tx.set(ref,state);return result});
}
export async function metricSettings({devices,body}){
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(body.deviceId||''))throw fail('Select a device.');
 const ref=devices.doc(body.deviceId),doc=await ref.get();if(!doc.exists)throw Object.assign(Error('Device not found.'),{status:404});
 const type=body.type,temp=type==='temperature',validate=p=>temp?temperaturePolicy(p):metricPolicy(type,p),saved=temp?doc.data().temperaturePolicy:doc.data().metricPolicies?.[type];
 if(body.action==='get')return{status:200,data:{policy:validate(saved),configured:!!saved}};
 const policy=validate(body.policy);
 if(body.action==='preview'){
  if(!Number.isFinite(body.value)||body.value<0||body.value>(temp?150:type==='latency'?60000:100)||!Number.isInteger(body.durationSeconds)||body.durationSeconds<0||body.durationSeconds>900)throw fail('Enter a valid preview reading and duration of 0–900 seconds.');
  const severity=!policy.enabled?null:body.durationSeconds<policy.delaySeconds?null:body.value>=policy.critical?'critical':body.value>=policy.warning?'warning':null;
  return{status:200,data:{policy,preview:{severity,pending:policy.enabled&&body.value>=policy.warning&&body.durationSeconds<policy.delaySeconds,remainingSeconds:Math.max(0,policy.delaySeconds-body.durationSeconds),value:body.value,durationSeconds:body.durationSeconds},note:'Simulation from a normal state with continuous readings. No rule, incident or notification was saved.'}};
 }
 if(body.action!=='save')throw fail('Choose get, preview or save.');
 if(temp)return temperatureSettings({devices,body:{...body,policy}});
 await ref.firestore.runTransaction(async tx=>{const latest=await tx.get(ref);if(!latest.exists)throw Object.assign(Error('Device not found.'),{status:404});tx.set(ref,{metricPolicies:{...(latest.data().metricPolicies||{}),[type]:policy}},{merge:true})});
 return{status:200,data:{policy}};
}
