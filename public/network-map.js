function mountNetworkMap(){
  const container=$('tools-body'),epoch=toolsEpoch;
  const scope=JSON.stringify([firebaseUser?.uid,workspaceId]);
  const isCurrent=()=>container.isConnected&&page==='Network map'&&epoch===toolsEpoch&&scope===JSON.stringify([firebaseUser?.uid,workspaceId]);
  container.innerHTML='<div class="tool-controls"><button class="btn" type="button" data-refresh>Refresh map</button></div><div class="network-map-scroll"><div class="network-map-scene" aria-label="Router topology"></div></div><div data-link-list></div><details data-validation><summary>Map validation</summary><div></div></details><div class="tool-controls"><label>Simulate link down<select data-simulation><option value="">Live readings</option></select></label></div><section data-impact></section><section data-path></section>';
  const scene=container.querySelector('.network-map-scene'),linkList=container.querySelector('[data-link-list]');
  const refreshButton=container.querySelector('[data-refresh]');
  const routers=()=>new Map(devices.filter(d=>d[9]?.token).map(d=>[d[9].token,d]));
  const simulation=container.querySelector('[data-simulation]');
  let simulationOptions='';
  simulation.onchange=()=>paint();
  const owner=workspaceRole==='owner';
  let links=[],services={},core=null,loading=false,loaded=false,opticsLoading=false,nextOptics=0;
  const optics=new Map();
  const deviceName=id=>routers().get(id)?.[0]||'Removed router';
  function statusOf(link,d,now){
    const c=d?.[9],sampled=c?.trafficReceivedAt||c?.trafficCheckedAt;
    if(!link.port)return {label:'Interface not selected',tone:'unknown',issue:'missing-interface'};
    if(!sampled||now-sampled>30000||c.trafficError)return {label:'Interface reading unavailable or stale',tone:'unknown'};
    const iface=c.interfaces?.find(i=>i.name===link.port);
    if(!iface)return {label:'Interface absent from latest inventory',tone:'unknown',issue:'missing-interface'};
    if(iface?.disabled===true)return {label:'Interface disabled',tone:'unknown'};
    if(iface?.running===false)return {label:'Link down reported',tone:'down'};
    if(iface?.running===true)return {label:'Link up',tone:'up',rate:c.interfaceRates?.[link.port]};
    return {label:'Link state unknown',tone:'unknown'};
  }
  function paint(){
    if(!isCurrent()||!loaded)return;
    const inventory=routers(),now=Date.now();
    const nodes=[...new Set([...(core?[core]:[]),...links.flatMap(link=>[link.from,link.to])])];
    const columns=Math.min(4,Math.max(2,Math.ceil(Math.sqrt(nodes.length))));
    const width=columns*210,height=Math.max(180,Math.ceil(nodes.length/columns)*130);
    scene.style.width=width+'px';scene.style.height=height+'px';
    const positions=new Map(nodes.map((id,i)=>[id,{x:(i%columns)*210+105,y:Math.floor(i/columns)*130+65}]));
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 '+width+' '+height);
    svg.setAttribute('aria-hidden','true');
    const observed=links.map(link=>({...link,...statusOf(link,inventory.get(link.from),now)}));
    const validation=validateMappedLinks(core,observed,new Set(inventory.keys()));
    const describe=link=>deviceName(link.from)+' → '+deviceName(link.to)+(link.port?' · '+link.port:'');
    const validationRows=[
      ...validation.missingRouters.map(link=>[describe(link),'Router removed from inventory']),
      ...validation.missingInterfaces.map(link=>[describe(link),link.label]),
      ...validation.unverified.map(link=>[describe(link),link.label]),
      ...validation.disconnected.map(id=>[deviceName(id),'No mapped path from core'])
    ];
    container.querySelector('[data-validation] div').innerHTML=
      (!inventory.has(core)?'<p>Choose a core router to check mapped paths.</p>':'')+
      (validationRows.length?toolsTable(['Router or link','Check'],validationRows.map(row=>row.map(esc))):'<p>No map issues found in the available readings.</p>');
    const options=JSON.stringify(links.map(link=>[link.id,describe(link)]));
    if(options!==simulationOptions){
      const selected=simulation.value;
      simulation.replaceChildren(new Option('Live readings',''),...links.map(link=>new Option(describe(link),link.id)));
      simulation.value=links.some(link=>link.id===selected)?selected:'';
      simulationOptions=options;
    }
    simulation.disabled=!inventory.has(core)||!links.length;
    const simulated=!simulation.disabled&&simulation.value;
    const impactLinks=observed.filter(link=>inventory.has(link.from)&&inventory.has(link.to));
    const impact=inventory.has(core)?mapOutageImpact(core,impactLinks.map(link=>
      link.id===simulated?{...link,tone:'down'}:link
    )):[];
    const byRouter=new Map(impact.map(row=>[row.id,row.state]));
    const impactLabels={alternate:'Alternate mapped path up',unknown:'Alternate path unverified',affected:'Potentially affected'};
    const impactSection=container.querySelector('[data-impact]');
    const sessionCount=id=>{
      const c=inventory.get(id)?.[9],time=c?.pppCheckedAt;
      if(!Number.isFinite(time)||time<=0||!Array.isArray(c.pppoeSessions))return 'Unknown';
      return c.pppoeSessions.length+' sessions · '+formatWorkspaceDateTime(time)+
        (c.pppoeError||now-time>30000?' · Last known':'');
    };
    const summary=impact.map(({id,state})=>[esc(deviceName(id)),esc(impactLabels[state]),esc(sessionCount(id)),esc((services[id]||[]).map(service=>service.name).join(', ')||'None recorded')]);
    impactSection.innerHTML='<h2>'+(simulated?'Simulated outage impact':'Outage impact')+'</h2>'+
      (simulated?'<p>Simulated failure: '+esc(describe(links.find(link=>link.id===simulated)))+'. Link states in the table are live readings.</p>':'')+'<p class="tool-note">'+
      (inventory.has(core)?'Core: '+esc(deviceName(core))+'. Estimates use mapped uplinks and fresh interface readings.':
        'Set a core router to estimate downstream impact.')+'</p>'+
      (summary.length?toolsTable(['Router','Estimated impact','PPPoE snapshot','Mapped services'],summary):
        inventory.has(core)?'<p>No downstream impact found in the mapped links.</p>':'');
    renderPathDiagnostics(observed,inventory);
    const rows=links.map(link=>{
      const d=inventory.get(link.from),linkStatus=statusOf(link,d,now),a=positions.get(link.from),b=positions.get(link.to);
      const line=document.createElementNS(svg.namespaceURI,'line');
      for(const [key,value] of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))line.setAttribute(key,value);
      line.setAttribute('class','map-link-'+linkStatus.tone);
      svg.append(line);
      const rate=linkStatus.rate;
      const throughput=rate?'RX '+formatTrafficRate(rate.rx)+' · TX '+formatTrafficRate(rate.tx):'Unavailable';
      const reading=optics.get(link.from),sample=reading?.sample;
      const dbm=value=>Number.isFinite(value)?value.toFixed(3)+' dBm':'Unavailable';
      const power=sample&&reading.policy?.interfaceName===link.port
        ? 'TX '+dbm(sample.txPowerDbm)+' · RX '+(sample.signal==='loss'?'Signal loss':dbm(sample.rxPowerDbm))
          +' · '+formatWorkspaceDateTime(sample.time)+(now-sample.time>=180000?' · Stale':'')+(!reading.policy.enabled?' · Paused':'')
        : 'Unavailable';
      return [esc(deviceName(link.from))+' → '+esc(deviceName(link.to)),esc(link.port||'—'),
        esc(linkStatus.label),esc(throughput),esc(power),...(owner?['<button type="button" class="btn" data-remove-link="'+esc(link.id)+'">Remove</button>']:[])];
    });
    // Replace only the drawing and readings. The editor and its draft stay in place.
    const focusedId=scene.contains(document.activeElement)?document.activeElement.dataset.router:null;
    scene.replaceChildren(svg);
    for(const id of nodes){
      const d=inventory.get(id),position=positions.get(id),node=document.createElement('button');
      node.type='button';node.className='network-map-node';node.dataset.router=id;
      node.style.left=position.x+'px';node.style.top=position.y+'px';
      const title=document.createElement('strong'),health=document.createElement('span');
      title.textContent=deviceName(id);health.textContent=d?connectionHealth(d,now).label:'No longer in inventory';
      if(id===core)title.append(' · Core');
      if(byRouter.has(id)){
        node.dataset.impact=byRouter.get(id);
        health.append(' · '+impactLabels[byRouter.get(id)]);
      }
      node.append(title,health);node.disabled=!d;
      node.onclick=()=>{
        const panel=container.closest('#workspace-tools');
        if(panel)panel.hidden=true;
        openDeviceDetails(id);
      };
      scene.append(node);
      if(id===focusedId)node.focus({preventScroll:true});
    }
    scene.parentElement.hidden=!nodes.length;
    // Preserve keyboard focus when live telemetry refreshes the link rows.
    const focusedLink=linkList.contains(document.activeElement)?document.activeElement.dataset.removeLink:null;
    linkList.innerHTML=rows.length?toolsTable(['Router link','Source interface','Link state','Interface traffic','SFP+ optical power',...(owner?['Actions']:[])],rows):
      '<p class="tool-note">No router links have been configured.</p>';
    if(focusedLink)linkList.querySelector('[data-remove-link="'+CSS.escape(focusedLink)+'"]')?.focus({preventScroll:true});
  }
  const pathPanel=container.querySelector('[data-path]');
  pathPanel.innerHTML='<h2>Network path diagnostics</h2><div class="tool-controls"><label>Destination router<select data-path-destination></select></label></div><div data-path-result></div>';
  const destination=pathPanel.querySelector('select');
  let pathOptions='',latestPathInputs;
  function renderPathDiagnostics(observed,inventory){
    latestPathInputs=[observed,inventory];
    const options=JSON.stringify([...inventory].filter(([id])=>id!==core).map(([id,d])=>[id,d[0]]));
    if(options!==pathOptions){
      const previous=destination.value;
      destination.replaceChildren(new Option('Choose a router',''),...JSON.parse(options).filter(([id])=>id!==core).map(([id,name])=>new Option(name,id)));
      destination.value=inventory.has(previous)&&previous!==core?previous:'';
      pathOptions=options;
    }
    const result=pathPanel.querySelector('[data-path-result]');
    const path=inventory.has(core)&&diagnosticPath(core,destination.value,observed.filter(l=>inventory.has(l.from)&&inventory.has(l.to)));
    if(!path?.length){
      result.textContent=!inventory.has(core)?'Set a core router first.':destination.value?'No mapped path from the core.':'Choose a downstream router.';
      return;
    }
    const suspect=path.find(link=>link.tone!=='up');
    result.innerHTML='<p>'+esc(suspect?(suspect.tone==='down'?'First reported failure: ':'First unverified hop: ')+deviceName(suspect.from)+' → '+deviceName(suspect.to):'All interfaces on this mapped path report up.')+'</p>'+
      toolsTable(['Hop','Port','Latest state','Interface traffic','Optical power'],path.map(link=>{
        const opticsRow=optics.get(link.from),sample=opticsRow?.policy?.interfaceName===link.port?opticsRow.sample:null;
        const dbm=n=>Number.isFinite(n)?n.toFixed(3)+' dBm':'Unavailable';
        const optical=sample?'TX '+dbm(sample.txPowerDbm)+' · RX '+(sample.signal==='loss'?'Signal loss':dbm(sample.rxPowerDbm))+
          ' · '+formatWorkspaceDateTime(sample.time)+(Date.now()-sample.time>=180000?' · Stale':''):'Unavailable';
        return [esc(deviceName(link.from)+' → '+deviceName(link.to)),esc(link.port||'—'),esc(link.label),
          esc(link.rate?'RX '+formatTrafficRate(link.rate.rx)+' · TX '+formatTrafficRate(link.rate.tx):'Unavailable'),esc(optical)];
      }));
  }
  destination.onchange=()=>{if(latestPathInputs)renderPathDiagnostics(...latestPathInputs)};
  if(workspaceRole!=='viewer'){
    const checks=document.createElement('form');
    checks.className='tool-controls';
    checks.innerHTML='<label>Check from router<select required></select></label><button class="btn" type="submit" value="reachability">Check reachability</button><button class="btn" type="submit" value="neighbors">Verify LLDP neighbors</button><p role="status"></p><div data-diagnostic-result></div>';
    checks.querySelector('select').innerHTML=toolDeviceOptions();
    pathPanel.after(checks);
    checks.onsubmit=async event=>{
      event.preventDefault();
      const action=event.submitter?.value;
      if(!action)return;
      const deviceId=checks.querySelector('select').value;
      const status=checks.querySelector('[role="status"]'),result=checks.querySelector('[data-diagnostic-result]');
      const buttons=checks.querySelectorAll('button');
      buttons.forEach(button=>button.disabled=true);
      result.replaceChildren();status.textContent='Checking…';
      try{
        const data=await api('network-diagnostics',{action,deviceId},AbortSignal.timeout(15000));
        if(!isCurrent())return;
        status.textContent='Checked '+formatWorkspaceDateTime(data.checkedAt);
        if(action==='reachability'){
          result.innerHTML=toolsTable(['Target','Packet loss','Average RTT'],data.results.map(row=>[
            esc(row.address),row.unavailable?'Unavailable':esc(row.loss+'%'),Number.isFinite(row.avg)?esc(row.avg.toFixed(2)+' ms'):'Unknown'
          ]));
        }else{
          const saved=links.filter(link=>link.from===deviceId&&link.port);
          const rows=data.neighbors.map(row=>{
            const mapped=saved.find(link=>link.port===row.port);
            const label=!mapped?'Unmapped port':deviceName(mapped.to).toLowerCase()===row.identity.toLowerCase()?'Name matches map':'Check neighbor identity';
            return [esc(row.port),esc(row.identity||'Unknown'),esc(label)];
          });
          for(const link of saved)if(!data.neighbors.some(row=>row.port===link.port))rows.push([esc(link.port),'No LLDP observation',esc('Mapped to '+deviceName(link.to))]);
          result.innerHTML=toolsTable(['Port','Advertised identity','Map comparison'],rows)+
            '<p class="tool-note">Device names are compared with advertised identities. Review differences before editing the map.</p>';
        }
      }catch(error){if(isCurrent())status.textContent=error.message}
      finally{buttons.forEach(button=>button.disabled=false)}
    };
  }
  async function loadOptics(force=false){
    if(!isCurrent()||document.hidden||opticsLoading||!loaded||!force&&Date.now()<nextOptics)return;
    opticsLoading=true;nextOptics=Date.now()+60000;
    const ids=[...new Set(links.filter(l=>l.port&&routers().has(l.from)).map(l=>l.from))];
    try{
      for(let i=0;i<ids.length&&isCurrent();i+=4){
        await Promise.all(ids.slice(i,i+4).map(async id=>{
          try{
            const reading=await api('optical-history',{action:'get',deviceId:id,latest:true},AbortSignal.timeout(15000));
            if(isCurrent())optics.set(id,reading);
          }catch{
            // The previous timestamp remains visible if the refresh fails.
          }
        }));
      }
      paint();
    }finally{opticsLoading=false}
  }
  async function update(body,message){
    if(loading)return;
    loading=true;
    refreshButton.disabled=true;
    const submit=container.querySelector('form button[type="submit"]');
    if(submit)submit.disabled=true;
    const coreButton=container.querySelector('[data-save-core]');
    if(coreButton)coreButton.disabled=true;
    toolStatus('Loading network map…');
    try{
      const data=await api('network-map',body,AbortSignal.timeout(20000));
      if(!isCurrent())return;
      links=data.links;
      if(data.services)services=data.services;
      core=data.core||null;
      const coreSelect=container.querySelector('[data-map-core]');
      if(coreSelect)coreSelect.value=core||'';
      loaded=true;
      paint();
      toolStatus(message);
      void loadOptics(true);
    }catch(error){if(isCurrent())toolStatus(error.message)}
    finally{loading=false;refreshButton.disabled=false;if(submit)submit.disabled=false;if(coreButton)coreButton.disabled=false}
  }
  refreshButton.onclick=()=>update({action:'get'},'Router links refreshed.');
  if(owner){
    const form=document.createElement('form');
    form.className='tool-controls';
    const coreControls=document.createElement('div');
    coreControls.className='tool-controls';
    coreControls.innerHTML='<label>Core router<select data-map-core></select></label><button type="button" class="btn" data-save-core>Save core router</button><p class="tool-note">Each link runs from the upstream router to the downstream router.</p>';
    const coreSelect=coreControls.querySelector('select');
    coreSelect.innerHTML=toolDeviceOptions();
    coreSelect.options[0].textContent='No core selected';
    coreControls.querySelector('button').onclick=()=>update({action:'set-core',core:coreSelect.value||null},'Core router saved.');
    refreshButton.parentElement.after(coreControls);
    form.innerHTML='<label>Source router<select name="from" required></select></label><label>Destination router<select name="to" required></select></label><label>Source interface (optional)<input name="port" maxlength="128" placeholder="WAN3" list="map-interface-options"><datalist id="map-interface-options"></datalist></label><button class="btn primary" type="submit">Add link</button>';
    for(const field of ['from','to'])form.elements[field].innerHTML=toolDeviceOptions();
    form.elements.from.onchange=()=>{
      form.elements.port.value='';
      form.querySelector('datalist').replaceChildren(...(routers().get(form.elements.from.value)?.[9].interfaces||[])
        .map(iface=>new Option(iface.name,iface.name)));
    };
    form.onsubmit=event=>{
      event.preventDefault();
      const {from,to,port}=form.elements;
      if(from.value===to.value){toolStatus('Choose two different routers.');return}
      void update({action:'add',from:from.value,to:to.value,port:port.value},'Router link saved.');
    };
    coreControls.after(form);
    linkList.onclick=event=>{
      const button=event.target.closest('[data-remove-link]');
      if(button&&confirm('Remove this link from the network map?'))void update({action:'remove',id:button.dataset.removeLink},'Router link removed.');
    };
  }
  const timer=setInterval(()=>{
    if(!isCurrent()){clearInterval(timer);return}
    if(!document.hidden){paint();void loadOptics()}
  },5000);
  void update({action:'get'},'');
}

