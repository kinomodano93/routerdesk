import {validateGroupFilter} from './device-groups.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export const personalPreferenceDefaults=()=>({theme:'system',palette:'slate-teal',density:'comfortable',landingPage:'Overview',defaultGroup:'all',timezone:'Asia/Manila',clock:'12h',bandwidth:'auto',alertToasts:true,overviewLayout:null});
const overviewCards = ['monitoring-status-card','interface-traffic-card','overview-pppoe','network-traffic-card'];
function validateOverviewLayout(layout){
 if(layout===null)return null;
 if(!layout||typeof layout!=='object'||Array.isArray(layout)||Object.keys(layout).some(key=>!['order','hidden'].includes(key)))throw fail('Invalid dashboard layout.');
 const {order,hidden}=layout;
 const valid=list=>Array.isArray(list)&&list.length<=overviewCards.length&&new Set(list).size===list.length&&list.every(id=>overviewCards.includes(id));
 if(!valid(order)||order.length!==overviewCards.length||!valid(hidden)||hidden.length===overviewCards.length)throw fail('Order the dashboard cards and keep at least one visible.');
 return {order,hidden};
}
export function validatePersonalPreferences(input){if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!Object.hasOwn(personalPreferenceDefaults(),k)))throw fail('Unsupported personal preference.');const p={...personalPreferenceDefaults(),...input};for(const [key,values]of Object.entries({theme:['system','light','dark'],palette:['slate-teal', 'ocean-blue', 'forest-green', 'royal-purple', 'amber-gold', 'sunset-orange', 'rose', 'arctic-cyan', 'indigo', 'graphite'],density:['comfortable','compact'],landingPage:['Overview','Devices','PPPoE','Alerts','Latency','Incident timeline','Health reports','Settings'],clock:['12h','24h'],bandwidth:['auto','mbps','gbps']}))if(!values.includes(p[key]))throw fail('Choose a valid '+key+' preference.');if(typeof p.alertToasts!=='boolean')throw fail('Choose whether alert toasts are enabled.');p.overviewLayout=validateOverviewLayout(p.overviewLayout);p.defaultGroup=validateGroupFilter(p.defaultGroup);if(typeof p.timezone!=='string'||p.timezone.length>64)throw fail('Choose a valid timezone.');try{p.timezone=new Intl.DateTimeFormat('en',{timeZone:p.timezone}).resolvedOptions().timeZone}catch{throw fail('Choose a valid timezone.')}return p}
// Validate stored fields independently so older account documents can still be read and updated.
function readStoredPreferences(value){
 const defaults=personalPreferenceDefaults();
 if(!value||typeof value!=='object'||Array.isArray(value))return defaults;
 for(const key of Object.keys(defaults)){
  if(!Object.hasOwn(value,key))continue;
  try{defaults[key]=validatePersonalPreferences({[key]:value[key]})[key]}catch{
   // Keep the default for an obsolete or invalid stored value.
  }
 }
 return defaults;
}

export async function personalPreferences({root,actorUid,body,now=Date.now()}){
 if(typeof actorUid!=='string'||!actorUid||actorUid.length>128||actorUid.includes('/'))throw fail('Verified account context is required.',401);
 const {action}=body;
 if(!['get','save','reset'].includes(action)||Object.keys(body).some(key=>key!=='action'&&(action!=='save'||key!=='preferences')))throw fail('Use personal preferences get, save or reset.');
 const ref=root.collection('userPreferences').doc(actorUid);
 if(action==='get'){
  const saved=(await ref.get()).data();
  return{status:200,data:{preferences:readStoredPreferences(saved?.preferences),updatedAt:saved?.updatedAt||null,
   notificationsReadAt:Number(saved?.notificationsReadAt)||0}};
 }
 let updates={};
 if(action==='save'){
  const validated=validatePersonalPreferences(body.preferences);
  updates=Object.fromEntries(Object.keys(body.preferences).map(key=>[key,validated[key]]));
 }
 const preferences=await root.firestore.runTransaction(async tx=>{
  const saved=(await tx.get(ref)).data();
  const next=action==='reset'?personalPreferenceDefaults():{...readStoredPreferences(saved?.preferences),...updates};
  tx.set(ref,{preferences:next,updatedAt:now},{merge:true});
  return next;
 });
 return{status:200,data:{preferences,updatedAt:now}};
}
