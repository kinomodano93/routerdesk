(() => {
 const area=$('automation-section');
 if(!area)return;
 const panel=document.createElement('section');
 panel.className='card';
 panel.style.marginTop='16px';
 panel.innerHTML='<h2>Telegram assistant</h2><p>Use your configured Telegram bot in a private chat. Enable background monitoring and Telegram notifications first. This bot checks for commands about once a minute and needs exclusive access to Telegram update polling.</p><div class="tool-controls"><button class="btn" type="button" data-load>Load assistant settings</button><label><input type="checkbox" data-enabled> Enable assistant</label><label><input type="checkbox" data-digest> Send daily digest</label><label>Digest hour (PHT)<input type="number" min="0" max="23" value="8" data-hour></label><button class="btn" type="button" data-save disabled>Save assistant settings</button></div><p role="status"></p>';
 area.append(panel);
 const status=panel.querySelector('[role=status]'),load=panel.querySelector('[data-load]'),save=panel.querySelector('[data-save]');
 const enabled=panel.querySelector('[data-enabled]'),digest=panel.querySelector('[data-digest]'),hour=panel.querySelector('[data-hour]');
 let loadedScope='';
 const scope=()=>JSON.stringify([firebaseUser?.uid,workspaceId]);
 async function request(action){
  if(!firebaseUser||workspaceRole!=='owner')return;
  const session=scope();
  if(action==='save'&&loadedScope!==session)return;
  if(action==='save'&&!hour.reportValidity())return;
  load.disabled=save.disabled=true;
  status.textContent=action==='get'?'Loading…':'Saving…';
  try{
   const data=await api('telegram-assistant',{action,...(action==='save'?{enabled:enabled.checked,digest:digest.checked,hour:hour.valueAsNumber}:{})},AbortSignal.timeout(15000));
   if(scope()!==session)return;
   loadedScope=session;
   enabled.checked=data.enabled;digest.checked=data.digest;hour.value=data.hour;
   status.textContent=action==='save'?'Settings saved. Try /status in your private Telegram chat.':'Settings loaded.';
  }catch(error){if(scope()===session)status.textContent=error.message}
  finally{load.disabled=false;save.disabled=loadedScope!==scope()}
 }
 load.onclick=()=>request('get');
 save.onclick=()=>request('save');
})();
