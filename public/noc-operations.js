(() => {
 const bar=document.createElement('div');
 bar.className='tool-controls';
 bar.innerHTML='<button type="button" class="btn" data-open>Open NOC wallboard</button><button type="button" class="btn" data-close hidden>Exit wallboard</button><button type="button" class="btn" data-full hidden>Full screen</button><span role="status"></span>';
 $('overview').prepend(bar);
 const open=bar.querySelector('[data-open]'),close=bar.querySelector('[data-close]'),full=bar.querySelector('[data-full]'),clock=bar.querySelector('[role=status]');
 const wall=document.createElement('section');
 wall.className='noc-wallboard-details';
 wall.hidden=true;
 bar.after(wall);
 const maintenance=document.createElement('section');
 maintenance.className='card';
 maintenance.innerHTML='<h2>Maintenance countdown</h2><p role="status"></p><div></div>';
 $('devicesection').append(maintenance);
 const timestamp=value=>Number.isFinite(value)?formatWorkspaceDateTime(value):'Unknown';
 const table=(headers,rows)=>toolsTable(headers,rows.map(row=>row.map(value=>esc(String(value)))));
 const power=value=>Number.isFinite(value)?value.toFixed(3)+' dBm':'Unknown';
 let owner=null,scope='',snapshot=null,lastAttempt=0,pending=false,error='';
 function exit(){
  document.documentElement.classList.remove('noc-wallboard');
  wall.hidden=close.hidden=full.hidden=true;
  open.hidden=false;
  clock.textContent='';
  if(document.fullscreenElement===document.documentElement)void document.exitFullscreen?.().catch(()=>{});
 }
 close.onclick=exit;
 full.onclick=()=>document.documentElement.requestFullscreen?.().catch(()=>{clock.textContent='Full screen is unavailable in this browser.'});
 open.onclick=async()=>{
  if(!firebaseUser)return;
  await refresh();
  if(page!=='Overview'||!firebaseUser)return;
  document.documentElement.classList.add('noc-wallboard');
  wall.hidden=close.hidden=full.hidden=false;open.hidden=true;
  void refresh(true);
 };
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!document.fullscreenElement&&document.documentElement.classList.contains('noc-wallboard'))exit();
 });
 function draw(){
  const now=Date.now();
  const windows=(snapshot?.routers||[]).filter(row=>row.maintenance);
  const rows=windows.map(row=>{
   const m=row.maintenance,minutes=Math.max(0,Math.ceil((m.end-now)/60000));
   return [row.name,minutes?'Ends in '+minutes+' min':m.recovered?'Successful check after window':'Awaiting successful check',
    timestamp(m.end),timestamp(m.recoveredAt)];
  });
  maintenance.querySelector('div').innerHTML=rows.length?table(['Router','Maintenance status','Window end','Post-window success'],rows):'';
  maintenance.querySelector('p').textContent=error||(snapshot?(rows.length?'Saved monitoring checks.':'No active or recently ended windows.'):'Waiting for saved monitoring data.');
  if(wall.hidden)return;
  const stale=snapshot&&now-snapshot.checkedAt>180000;
  clock.textContent=(snapshot?'Last summary refresh '+timestamp(snapshot.checkedAt):'Waiting for first summary')+(stale?' · Stale':'')+(error?' · '+error:'');
  if(!snapshot)return;
  const live=currentTraffic();
  const traffic=live?'RX '+formatTrafficRate(live.rx)+' · TX '+formatTrafficRate(live.tx)+(live.retained?' · Retained':live.partial?' · Partial':''):'Traffic unavailable';
  wall.innerHTML='<h2>NOC wallboard</h2><p>'+esc(traffic)+'</p>'+
   '<div class="noc-wallboard-grid"><section class="card"><h3>Router health</h3>'+table(['Router','Status','Observed'],snapshot.routers.map(row=>[
    row.name,Number.isFinite(row.time)&&now-row.time>180000?'Stale':row.status,timestamp(row.time)]))+
   '</section><section class="card"><h3>Active incidents</h3>'+
   (snapshot.alerts.length?table(['Router','Incident','Observed'],snapshot.alerts.slice(0,15).map(row=>[row.name,row.severity+' · '+row.title,timestamp(row.time)])):'<p>No saved active incidents.</p>')+
   '</section><section class="card"><h3>SFP+ optics</h3>'+table(['Router / port','TX','RX','Observed'],snapshot.routers.filter(row=>row.optics).map(row=>[
    row.name+' · '+row.optics.port,power(row.optics.tx),row.optics.signal==='loss'?'Signal loss':power(row.optics.rx),
    timestamp(row.optics.time)+(now-row.optics.time>180000?' · Stale':'')]))+
   '</section><section class="card"><h3>Maintenance</h3>'+
   (rows.length?table(['Router','Status','End','Success'],rows):'<p>No active or recently ended windows.</p>')+'</section></div>'+
   (snapshot.limited||snapshot.alerts.length>15?'<p class="tool-note">Showing a limited set of saved records.</p>':'');
 }
 async function refresh(force=false){
  if(owner!==firebaseUser||scope!==workspaceId){
   owner=firebaseUser;scope=workspaceId;snapshot=null;lastAttempt=0;error='';exit();
   wall.replaceChildren();
  }
  if(!owner||document.hidden||wall.hidden&&page!=='Devices')return;
  draw();
  if(pending||!force&&Date.now()-lastAttempt<60000)return;
  pending=true;lastAttempt=Date.now();
  const user=owner,workspace=scope;
  try{
   const data=await api('noc-tools',{action:'snapshot'},AbortSignal.timeout(15000));
   if(firebaseUser===user&&workspaceId===workspace){snapshot=data;error='';draw()}
  }catch(e){if(firebaseUser===user&&workspaceId===workspace){error=e.message;draw()}}
  finally{pending=false}
 }
 const originalNavigate=navigate;
 navigate=function(name,mode){if(name!=='Overview')exit();originalNavigate(name,mode);void refresh()};
 setInterval(()=>void refresh(),5000);
 const style=document.createElement('style');
 style.textContent='.noc-wallboard #app-sidebar,.noc-wallboard main>header,.noc-wallboard .titlebar,.noc-wallboard .noc-strip,.noc-wallboard #overview #monitoring-status-card,.noc-wallboard #overview #interface-traffic-card,.noc-wallboard #overview #overview-pppoe{display:none!important}.noc-wallboard main{margin:0!important}.noc-wallboard #network-traffic-card{display:block!important}.noc-wallboard #overview>.overview-traffic-row:has(#network-traffic-card){display:grid!important}.noc-wallboard-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-block:12px}.noc-wallboard-grid .card{min-width:0}@media(max-width:760px){.noc-wallboard-grid{grid-template-columns:1fr}}';
 document.head.append(style);
})();