const networkMapStyle=document.createElement('style');
networkMapStyle.textContent=`
.network-map-scroll{overflow:auto;margin:16px 0;border:1px solid var(--border);border-radius:9px}
.network-map-scene{position:relative;background:var(--page)}
.network-map-scene svg{position:absolute;inset:0;width:100%;height:100%}
.network-map-scene line{stroke-width:3;stroke:var(--muted)}
.network-map-scene .map-link-up{stroke:#219c83}
.network-map-scene .map-link-down{stroke:#d05d5d}
.network-map-scene .map-link-unknown{stroke-dasharray:6 4}
.network-map-node{position:absolute;transform:translate(-50%,-50%);width:166px;min-height:56px;display:grid;gap:4px;align-content:center;overflow-wrap:anywhere;text-align:left;padding:8px 12px;border:1px solid var(--border);border-radius:7px;background:var(--surface);color:var(--text)}
.network-map-node[data-impact="affected"]{border:2px solid #d05d5d}
.network-map-node[data-impact="unknown"]{border:2px dashed #bd8b3b}
.network-map-node span{color:var(--muted);font-size:12px}
`;
document.head.append(networkMapStyle);
if(location.pathname.replace(/\/+$/,'')===pageRoutes['Network map'])routeCurrentDevicePage('none');
