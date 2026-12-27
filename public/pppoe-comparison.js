(() => {
  const form=$('diag-form');
  if(!form)return;
  const panel=document.createElement('section');
  panel.className='card';
  panel.style.marginBottom='16px';
  panel.innerHTML='<h2>Latency comparison</h2><p class="tool-note">Ten pings per path from the selected router. Jitter is the average change in round-trip time between consecutive replies.</p><div class="tool-controls"><button type="button" class="btn primary" data-run>Compare subscriber and Internet latency</button><label><input type="checkbox" data-identifiers> Include subscriber identifiers in export</label><button type="button" class="btn" data-export disabled>Export diagnostics CSV</button></div><p role="status"></p><div data-results></div>';
  form.after(panel);
  const run=panel.querySelector('[data-run]'),exportButton=panel.querySelector('[data-export]'),status=panel.querySelector('[role="status"]');
  const results=panel.querySelector('[data-results]');
  let history=[],savedEvents=[],sessionKey='',selectionKey='',controller,version=0;
  const session=()=>JSON.stringify([firebaseUser?.uid,workspaceId]);
  const key=({deviceId,username,callerId})=>JSON.stringify([session(),deviceId,username,callerId]);
  const metrics=result=>result?.unavailable?['Unavailable','—','—','—','—','—']:[
    result.received+'/'+result.sent,
    ...['avg','min','max','jitter'].map(field=>Number.isFinite(result[field])?result[field].toFixed(2)+' ms':'—'),
    result.loss+'%'
  ];
  const headers=['Path','Replies','Average RTT','Minimum RTT','Maximum RTT','Jitter','Loss'];
  function synchronize(){
    const scope=session(),selected=key(diagnosticSelection());
    if(sessionKey!==scope){history=[];savedEvents=[];sessionKey=scope}
    if(selectionKey===selected)return;
    selectionKey=selected;
    ++version;
    controller?.abort();
    run.disabled=false;
    status.textContent='';
  }
  function render(){
    synchronize();
    const entries=history.filter(entry=>entry.key===selectionKey),latest=entries[0];
    exportButton.disabled=!latest;
    if(!latest){results.textContent='No comparison checks for this subscriber in this tab.';return}
    const {data,traffic}=latest;
    const table=(columns,rows)=>toolsTable(columns,rows.map(row=>row.map(esc)));
    const comparisons=table(headers,[['Subscriber · '+data.address,...metrics(data.subscriber)],['Internet · 8.8.8.8',...metrics(data.internet)]]);
    const snapshot='Session uptime '+(data.uptime||'Unknown')+' · Download '+formatTrafficRate(traffic.download)+' · Upload '+formatTrafficRate(traffic.upload);
    const events=savedEvents.filter(entry=>entry.key===selectionKey).slice(0,5);
    results.innerHTML='<p>'+esc(formatWorkspaceDateTime(data.checkedAt)+' · '+snapshot)+'</p>'+comparisons+
      '<h3>Recent comparison checks</h3>'+table(['Checked','Subscriber RTT','Subscriber loss','Internet RTT','Internet loss'],entries.map(entry=>[
        formatWorkspaceDateTime(entry.data.checkedAt),metrics(entry.data.subscriber)[1],metrics(entry.data.subscriber)[5],
        metrics(entry.data.internet)[1],metrics(entry.data.internet)[5]
      ]))+'<h3>Recent session events</h3>'+
      (events.length?table(['Observed','Event'],events.map(({event})=>[
        formatWorkspaceDateTime(event.time),event.type==='connected'?'Connected':'Disconnected'
      ])):'<p>No session events loaded for the current history range.</p>');
  }
  window.addEventListener('routerdesk-pppoe-history',event=>{
    const {selection,events}=event.detail;
    synchronize();
    if(key(selection)!==selectionKey)return;
    savedEvents=events.slice(0,5).map(event=>({key:selectionKey,event}));
    render();
  });
  for(const id of ['diag-device','diag-subscriber','diag-username','diag-caller','diag-range']){
    $(id)?.addEventListener('change',()=>{savedEvents=[];render()});
  }
  for(const id of ['diag-username','diag-caller'])$(id)?.addEventListener('input',render);
  run.onclick=async()=>{
    synchronize();
    const {deviceId,username,callerId}=diagnosticSelection();
    if(!firebaseUser||!deviceId||!username){status.textContent='Select a router and subscriber first.';return}
    if(!['owner','operator'].includes(workspaceRole)){status.textContent='An owner or operator can run this comparison.';return}
    const id=++version,selected=selectionKey;
    const active=()=>id===version&&selected===key(diagnosticSelection())&&page==='PPPoE diagnostics';
    controller=new AbortController();
    run.disabled=true;status.textContent='Checking both paths…';
    try{
      const data=await api('network-diagnostics',{action:'pppoe-compare',deviceId,username,callerId},
        AbortSignal.any([controller.signal,AbortSignal.timeout(25000)]));
      if(!active())return;
      const router=liveDevices().find(d=>d[9].token===deviceId);
      const traffic=livePppDiagnosticSnapshot(router,{username,callerId});
      history=[{key:selected,data,traffic,username,router:router?.[0]||'Selected router'},...history].slice(0,20);
      status.textContent=data.watchSaveFailed?'Comparison complete. Watch history could not be saved.':'Comparison complete.';
      window.dispatchEvent(new Event('routerdesk-watch-comparison'));
      render();
    }catch(error){if(active())status.textContent=error.message}
    finally{if(id===version)run.disabled=false}
  };
  exportButton.onclick=()=>{
    synchronize();
    const entries=history.filter(entry=>entry.key===selectionKey),entry=entries[0];
    if(!entry)return;
    const show=panel.querySelector('[data-identifiers]').checked;
    const rows=[['Checked',formatWorkspaceDateTime(entry.data.checkedAt)],['Router',entry.router],
      ['Session uptime',entry.data.uptime||'Unknown'],['Download',formatTrafficRate(entry.traffic.download)],['Upload',formatTrafficRate(entry.traffic.upload)]];
    if(show)rows.push(['Subscriber',entry.username],['Assigned IP',entry.data.address],['Caller ID',entry.data.callerId]);
    rows.push([],['Checked',...headers],...entries.flatMap(({data})=>[
      [formatWorkspaceDateTime(data.checkedAt),'Subscriber',...metrics(data.subscriber)],
      [formatWorkspaceDateTime(data.checkedAt),'Internet · 8.8.8.8',...metrics(data.internet)]]),
      [],['Session event observed','Event'],...savedEvents.filter(item=>item.key===selectionKey).map(({event})=>[
        formatWorkspaceDateTime(event.time),event.type==='connected'?'Connected':'Disconnected'
      ]));
    toolCsv(rows,'routerdesk-pppoe-diagnostics.csv');
  };
  setInterval(()=>{if(page==='PPPoE diagnostics'&&(sessionKey!==session()||selectionKey!==key(diagnosticSelection())))render()},1000);
  render();
})();
