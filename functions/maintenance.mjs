const OUTAGE_TYPES=new Set(['configuration-change','connection','stale','interfaces','pppoe','pppoe-traffic','ping-check','packet-loss','latency','session-drop','router-reboot','disk-storage']);
const TITLES=new Set(['Device API connection failed','Device data is stale','Interface data unavailable','PPPoE data unavailable','PPPoE traffic unavailable','Ping check failed','Ping packet loss','High ping latency']);
export function publicMaintenance(value){return value&&Number.isFinite(value.until)&&Number.isFinite(value.startedAt)?{startedAt:value.startedAt,until:value.until,note:String(value.note||'').slice(0,160)}:null}
export function maintenanceActive(value,now=Date.now()){return Number.isFinite(value?.until)&&value.until>now}
export function deviceKey(d){return JSON.stringify([String(d.host||'').trim().toLowerCase().replace(/\.$/,''),Number(d.port||443)])}
export async function maintenanceWindows(root){const docs=await root.collection('devices').limit(500).select('host','port','maintenance').get();return docs.docs.map(d=>{const v=d.data();return{key:deviceKey(v),endpoint:v.host+':'+v.port,maintenance:publicMaintenance(v.maintenance)}})}
export function suppressedUntil(event,windows,now=Date.now()){if(!/^(critical-interface:|temperature:|fan-zero:)/.test(event.type||'')&&!OUTAGE_TYPES.has(event.type)&&!(event.type===undefined&&TITLES.has(event.title)))return null;const match=windows.find(w=>event.deviceKey?w.key===event.deviceKey:w.endpoint===event.endpoint);return maintenanceActive(match?.maintenance,now)?match.maintenance.until:null}
export async function setMaintenance({devices,id,action,minutes,note,now=Date.now()}){
 if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id||''))return{status:400,data:{error:'Invalid device ID.'}};
 if(action==='start-maintenance'&&(!Number.isInteger(minutes)||minutes<5||minutes>1440||typeof(note??'')!=='string'||String(note||'').length>160))return{status:400,data:{error:'Choose 5–1440 minutes and a note of at most 160 characters.'}};
 const ref=devices.doc(id),doc=await ref.get();if(!doc.exists)return{status:404,data:{error:'Device not found.'}};
 const maintenance=action==='start-maintenance'?{startedAt:now,until:now+minutes*60000,note:String(note||'').trim()}:null;const previous=publicMaintenance(doc.data().maintenance);await ref.set({maintenance,...(!maintenance&&previous?{lastMaintenance:{...previous,endedAt:Math.min(now,previous.until)}}:{})},{merge:true});return{status:200,data:{id,maintenance}};
}