(() => {
 const panel=document.createElement('section');
 panel.className='card';
 panel.innerHTML='<h2>Critical incident escalation</h2><p>Send a Telegram reminder when a critical incident remains unacknowledged. Enable background monitoring and Telegram notifications.</p><form class="tool-controls"><label><input name="enabled" type="checkbox"> Enable escalation</label><label>Wait (minutes)<input type="number" name="minutes" min="5" max="1440" value="30" required></label><button class="btn" type="button" data-load>Load settings</button><button class="btn primary" disabled>Save escalation</button></form><p role="status"></p>';
 $('automation-section').append(panel);
 const form=panel.querySelector('form'),status=panel.querySelector('p[role=status]'),load=panel.querySelector('[data-load]'),save=form.querySelector('button:not([type])');
 let loaded='',busy=false;
 const scope=()=>JSON.stringify([firebaseUser?.uid,workspaceId]);
 async function request(action){
  const current=scope();
  if(busy||!firebaseUser||workspaceRole!=='owner'||action==='escalation-save'&&loaded!==current)return;
  busy=true;load.disabled=save.disabled=true;
  try{
   const result=await api('noc-tools',{action,...(action==='escalation-save'?{
    enabled:form.elements.enabled.checked,minutes:form.elements.minutes.valueAsNumber}:{})},AbortSignal.timeout(15000));
   if(scope()!==current)return;
   loaded=current;form.elements.enabled.checked=result.enabled;form.elements.minutes.value=result.minutes;
   status.textContent=action==='escalation-save'?'Escalation settings saved.':'Settings loaded.';
  }catch(error){if(scope()===current)status.textContent=error.message}
  finally{busy=false;load.disabled=false;save.disabled=loaded!==scope()}
 }
 load.onclick=()=>request('escalation-get');
 form.onsubmit=event=>{event.preventDefault();void request('escalation-save')};
})();

