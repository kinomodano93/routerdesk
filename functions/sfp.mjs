import {open,router} from './routeros.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export function opticalNumber(value,unit){
 if(typeof value==='number')return Number.isFinite(value)?value:null;
 if(typeof value!=='string')return null;
 const text=value.trim(),match=/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*(.*)$/.exec(text);
 if(!match||match[2]&&match[2].toLowerCase()!==unit.toLowerCase())return null;
 const n=Number(match[1]);return Number.isFinite(n)?n:null;
}
export function opticalReading(row={}){
 const bool=v=>v===true||v==='true'||v==='yes'?true:v===false||v==='false'||v==='no'?false:null;
 const text=v=>typeof v==='string'&&v.trim()?v.trim().slice(0,128):null;
 const metrics={txPowerDbm:opticalNumber(row['sfp-tx-power'],'dBm'),rxPowerDbm:opticalNumber(row['sfp-rx-power'],'dBm'),temperatureC:opticalNumber(row['sfp-temperature'],'C'),voltageV:opticalNumber(row['sfp-supply-voltage'],'V'),txBiasMa:opticalNumber(row['sfp-tx-bias-current'],'mA')};
 return {...metrics,reported:Object.values(metrics).some(v=>v!==null),modulePresent:bool(row['sfp-module-present']),rxLoss:bool(row['sfp-rx-loss']),txFault:bool(row['sfp-tx-fault']),vendor:text(row['sfp-vendor-name']),partNumber:text(row['sfp-vendor-part-number']),serialNumber:text(row['sfp-vendor-serial']),connector:text(row['sfp-connector-type']),linkStatus:text(row.status)};
}
export async function sfpReadings({devices,uid,key,body,fetcher=fetch,now=()=>Date.now()}){
 if(body.action!=='get'||! /^[A-Za-z0-9_-]{1,128}$/.test(body.deviceId||''))throw fail('Select a device and request optical readings.');
 const doc=await devices.doc(body.deviceId).get();if(!doc.exists)throw fail('Device not found.',404);
 const c=await open(doc.data().credential,uid,{DEVICE_CREDENTIAL_KEY:key});
 const inventory=await router(c,'interface/ethernet?.proplist=.id,name,default-name',fetcher);
 if(!Array.isArray(inventory))throw fail('RouterOS returned an unexpected Ethernet port list.',502);
 const ports=inventory.filter(p=>typeof p.name==='string'&&p.name.length<=128).slice(0,200).map(p=>({name:p.name,defaultName:typeof p['default-name']==='string'?p['default-name'].slice(0,128):null}));
 const selected=body.interfaceName?ports.find(p=>p.name===body.interfaceName):ports.find(p=>/sfp|sfp28|qsfp/i.test(p.defaultName||p.name))||ports[0];
 if(body.interfaceName&&!selected)throw fail('Selected Ethernet port was not found. Refresh the device details.',404);
 if(!selected)return{status:200,data:{deviceId:doc.id,ports,selected:null,checkedAt:now()}};
 const response=await router(c,'interface/ethernet/monitor',fetcher,{numbers:selected.name,once:''});
 const row=Array.isArray(response)?response.find(r=>r.name===selected.name)||(response.length===1&&!response[0].name?response[0]:null):response;
 if(!row||typeof row!=='object'||row.name&&row.name!==selected.name)throw fail('RouterOS did not return readings for the selected port.',502);
 return{status:200,data:{deviceId:doc.id,ports,selected:selected.name,reading:opticalReading(row),checkedAt:now()}};
}
