(() => {
 const header=document.querySelector('.titlebar'),traffic=$('network-traffic-card');
 if(!header||!traffic)return;
 const strip=document.createElement('section');
 strip.className='noc-strip';
 strip.hidden=true;
 strip.setAttribute('aria-label','Workspace monitoring summary');
 const specs=[
  ['Routers reporting','Devices'],
  ['Router checks failed','Devices'],
  ['Stale or partial routers','Devices'],
  ['Unacknowledged incidents','Alerts']
 ];
 const items=specs.map(([label,page])=>{
  const button=document.createElement('button');
  button.type='button';
  button.className='noc-stat';
  const name=document.createElement('span'),value=document.createElement('strong');
  name.textContent=label;
  value.textContent='—';
  button.append(name,value);
  button.onclick=()=>{
   navigate(page);
   if(page==='Alerts'){
    $('alerts-status').value='unacknowledged';
    renderAlerts();
   }
  };
  strip.append(button);
  return {button,value};
 });
 header.after(strip);
 const chartToolbar=traffic.querySelector('.traffic-chart-toolbar');
 if(chartToolbar){
  const expand=document.createElement('button');
  expand.type='button';expand.className='btn';
  expand.textContent='Expand chart';
  expand.setAttribute('aria-controls','chart');
  expand.setAttribute('aria-expanded','false');
  expand.onclick=()=>{
   const expanded=traffic.classList.toggle('noc-expanded');
   expand.setAttribute('aria-expanded',String(expanded));
   expand.textContent=expanded?'Compact chart':'Expand chart';
  };
  chartToolbar.append(expand);
 }
 const refresh=()=>{
  strip.hidden=!firebaseUser||!deviceDetailWorkspaceReady;
  traffic.classList.toggle('noc-expanded',traffic.classList.contains('noc-expanded')&&(page==='Overview'||page==='Device details'));
  const expand=chartToolbar?.querySelector('button[aria-controls="chart"]');
  if(expand){
   const expanded=traffic.classList.contains('noc-expanded');
   expand.setAttribute('aria-expanded',String(expanded));
   expand.textContent=expanded?'Compact chart':'Expand chart';
  }
  if(strip.hidden)return;
  const routers=liveDevices(),states=routers.map(router=>connectionHealth(router).state);
  const counts=[states.filter(s=>s==='healthy'||s==='recovered').length,
   states.filter(s=>s==='failed').length,states.filter(s=>s==='stale'||s==='partial').length,
   alertsReady?activeAlertRecords().filter(alert=>!alert.acknowledgedAt&&alertMatchesGroup(alert)).length:null];
  items.forEach(({button,value},i)=>{
   const next=counts[i]===null||(!routers.length&&i<3)?'—':String(counts[i]);
   if(value.textContent!==next)value.textContent=next;
   button.dataset.tone=counts[i]>0?['good','bad','warn','warn'][i]:'';
  });
 };
 const previousRenderAlerts=renderAlerts;
 renderAlerts=function(){previousRenderAlerts();refresh()};
 const previousRender=render;
 render=function(){previousRender();refresh()};
 const previousNavigate=navigate;
 navigate=function(name,mode){previousNavigate(name,mode);refresh()};
 setInterval(()=>{if(!document.hidden)refresh()},5000);
 refresh();
})();
