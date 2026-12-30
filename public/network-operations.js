function mountNetworkOperations(){
 const container=$('tools-body'),epoch=toolsEpoch,user=firebaseUser;
 const current=()=>container.isConnected&&toolsEpoch===epoch&&firebaseUser===user&&page==='Network operations';
 const owner=workspaceRole==='owner';
 container.innerHTML='<div class="tool-controls"><label>Router<select data-router></select></label><button class="btn" data-load>Load records</button><button class="btn" data-pools>Check PPPoE pools</button><button class="btn" data-export disabled>Export weekly report</button></div><form class="tool-controls" hidden><label><input type="checkbox" name="enabled"> Collect every 5 minutes</label><label>Gateway IPv4<input name="gateway" maxlength="15" placeholder="Optional"></label><label>Primary interface<input name="primary" maxlength="128" placeholder="WAN3"></label><label>Backup interface<input name="backup" maxlength="128" placeholder="Optional"></label><label>Capacity in Mbps<input name="capacity" type="number" min="0" max="1000000" value="0" required></label><label>Busy threshold (%)<input name="threshold" type="number" min="1" max="100" value="80" required></label><button class="btn primary">Save router settings</button></form><div data-pool-results></div><div data-results></div>';
 const selector=container.querySelector('[data-router]'),results=container.querySelector('[data-results]');
 const pools=container.querySelector('[data-pool-results]'),form=container.querySelector('form');
 const exportButton=container.querySelector('[data-export]'),poolButton=container.querySelector('[data-pools]');
 selector.innerHTML=toolDeviceOptions();
 poolButton.hidden=workspaceRole==='viewer';
 let version=0,reportRows=[];
 const date=value=>Number.isFinite(value)?formatWorkspaceDateTime(value):'Unknown';
 const measured=(value,unit='')=>Number.isFinite(value)?String(value)+unit:'Unknown';
 const table=(title,headers,rows)=>'<h2>'+esc(title)+'</h2>'+toolsTable(headers,rows.map(row=>row.map(esc)));
 function render(data){
  const {settings,observations,hours,outages,start,end}=data;
  form.hidden=!owner;
  for(const key of ['gateway','primary','backup','capacity','threshold'])form.elements[key].value=settings?.[key]??({capacity:0,threshold:80}[key]??'');
  form.elements.enabled.checked=settings?.enabled===true;
  const capacity=settings?.capacity,threshold=settings?.threshold;
  const speed=hour=>Math.max(hour.rx,hour.tx);
  const known=hours.filter(hour=>Number.isFinite(hour.rx)&&Number.isFinite(hour.tx));
  const busy=capacity>0?known.filter(hour=>speed(hour)/capacity*100>=threshold):[];
  const completed=observations.filter(sample=>sample.time>=start&&sample.time<end);
  const losses=hours.reduce((sum,hour)=>sum+hour.lossSum,0),lossCount=hours.reduce((sum,hour)=>sum+hour.lossCount,0);
  const availability=name=>completed.filter(sample=>Number.isFinite(sample.services[name])).length;
  const summary=[
   ['Period',date(start)+' through '+date(end)],
   ['Recorded outage alerts',outages.length+(data.limited?' (partial result)':'')],
   ['Average saved ICMP packet loss',lossCount?(losses/lossCount).toFixed(1)+'%':'Unknown'],
   ['Uplink coverage',known.length+'/168 completed hours'],
   ['Busy hours',capacity>0?busy.length+'/'+known.length+' observed hours at or above '+threshold+'%':'Set a capacity to calculate'],
   ['Gateway checks with results',availability('gateway')],
   ['Upstream checks with results',availability('upstream')],
   ['DNS checks with results',completed.filter(sample=>typeof sample.services.dns==='boolean').length]
  ];
  const incidents=outages.map(a=>[a.title,date(a.start),a.end?date(a.end):'Open or unknown',
    a.end&&a.end>=a.start?Math.round((a.end-a.start)/60000)+' min':'Unknown']);
  const serviceRows=observations.slice(0,24).map(({time,services:s})=>[date(time),
    measured(s.gateway,'%'),measured(s.gatewayRtt,' ms'),measured(s.upstream,'%'),measured(s.upstreamRtt,' ms'),
    s.dns===true?'Answer received':s.dns===false?'Query failed':'Unknown']);
  const errorRows=observations.filter(p=>p.port).slice(0,24).map(({time,port,errors:e,rxPowerDbm})=>[
    date(time),port,...['fcs','rxErrors','txErrors','rxDrops','txDrops','flaps'].map(key=>measured(e[key])),
    measured(rxPowerDbm,' dBm')]);
  const failoverRows=observations.flatMap(s=>s.events.map(event=>[date(s.time),event])).slice(0,100);
  const review=data.incidentReview;
  const groups=data.subscriberGroups||[];
  const groupEditor=container.querySelector('[data-groups]');
  groupEditor.hidden=!owner;
  groupEditor.elements.groups.value=owner?groups.map(g=>[g.name,g.port,...g.users].join(' | ')).join('\n'):'';
  const replay=container.querySelector('[data-replay]');
  if(!replay.elements.port.value)replay.elements.port.value=settings?.primary||'';
  const failoverChecks=(data.failover||[]).map(row=>[date(row.time),row.change,row.status,
   row.firstReplyAt===null?'—':date(row.firstReplyAt),row.observedDelayMinutes===null?'—':row.observedDelayMinutes+' min']);
  const incidentRows=[
   ...(review?.routerOutages||[]).map(row=>[row.type==='connection'?'Router unreachable':'Stale telemetry',row.count,date(row.last)]),
   ...(review?.linkFlaps||[]).map(row=>[row.port+' · Link down',row.count,date(row.last)])
  ];
  const impactRows=(review?.impact||[]).map(row=>[date(row.time),row.port,row.group,row.mappedUsers,row.observedDisconnects]);
  const busyRows=busy.slice(0,24).map(h=>[date(h.time),formatTrafficRate(h.rx),formatTrafficRate(h.tx),
    (speed(h)/capacity*100).toFixed(1)+'%']);
  const blocks=[
   ['Weekly network report',['Metric','Value'],summary],
   ['Outage and recovery times',['Incident','Observed','Recovered','Duration'],incidents],
   ['Scheduled service checks',['Observed','Gateway loss','Gateway RTT','Upstream loss','Upstream RTT','DNS over HTTPS'],serviceRows],
   ['Uplink error trends',['Observed','Interface','CRC/FCS','RX errors','TX errors','RX drops','TX drops','Link downs','SFP+ RX'],errorRows],
   ['Failover timeline',['Observed','Evidence'],failoverRows],
   ['WAN failover verification',['Route observed','Gateway change','Internet probe','First reply','Observed delay'],failoverChecks],
   ['Subscriber groups mapped to uplinks',['Group','Interface'],groups.map(g=>[g.name,g.port])],
   ['Potential impact on mapped groups',['Link down observed','Uplink','Potentially affected group','Mapped accounts','Mapped accounts observed disconnecting within 5 min'],impactRows],
   ['Recurring incidents',['Signal','Occurrences','Most recent'],incidentRows],
   ['Capacity watchlist',['Hour','Average RX','Average TX','Peak direction utilization'],busyRows]
  ];
  results.innerHTML='<p class="tool-note">'+(data.backgroundEnabled?'':'Enable background monitoring in Automation to collect checks. ')+
   'Service alerts require three consecutive observed failures. The DNS check queries a public resolver over HTTPS. Counter resets and gaps show as Unknown. Failover evidence applies to the configured interfaces on this router.</p>'+
   '<p class="tool-note">Failover delay is measured from the first recorded route change using scheduled internet probes, up to 30 minutes. Group impact uses current mappings. Observed PPPoE disconnects come from collected session transitions.</p>'+
   blocks.map(([title,headers,rows])=>table(title,headers,rows)).join('');
  reportRows=[['Router',selector.selectedOptions[0]?.textContent||''],...blocks.flatMap(([title,headers,rows])=>[[title],headers,...rows,[]])];
  exportButton.disabled=false;
 }
 async function request(action,extra={}){
  const deviceId=selector.value;
  if(!deviceId){toolStatus('Select a router.');return}
  const attempt=++version;
  toolStatus('Loading network operations…');
  try{
   const data=await api('network-operations',{action,deviceId,...extra},AbortSignal.timeout(30000));
   if(!current()||version!==attempt)return;
   if(action==='save'||action==='save-subscriber-groups'){await request('get');return}
   if(action==='get')render(data);
   if(action==='pools'){
    const rows=data.pools.map(p=>[p.name,measured(p.used),measured(p.available),measured(p.total),
     p.total===null?'Unsupported range':p.available===0?'Exhausted':p.used/p.total>=.85?'At least 85% used':'Available',
     p.chained?'Has fallback pool':'—']);
    pools.innerHTML=table('PPPoE IPv4 address pools',['Pool','Used','Available','Total','Status','Fallback'],rows)+
      '<p class="tool-note">Pools named by PPP profiles. Counts include all allocations in each pool. Checked '+esc(date(data.time))+'.</p>';
   }
   toolStatus('');
  }catch(error){if(current()&&version===attempt)toolStatus(error.message)}
 }
 const panel=document.createElement('section');
 panel.className='card';
 panel.innerHTML='<h2>Network event replay</h2><form class="tool-controls" data-replay>'+
  '<label>Interface<input name="port" maxlength="128" required></label>'+
  '<label>Window end (local time)<input type="datetime-local" name="end" required></label>'+
  '<label>Window<select name="hours"><option value="1">1 hour</option><option value="6">6 hours</option><option value="24">24 hours</option></select></label>'+
  '<button class="btn primary">Load timeline</button></form><p class="tool-note">Traffic and optical readings are for the selected interface. Latency and PPPoE observations cover this router.</p>'+
  '<p data-replay-status role="status"></p><div data-replay-controls hidden><div class="tool-controls"><button class="btn" type="button" data-play>Play</button>'+
  '<label>Observation<input type="range" min="0" value="0"></label></div><div data-replay-point></div></div>'+
  '<form data-groups hidden><h2>Map subscriber groups to uplinks</h2><label>One group per line<textarea name="groups" rows="4" maxlength="810000" placeholder="East site | WAN3 | subscriber1 | subscriber2"></textarea></label>'+
  '<p class="tool-note">Enter the group name, uplink name, and optional PPPoE usernames separated by vertical bars. Save an empty list to clear mappings.</p><button class="btn">Save mappings</button></form>';
 results.before(panel);
 const replayForm=panel.querySelector('[data-replay]'),replayStatus=panel.querySelector('[data-replay-status]');
 const controls=panel.querySelector('[data-replay-controls]'),play=panel.querySelector('[data-play]');
 const slider=controls.querySelector('input'),point=panel.querySelector('[data-replay-point]');
 const groupForm=panel.querySelector('[data-groups]');
 const localTime=new Date(Date.now()-new Date().getTimezoneOffset()*60000);
 replayForm.elements.end.value=localTime.toISOString().slice(0,16);
 let replayVersion=0,points=[],timer=null;
 function stop(){clearInterval(timer);timer=null;play.textContent='Play'}
 function showPoint(){
  const row=points[Number(slider.value)];
  if(!row)return;
  const values={Telemetry:[['RX',Number.isFinite(row.rx)?formatTrafficRate(row.rx):'Unavailable'],
   ['TX',Number.isFinite(row.tx)?formatTrafficRate(row.tx):'Unavailable'],['Latency',measured(row.latency,' ms')],['Packet loss',measured(row.loss,'%')]],
   Optical:[['RX power',measured(row.rxPower,' dBm')],['TX power',measured(row.txPower,' dBm')],['State',row.status||'Unknown']],
   PPPoE:[['Observed disconnects',row.disconnects]],Link:[['Transition',row.status]]};
  point.innerHTML=table(date(row.time)+' · '+row.kind,['Signal','Reading'],values[row.kind]||[]);
  slider.setAttribute('aria-valuetext',date(row.time)+' · '+row.kind);
 }
 slider.oninput=()=>{stop();showPoint()};
 play.onclick=()=>{
  if(timer){stop();return}
  if(Number(slider.value)>=points.length-1){slider.value=0;showPoint()}
  play.textContent='Pause';
  timer=setInterval(()=>{
   if(!current()||Number(slider.value)>=points.length-1){stop();return}
   slider.value=Number(slider.value)+1;
   showPoint();
  },800);
 };
 replayForm.onsubmit=async event=>{
  event.preventDefault();
  const deviceId=selector.value,attempt=++replayVersion;
  if(!deviceId){replayStatus.textContent='Select a router.';return}
  stop();controls.hidden=true;replayStatus.textContent='Loading saved observations…';
  const end=new Date(replayForm.elements.end.value).getTime();
  try{
   const data=await api('network-operations',{action:'replay',deviceId,end,start:end-Number(replayForm.elements.hours.value)*3600000,
    port:replayForm.elements.port.value.trim()},AbortSignal.timeout(30000));
   if(!current()||attempt!==replayVersion||selector.value!==deviceId)return;
   points=data.points;
   replayStatus.textContent=points.length?points.length+' saved observations'+(data.limited?' · Results limited':''):'No saved observations in this window.';
   controls.hidden=!points.length;
   slider.max=Math.max(0,points.length-1);
   slider.value=0;
   play.disabled=points.length<2;
   showPoint();
  }catch(error){if(current()&&attempt===replayVersion)replayStatus.textContent=error.message}
 };
 groupForm.onsubmit=event=>{
  event.preventDefault();
  const groups=groupForm.elements.groups.value.split(/\r?\n/).filter(line=>line.trim()).map(line=>{
   const [name,port,...users]=line.split('|').map(part=>part.trim());
   return {name,port,users:users.filter(Boolean)};
  });
  void request('save-subscriber-groups',{groups});
 };
 selector.onchange=()=>{stop();replayVersion++;controls.hidden=true;replayStatus.textContent='';replayForm.elements.port.value='';groupForm.hidden=true;results.replaceChildren();pools.replaceChildren();form.hidden=true;exportButton.disabled=true;void request('get')};
 container.querySelector('[data-load]').onclick=()=>request('get');
 poolButton.onclick=()=>request('pools');
 exportButton.onclick=()=>toolCsv(reportRows,'routerdesk-weekly-network-report.csv');
 form.onsubmit=event=>{
  event.preventDefault();
  const f=form.elements;
  void request('save',{enabled:f.enabled.checked,gateway:f.gateway.value.trim(),primary:f.primary.value.trim(),
   backup:f.backup.value.trim(),capacity:Number(f.capacity.value),threshold:Number(f.threshold.value)});
 };
 mountOperationsReadiness(container,selector,current);

}
if(location.pathname.replace(/\/+$/,'')==='/network-operations')routeCurrentDevicePage('none');
