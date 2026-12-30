function mountOperationsReadiness(container,router,isCurrent){
 const panel=document.createElement('section');
 panel.className='card';
 panel.style.marginTop='18px';
 panel.innerHTML='<h2>Monitoring and recovery readiness</h2><div class="tool-controls"><button type="button" class="btn" data-report="coverage">Check monitoring coverage</button><button type="button" class="btn" data-report="backup">Check selected router backup</button><button type="button" class="btn" data-report="backup-fleet">Check all router backups</button></div><h3>Planned failover report</h3><p>Choose the Philippine time window when the maintenance test ran. The report uses saved interface and gateway changes and PPPoE samples.</p><form class="tool-controls"><label>Start (PHT)<input name="start" type="datetime-local" required></label><label>End (PHT)<input name="end" type="datetime-local" required></label><button type="submit" class="btn">Load failover report</button><button type="button" class="btn" data-csv disabled>Export failover CSV</button></form><p role="status"></p><div data-result></div>';
 container.append(panel);
 const form=panel.querySelector('form'),status=panel.querySelector('[role=status]'),result=panel.querySelector('[data-result]'),csv=panel.querySelector('[data-csv]');
 let generation=0,exportRows;
 const time=value=>Number.isFinite(value)?formatWorkspaceDateTime(value):'Unknown';
 const reading=value=>value.status+(value.time?' · '+time(value.time):'');
 const table=(head,rows)=>toolsTable(head,rows.map(row=>row.map(value=>esc(String(value)))));
 router.addEventListener('change',()=>{generation++;csv.disabled=true;result.replaceChildren();status.textContent=''});
 async function load(action,extra={}){
  const deviceId=router.value,id=++generation;
  if(!['coverage','backup-fleet'].includes(action)&&!deviceId){status.textContent='Select a router above.';return}
  status.textContent='Loading saved records…';csv.disabled=true;result.replaceChildren();
  try{
   const data=await api('operations-readiness',{action,deviceId,...extra},AbortSignal.timeout(20000));
   if(!isCurrent()||generation!==id)return;
   if(action==='coverage'){
    result.innerHTML=table(['Router','Router check','PPPoE','Service checks','Optics','Mapped source ports'],
     data.rows.map(row=>[row.name,reading(row.router),reading(row.pppoe),reading(row.service),reading(row.optical),
      row.links.map(link=>link.port+' · '+link.status).join(', ')||'None']));
    status.textContent=data.limited?'Showing up to 50 routers.':'Coverage from the last saved checks.';
   }else if(action==='backup-fleet'){
    result.innerHTML=table(['Router','Configuration export','Binary backup copied','Latest restore drill'],
     data.rows.map(row=>[row.name,row.status+(row.uploadedAt?' · '+time(row.uploadedAt):''),
      row.binary?time(row.binary.uploadedAt):'No recorded copy',
      row.latestDrill?row.latestDrill.outcome+' · '+time(row.latestDrill.time):'No recorded drill']));
    status.textContent=data.limited?'Showing up to 30 routers.':'Saved backup and restore drill records.';
   }else if(action==='backup'){
    const age=value=>Number.isFinite(value)?value.toFixed(1)+' days':'Unknown';
    const direct=row=>row?row.filename+' · '+time(row.uploadedAt)+' · '+age(row.ageDays)+' since copy':'No recorded copy';
    const drill=data.latestDrill;
    result.innerHTML=table(['Restore evidence','Latest result'],[
     ['RouterDesk configuration export (.rsc)',data.exportName||'No recorded copy'],
     ['Export verification',data.status+' · Drive copy '+time(data.uploadedAt)+' · Last verified '+time(data.verifiedAt)],
     ['Export age',age(data.exportAgeDays)],
     ['Router file configuration export (.rsc)',direct(data.directExport)],
     ['Router file binary backup (.backup)',direct(data.binary)],
     ['Latest restore drill',drill?drill.outcome+' · '+time(drill.time)+' · '+drill.backupName:'No recorded drill']
    ]);
    status.textContent='Router file copies were checksum-verified when copied. Restore drills are logged in NOC tools.'+
     (data.limited?' Results are limited to 100 records per backup source.':'');
   }else{
    const count=sample=>sample?sample.pppoeSessionCount+' at '+time(sample.time):'Unknown';
    const summary=[['Sessions before test',count(data.baseline)],['Lowest observed',data.lowest??'Unknown'],['Last session count',count(data.last)]];
    const rows=data.events.map(event=>[time(event.time),event.event]);
    result.innerHTML=table(['PPPoE observation','Value'],summary)+table(['Observed','Failover evidence'],rows);
    exportRows=[['Router',router.selectedOptions[0]?.textContent||''],['Start',time(extra.start)],['End',time(extra.end)],...summary,[],['Observed','Failover evidence'],...rows];
    csv.disabled=false;
    status.textContent=rows.length?'Loaded saved observations.':'No failover transitions recorded in this window.';
   }
  }catch(error){if(isCurrent()&&generation===id)status.textContent=error.message}
 }
 panel.onclick=event=>{const action=event.target.closest('[data-report]')?.dataset.report;if(action)void load(action)};
 form.onsubmit=event=>{
  event.preventDefault();
  void load('failover',{start:Date.parse(form.elements.start.value+'+08:00'),end:Date.parse(form.elements.end.value+'+08:00')});
 };
 csv.onclick=()=>toolCsv(exportRows,'routerdesk-failover-report.csv');
}
