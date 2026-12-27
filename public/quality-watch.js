function mountIncidentComparison(panel,summaries){
 const eligible=summaries.filter(item=>item.deviceId&&summaries.some(other=>other!==item&&other.deviceId===item.deviceId));
 if(!eligible.length)return;
 const section=document.createElement('section');
 section.className='card';
 section.innerHTML='<h3>Compare outages</h3><div class="tool-controls"><label>First outage<select></select></label><label>Second outage<select></select></label></div><div data-comparison></div>';
 const [first,second]=section.querySelectorAll('select');
 const label=item=>item.deviceName+' · '+pppTrendTime(item.start);
 first.replaceChildren(...eligible.map((item,i)=>new Option(label(item),i)));
 function draw(){
  const a=eligible[Number(first.value)],b=eligible[Number(second.value)];
  if(!a||!b||a===b)return;
  const rows=[
   ['Observed',a,b,x=>pppTrendTime(x.start)],
   ['Recovery',a,b,x=>x.end===null?'Open':pppTrendTime(x.end)],
   ['SFP+ RX before outage',a,b,x=>x.optical?x.optical.port+' · '+x.optical.rx+' dBm · '+pppTrendTime(x.optical.time):'Unknown'],
   ['Packet loss after recovery',a,b,x=>Number.isFinite(x.after?.pingLoss)?x.after.pingLoss+'% · '+pppTrendTime(x.after.time):'Unknown'],
   ['PPPoE sessions before',a,b,x=>x.before?.count??'Unknown'],
   ['PPPoE sessions after',a,b,x=>x.after?.count??'Unknown']
  ];
  section.querySelector('[data-comparison]').innerHTML=toolsTable(['Evidence','First outage','Second outage'],
   rows.map(([name,left,right,value])=>[name,value(left),value(right)].map(x=>esc(String(x)))));
 }
 function choose(){
  const item=eligible[Number(first.value)];
  second.replaceChildren(...eligible.flatMap((other,i)=>other!==item&&other.deviceId===item.deviceId?[new Option(label(other),i)]:[]));
  draw();
 }
 first.onchange=choose;
 second.onchange=draw;
 panel.append(section);
 choose();
}

(() => {
 const form=$('diag-form');
 if(!form)return;
 const section=document.createElement('section');
 section.className='card';
 section.style.marginBottom='16px';
 section.innerHTML='<h2>Subscriber Quality Watch</h2><p class="tool-note">Pin a subscriber session to save future manual comparisons across browsers. Owners can enable scheduled comparisons for pinned sessions. RouterDesk checks at most one watched session every five minutes across the workspace.</p><div class="tool-controls"><button type="button" class="btn" data-action="get">Load watchlist</button><button type="button" class="btn" data-action="pin">Pin selected session</button><button type="button" class="btn" data-action="unpin">Unpin selected session</button><button type="button" class="btn" data-action="schedule">Toggle scheduled check for selected session</button><button type="button" class="btn" data-action="failures">Read recent PPPoE login failures</button></div><p role="status"></p><div data-watch-results></div><div data-failure-results></div>';
 form.after(section);
 const status=section.querySelector('[role="status"]'),watch=section.querySelector('[data-watch-results]'),failures=section.querySelector('[data-failure-results]');
 let version=0,loadedRows=[];
 const table=(headers,rows)=>toolsTable(headers,rows.map(row=>row.map(value=>esc(String(value)))));
 function render(data){
  loadedRows=data.rows;
  const rows=data.rows.flatMap(row=>{
   const display=row.samples.length?row.samples.slice(0,5):[null];
   const latest=row.samples.slice(0,3),baseline=row.samples.slice(3).map(s=>s.subscriber.avg).filter(Number.isFinite).sort((a,b)=>a-b);
   const median=baseline.length>=5?baseline[Math.floor(baseline.length/2)]:null;
   const degraded=median!==null&&latest.length===3&&latest.every(s=>Number.isFinite(s.subscriber.avg)&&s.subscriber.avg>=median+10);
   return display.map((sample,i)=>[row.username+(row.scheduled?' · Scheduled':''),row.callerId||'—',
    sample?formatWorkspaceDateTime(sample.checkedAt):'Awaiting a comparison',
    Number.isFinite(sample?.subscriber.avg)?sample.subscriber.avg.toFixed(2)+' ms':'Unknown',
    Number.isFinite(sample?.subscriber.loss)?sample.subscriber.loss+'%':'Unknown',
    Number.isFinite(sample?.internet.avg)?sample.internet.avg.toFixed(2)+' ms':'Unknown',
    i===0&&degraded?'Last 3 checks ≥10 ms above baseline':'—']);
  });
  watch.innerHTML='<p>Past 15 minutes · '+esc(String(data.lossAccounts))+' watched accounts with packet loss · '+
   esc(String(data.reconnectAccounts))+' accounts observed connecting'+(data.eventsLimited?' (partial)':'')+
   '. Multiple observations on the same router warrant a shared-path check.</p>'+
   (rows.length?table(['Subscriber','Caller ID','Checked','Subscriber RTT','Subscriber loss','Internet RTT','Baseline change'],rows):'<p>No pinned sessions.</p>');
 }
 async function request(action){
  const {deviceId,username,callerId}=diagnosticSelection();
  if(!firebaseUser||!deviceId){status.textContent='Select a router first.';return}
  if(action!=='get'&&!['owner','operator'].includes(workspaceRole)){status.textContent='An owner or operator can run this action.';return}
  if(['pin','unpin','schedule'].includes(action)&&(!username||!callerId)){
   status.textContent='Choose a subscriber with an exact caller ID.';return;
  }
  const attempt=++version,actor=firebaseUser,workspace=workspaceId;
  const current=()=>attempt===version&&firebaseUser===actor&&workspaceId===workspace&&page==='PPPoE diagnostics'&&diagnosticSelection().deviceId===deviceId;
  status.textContent='Loading…';
  try{
   if(action==='schedule'&&workspaceRole!=='owner')throw Error('Only the owner can change scheduled checks.');
   if(action==='schedule'&&!loadedRows.some(row=>row.username===username&&row.callerId===callerId))throw Error('Load the watchlist and pin this session first.');
   const enabled=!loadedRows.find(row=>row.username===username&&row.callerId===callerId)?.scheduled;
   const data=await api('subscriber-watch',{action,deviceId,username,callerId,...(action==='schedule'?{enabled}:{})},AbortSignal.timeout(20000));
   if(!current())return;
   if(action==='failures'){
    failures.innerHTML='<h3>Recent PPPoE login failures</h3><p>Counts from the latest saved router log entries. Unattributed failures are grouped together.</p>'+
     (data.groups.length?table(['Account','Failures','Latest router log time'],data.groups.map(group=>[group.user,group.count,group.latest])):'<p>No matching log entries.</p>');
   }else if(action==='get')render(data);
   else{await request('get');return}
   status.textContent='';
  }catch(error){if(current())status.textContent=error.message}
 }
 section.onclick=event=>{const action=event.target.closest('[data-action]')?.dataset.action;if(action)void request(action)};
 $('diag-device').addEventListener('change',()=>{++version;loadedRows=[];watch.replaceChildren();failures.replaceChildren();status.textContent=''});
 window.addEventListener('routerdesk-watch-comparison',()=>{if(page==='PPPoE diagnostics')void request('get')});
})();