(() => {
 const panel=document.createElement('section');
 panel.className='card';
 panel.innerHTML='<h2>Restore drill log</h2><p>Record a restore you performed manually on a spare router.</p><button type="button" class="btn" data-load>Load drills for selected router</button><p role="status"></p><form class="tool-controls" hidden><label>Backup<select name="backup" required></select></label><label>Spare router<input name="spare" maxlength="100" required></label><label>Tested at (PHT)<input name="tested" type="datetime-local" required></label><label>Outcome<select name="outcome"><option value="passed">Passed</option><option value="partial">Partial</option><option value="failed">Failed</option></select></label><label>Notes<input name="notes" maxlength="500"></label><button class="btn primary">Record drill</button></form><div data-rows></div>';
 $('backups-section').append(panel);
 const form=panel.querySelector('form'),status=panel.querySelector('[role=status]'),rows=panel.querySelector('[data-rows]'),load=panel.querySelector('[data-load]');
 let loaded='',busy=false,draft=null,version=0;
 const selected=()=>$('backup-device').value;
 const scope=()=>JSON.stringify([firebaseUser?.uid,workspaceId,selected()]);
 async function request(action,extra={}){
  if(busy||!firebaseUser)return;
  const deviceId=selected(),current=scope(),id=++version;
  if(!deviceId||deviceId==='all'){status.textContent='Select a router in Backups first.';return}
  busy=true;load.disabled=true;
  const submit=form.querySelector('button');submit.disabled=true;
  status.textContent='Loading restore drill log…';
  try{
   const data=await api('noc-tools',{action,deviceId,...extra},AbortSignal.timeout(15000));
   if(current!==scope()||version!==id)return;
   loaded=current;
   if(action==='record-drill'){form.reset();draft=null}
   form.elements.backup.replaceChildren(...data.backups.map(b=>new Option(b.filename||b.id,b.id)));
   form.hidden=!['owner','operator'].includes(workspaceRole)||!data.backups.length;
   rows.innerHTML=data.drills.length?toolsTable(['Tested','Backup','Spare router','Outcome','Recorded by','Notes'],data.drills.map(row=>[
    formatWorkspaceDateTime(row.testedAt),row.backupName,row.spare,row.outcome,row.actor,row.notes||'—'].map(value=>esc(String(value))))):'<p>No drills recorded.</p>';
   status.textContent=action==='record-drill'?'Restore drill recorded.':'';
  }catch(error){if(current===scope()&&version===id)status.textContent=error.message}
  finally{busy=false;load.disabled=submit.disabled=false}
 }
 $('backup-device').addEventListener('change',()=>{version++;loaded='';draft=null;form.hidden=true;rows.replaceChildren();status.textContent=''});
 load.onclick=()=>request('drills');
 form.onsubmit=event=>{
  event.preventDefault();
  if(loaded!==scope())return;
  const f=form.elements,payload={backupId:f.backup.value,spare:f.spare.value,testedAt:Date.parse(f.tested.value+'+08:00'),outcome:f.outcome.value,notes:f.notes.value};
  const signature=JSON.stringify(payload);
  if(draft?.signature!==signature)draft={signature,id:crypto.randomUUID()};
  void request('record-drill',{...payload,requestId:draft.id});
 };
})();
