(() => {
  const checks=[
    {action:'pppoe-latency',title:'Subscriber latency',description:'Three ICMP pings from the router to the selected subscriber’s assigned IP.',initial:'Select a subscriber above.'},
    {action:'internet-latency',title:'Internet latency',description:'Three ICMP pings from the selected router to 8.8.8.8.',initial:'Select a router above.'}
  ];
  const form=$('diag-form');
  if(!form)return;
  let anchor=form;
  for(const check of checks){
    const subscriber=check.action==='pppoe-latency';
    const panel=document.createElement('section');
    panel.className='card';
    panel.style.marginBottom='16px';
    panel.innerHTML='<h2>'+check.title+'</h2><p class="tool-note">'+check.description+'</p><button type="button" class="btn">Check '+check.title.toLowerCase()+'</button><p role="status">'+check.initial+'</p>';
    anchor.after(panel);
    anchor=panel;
    const button=panel.querySelector('button'),status=panel.querySelector('[role="status"]');
    let version=0,controller;
    const reset=()=>{
      ++version;
      controller?.abort();
      button.disabled=false;
      status.textContent=subscriber?'Ready to check the selected subscriber.':'Ready to check the selected router.';
    };
    for(const id of subscriber?['diag-device','diag-subscriber','diag-username','diag-caller']:['diag-device']){
      $(id)?.addEventListener('change',reset);
    }
    if(subscriber)for(const id of ['diag-username','diag-caller'])$(id)?.addEventListener('input',reset);
    button.onclick=async()=>{
      const {deviceId,username,callerId}=diagnosticSelection();
      if(!firebaseUser||!deviceId||subscriber&&!username){status.textContent=check.initial;return}
      if(!['owner','operator'].includes(workspaceRole)){status.textContent='An owner or operator can run this check.';return}
      const attempt=++version,user=firebaseUser,scope=workspaceId;
      const current=()=>attempt===version&&firebaseUser===user&&workspaceId===scope&&page==='PPPoE diagnostics';
      controller=new AbortController();
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(20000)]);
      button.disabled=true;
      status.textContent='Checking latency…';
      try{
        const result=await api('network-diagnostics',{action:check.action,deviceId,...(subscriber?{username,callerId}:{})},signal);
        if(!current())return;
        const ms=value=>Number.isFinite(value)?value.toFixed(2)+' ms':'Unavailable';
        status.textContent=result.address+' · '+(result.received
          ?'Average '+ms(result.avg)+' · Min '+ms(result.min)+' · Max '+ms(result.max)
          :'No ping replies')+' · '+result.loss+'% packet loss · '+formatWorkspaceDateTime(result.checkedAt);
      }catch(error){if(current())status.textContent=error.message}
      finally{if(attempt===version)button.disabled=false}
    };
  }
})();
