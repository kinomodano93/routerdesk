(() => {
  const overview = $('overview');
  const cards = new Map([
    ['monitoring-status-card', 'Monitoring status and SFP+ optics'],
    ['interface-traffic-card', 'Interface traffic and latency'],
    ['overview-pppoe', 'Active PPPoE and data usage'],
    ['network-traffic-card', 'Network traffic']
  ]);
  const homes = new Map();
  for (const id of cards.keys()) {
    const marker = document.createComment('dashboard home');
    $(id).before(marker);
    homes.set(id, marker);
  }

  const toolbar = document.createElement('div');
  toolbar.className = 'overview-layout-toolbar';
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'btn';
  open.textContent = 'Customize dashboard';
  const saveNotice = document.createElement('span');
  saveNotice.setAttribute('role','status');
  toolbar.append(saveNotice,open);
  $('device-group-bar').append(toolbar);
  toolbar.hidden = true;

  const grid = document.createElement('div');
  grid.className = 'overview-custom-grid';
  grid.hidden = true;
  overview.prepend(grid);
  const dialog = document.createElement('dialog');
  dialog.className = 'card overview-layout-dialog';
  dialog.setAttribute('aria-labelledby', 'overview-layout-title');
  dialog.innerHTML = '<h2 id="overview-layout-title">Customize dashboard</h2><form><ol class="overview-card-order"></ol><label>Default device group <select></select></label><p class="tool-note">Your default device group applies the next time you open the workspace.</p><p role="status"></p><div class="overview-layout-actions"><button type="button" class="btn" data-reset>Restore default layout</button><button type="button" class="btn" data-cancel>Cancel</button><button type="button" class="btn primary" data-save>Save dashboard</button></div></form>';
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const list = form.querySelector('ol');
  const group = form.querySelector('select');
  const status = form.querySelector('[role="status"]');
  let draft, scope, saving=false;
  const saveButton=form.querySelector('[data-save]');

  const currentScope = () => JSON.stringify([firebaseUser?.uid, workspaceId]);
  const defaultLayout = () => ({order:[...cards.keys()],hidden:[]});

  function restoreCards() {
    for (const [id, marker] of homes) {
      const card = $(id);
      if (card.parentElement === grid) marker.after(card);
      card.classList.remove('overview-card-hidden');
    }
    grid.hidden = true;
    overview.classList.remove('has-custom-overview');
  }

  function applyLayout() {
    toolbar.hidden = page !== 'Devices' || !firebaseUser;
    if (page !== 'Overview' || !firebaseUser || !accountPreferences.overviewLayout) {
      restoreCards();
      return;
    }
    const {order, hidden} = accountPreferences.overviewLayout;
    for (const id of order) {
      const card = $(id);
      if (!cards.has(id) || !card || card.closest('#device-details-page')) continue;
      grid.append(card);
      card.classList.toggle('overview-card-hidden', hidden.includes(id));
    }
    grid.hidden = false;
    overview.classList.add('has-custom-overview');
  }

  function renderDraft(focusId, focusDirection) {
    list.replaceChildren();
    draft.order.forEach((id, index) => {
      const label = cards.get(id);
      const row = document.createElement('li');
      const text = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = !draft.hidden.includes(id);
      checkbox.onchange = () => {
        draft.hidden = checkbox.checked ? draft.hidden.filter(value => value !== id) : [...draft.hidden, id];
        status.textContent = '';
      };
      text.append(checkbox, ' ', label);
      row.append(text);
      for (const [direction, title] of [[-1,'Move up'],[1,'Move down']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn';
        button.textContent = title;
        button.setAttribute('aria-label', title+' '+label);
        const target = index + direction;
        button.disabled = target < 0 || target >= draft.order.length;
        button.onclick = () => {
          [draft.order[index],draft.order[target]] = [draft.order[target],draft.order[index]];
          renderDraft(id,direction);
        };
        row.append(button);
        if (id === focusId && direction === focusDirection && !button.disabled) queueMicrotask(() => button.focus());
      }
      list.append(row);
      if (id === focusId && (index === 0 && focusDirection === -1 || index === draft.order.length-1 && focusDirection === 1)) {
        queueMicrotask(() => checkbox.focus());
      }
    });
  }

  open.onclick = () => {
    if (!firebaseUser || page !== 'Devices') return;
    scope = currentScope();
    const saved = accountPreferences.overviewLayout || defaultLayout();
    draft = {order:[...saved.order],hidden:[...saved.hidden]};
    const groups = new Map([['all','All devices']]);
    for (const device of devices) {
      const key = rowGroupKey(device);
      if (key) groups.set(key,deviceGroupLabel(device)||'Ungrouped');
    }
    const selected = accountPreferences.defaultGroup || 'all';
    if (!groups.has(selected)) groups.set(selected,'Unavailable group');
    group.replaceChildren(...Array.from(groups,([key,label])=>new Option(label,key)));
    group.value = selected;
    status.textContent = '';
    saveNotice.textContent = '';
    renderDraft();
    dialog.showModal();
  };
  form.querySelector('[data-cancel]').onclick = () => dialog.close();
  form.querySelector('[data-reset]').onclick = () => {
    draft = defaultLayout();
    status.textContent = 'Default layout selected. Save to apply it.';
    renderDraft();
  };
  async function saveDashboard() {
    if(saving)return;
    if(!firebaseUser||scope!==currentScope()){
      status.textContent='Your sign-in changed. Reopen Customize dashboard and try again.';
      return;
    }
    if(draft.hidden.length===cards.size){
      status.textContent='Keep at least one card visible.';
      return;
    }
    const defaults=defaultLayout();
    const layout=!draft.hidden.length&&draft.order.every((id,i)=>id===defaults.order[i])?null:draft;
    const saveScope=scope,defaultGroup=group.value;
    const controls=[...form.querySelectorAll('button,input,select')];
    const states=controls.map(control=>control.disabled);
    saving=true;
    controls.forEach(control=>{control.disabled=true});
    saveButton.textContent='Saving…';
    status.textContent='Saving dashboard…';
    try{
      const result=await api('preferences',{
        action:'save',preferences:{overviewLayout:layout,defaultGroup}
      },AbortSignal.timeout(15000));
      if(saveScope!==currentScope())return;
      if(!result?.preferences||!Object.hasOwn(result.preferences,'overviewLayout')){
        throw Error('The Firebase backend did not return a dashboard layout. Deploy Functions and Hosting together, then try again.');
      }
      applyAccountPreferences(result.preferences);
      saveNotice.textContent='Dashboard saved.';
      dialog.close();
    }catch(error){
      if(saveScope!==currentScope())return;
      status.textContent='Dashboard could not be saved. '+error.message;
      if(error.httpStatus===400&&error.message.startsWith('Unsupported personal preference.')){
        try{
          const saved=await api('preferences',{action:'get'},AbortSignal.timeout(10000));
          if(saveScope===currentScope()&&saved.preferences&&!Object.hasOwn(saved.preferences,'overviewLayout')){
            status.textContent='Firebase is serving a backend without dashboard layout support. Deploy Functions and Hosting together. '+error.message;
          }
        }catch{
          // Keep the original save error and its reference visible.
        }
      }
    }finally{
      saving=false;
      saveButton.textContent='Save dashboard';
      controls.forEach((control,i)=>{control.disabled=states[i]});
    }
  }
  saveButton.onclick=saveDashboard;
  form.onsubmit=event=>{event.preventDefault();void saveDashboard()};
  dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault()});

  const applyPreferences = applyAccountPreferences;
  applyAccountPreferences = function(value){
    applyPreferences(value);
    applyLayout();
  };
  const previousNavigate = navigate;
  navigate = function(name,mode){
    if(name!=='Overview')restoreCards();
    previousNavigate(name,mode);
    applyLayout();
  };
  const previousOpenDevice = openDeviceDetails;
  openDeviceDetails = function(id,mode){
    toolbar.hidden = true;
    restoreCards();
    return previousOpenDevice(id,mode);
  };
  const style = document.createElement('style');
  style.textContent = `
    .overview-layout-toolbar[hidden]{display:none!important}
    .overview-layout-toolbar{display:flex;align-items:center;gap:10px;margin-inline-start:auto}
    .overview-custom-grid:not([hidden]){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-bottom:22px}
    #overview.has-custom-overview>.stats,#overview.has-custom-overview>.overview-traffic-row{display:none}
    .overview-custom-grid>.card{min-width:0}
    .overview-custom-grid>#network-traffic-card{grid-column:1/-1}
    .overview-card-hidden{display:none!important}
    .overview-layout-dialog{width:min(620px,calc(100vw - 28px));max-height:85vh;overflow:auto;color:var(--text)}
    .overview-layout-dialog::backdrop{background:rgb(0 0 0 / 55%)}
    .overview-layout-dialog .overview-card-order{list-style:none;padding:0}
    .overview-card-order>li{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0}
    .overview-card-order label{flex:1 1 190px}
    .overview-layout-actions{display:flex;flex-wrap:wrap;gap:8px}
    @media(max-width:1100px){.overview-custom-grid:not([hidden]){grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:600px){.overview-custom-grid:not([hidden]){grid-template-columns:minmax(0,1fr)}}
  `;
  document.head.append(style);
  applyLayout();
})();
