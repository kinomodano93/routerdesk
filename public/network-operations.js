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
  const busyRows=busy.slice(0,24).map(h=>[date(h.time),formatTrafficRate(h.rx),formatTrafficRate(h.tx),
    (speed(h)/capacity*100).toFixed(1)+'%']);
  const blocks=[
   ['Weekly network report',['Metric','Value'],summary],
   ['Outage and recovery times',['Incident','Observed','Recovered','Duration'],incidents],
   ['Scheduled service checks',['Observed','Gateway loss','Gateway RTT','Upstream loss','Upstream RTT','DNS over HTTPS'],serviceRows],
   ['Uplink error trends',['Observed','Interface','CRC/FCS','RX errors','TX errors','RX drops','TX drops','Link downs','SFP+ RX'],errorRows],
   ['Failover timeline',['Observed','Evidence'],failoverRows],
   ['Capacity watchlist',['Hour','Average RX','Average TX','Peak direction utilization'],busyRows]
  ];
  results.innerHTML='<p class="tool-note">'+(data.backgroundEnabled?'':'Enable background monitoring in Automation to collect checks. ')+
   'Service alerts require three consecutive observed failures. The DNS check queries a public resolver over HTTPS. Counter resets and gaps show as Unknown. Failover evidence applies to the configured interfaces on this router.</p>'+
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
   if(action==='save'){await request('get');return}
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
 selector.onchange=()=>{results.replaceChildren();pools.replaceChildren();form.hidden=true;exportButton.disabled=true;void request('get')};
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
