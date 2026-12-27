function mountDeviceOperations(){
 const host=$('tools-body'),epoch=toolsEpoch,user=firebaseUser,scope=workspaceId;
 const current=()=>host.isConnected&&epoch===toolsEpoch&&user===firebaseUser&&scope===workspaceId&&page==='Device operations';
 host.innerHTML='<div class="tool-controls"><label>Router<select data-router></select></label><button class="btn" type="button" data-load>Load router</button><button class="btn" type="button" data-export>Export support bundle</button></div><div data-evidence></div><form hidden><div class="tool-controls"><label><input type="checkbox" name="track"> Record device changes every 15 minutes</label><label>Rollout batch<input name="batch" maxlength="60" placeholder="Pilot"></label><label>Planned RouterOS version<input name="version" maxlength="60"></label><label>Rollout stage<select name="stage"><option value="planned">Planned</option><option value="upgraded">Upgrade performed</option><option value="passed">Checks passed</option><option value="failed">Checks failed</option></select></label><label>Post-upgrade notes<input name="notes" maxlength="500"></label></div><h3>Network service inventory</h3><p>Enter one service per line as Name | VLAN | Uplink | PPPoE service.</p><textarea name="services" rows="5" style="width:100%" maxlength="9000"></textarea><button class="btn primary">Save device plan</button></form>';
 const select=host.querySelector('select'),form=host.querySelector('form'),evidence=host.querySelector('[data-evidence]');
 const download=host.querySelector('[data-export]');
 download.hidden=workspaceRole==='viewer';
 select.innerHTML=toolDeviceOptions();
 let generation=0;
 const when=time=>Number.isFinite(time)?formatWorkspaceDateTime(time):'Unknown';
 function show(data){
  const plan=data.plan||{},backup=data.verifiedBackup,m=data.monitoring;
  evidence.innerHTML='<h2>Firmware rollout</h2><p>'+esc([plan.batch||'No batch',plan.version||'No planned version',plan.stage||'No stage',data.version?'Observed RouterOS '+data.version:'RouterOS version unknown'].join(' · '))+'</p>'+
   '<p>'+esc('Last verified Drive copy '+when(backup?.verifiedAt)+' · Monitoring '+m.status+' · Last successful check '+when(m.success))+'</p>'+
   '<h3>Network services</h3>'+toolsTable(['Service','VLAN','Uplink','PPPoE'],(plan.services||[]).map(row=>[row.name,row.vlan,row.uplink,row.pppoe].map(esc)))+
   '<h3>Device change history</h3><p>'+esc(data.track?'Latest observation '+when(data.checkedAt):'Collection disabled')+'</p>'+
   toolsTable(['Observed','Field','Before','After'],data.changes.map(row=>[when(row.time),row.field,JSON.stringify(row.before),JSON.stringify(row.after)].map(esc)));
  form.hidden=workspaceRole!=='owner';
  form.elements.track.checked=data.track;
  for(const field of ['batch','version','notes'])form.elements[field].value=plan[field]||'';
  form.elements.stage.value=plan.stage||'planned';
  form.elements.services.value=(plan.services||[]).map(row=>[row.name,row.vlan,row.uplink,row.pppoe].join(' | ')).join('\n');
 }
 async function request(action,extra={}){
  const deviceId=select.value,id=++generation;
  if(!deviceId){toolStatus('Select a router.');return}
  toolStatus('Loading device records…');
  try{
   const data=await api('device-operations',{action,deviceId,...extra},AbortSignal.timeout(20000));
   if(!current()||id!==generation||select.value!==deviceId)return;
   if(action==='save'){await request('get');return}
   if(action==='get')show(data);
   if(action==='bundle'){
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;link.download='routerdesk-support-bundle.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
   }
   toolStatus(action==='bundle'?'Support bundle downloaded.':'');
  }catch(error){if(current()&&id===generation)toolStatus(error.message)}
 }
 select.onchange=()=>{evidence.replaceChildren();form.hidden=true;void request('get')};
 host.querySelector('[data-load]').onclick=()=>request('get');
 download.onclick=()=>request('bundle');
 form.onsubmit=event=>{
  event.preventDefault();
  const f=form.elements;
  const services=f.services.value.split('\n').filter(line=>line.trim()).map(line=>{
   const [name,vlan='',uplink='',pppoe='']=line.split('|').map(value=>value.trim());
   return {name,vlan,uplink,pppoe};
  });
  void request('save',{track:f.track.checked,services,batch:f.batch.value,version:f.version.value,stage:f.stage.value,notes:f.notes.value});
 };
 toolStatus('Select a router to review its records.');
}
if(location.pathname.replace(/\/+$/,'')==='/device-operations')routeCurrentDevicePage('none');
