toolsPanel.addEventListener('click',event=>{
 const button=event.target.closest('[data-handoff]');
 if(!button||page!=='Incident timeline'||!firebaseUser)return;
 const incidentId=button.dataset.handoff;
 const epoch=toolsEpoch, user=firebaseUser, workspace=workspaceId;
 const dialog=document.createElement('dialog');
 dialog.className='card';
 dialog.style.cssText='width:min(560px,calc(100vw - 24px));max-height:85vh;overflow:auto';
 dialog.innerHTML='<h2>Incident handoff</h2><p role="status"></p><div data-handoff-state></div><p data-assignment></p><fieldset data-checklist hidden><legend>Troubleshooting checklist</legend><div data-steps></div><label>Next handoff action<input maxlength="300" data-check-next></label><p data-check-by></p><button type="button" class="btn" data-save-checklist>Save checklist</button></fieldset><ol></ol><form><label>Handoff note<textarea maxlength="500" required rows="3" style="display:block;width:100%"></textarea></label><button type="submit" class="btn primary">Add note</button> <button type="button" class="btn" data-investigate>Mark Investigating</button><fieldset data-assignment-form><legend>Incident assignment</legend><label>Assignee email<input type="email" maxlength="254" placeholder="Blank to unassign"></label><label>Next action<input maxlength="300"></label><button type="button" class="btn" data-assign>Save assignment</button></fieldset></form><button type="button" class="btn" data-close>Close</button>';
 const status=dialog.querySelector('[role="status"]');
 const form=dialog.querySelector('form'),note=form.querySelector('textarea');
 const investigate=form.querySelector('[data-investigate]');
 const writable=['owner','operator'].includes(workspaceRole);
 const assignmentFields=form.querySelector('[data-assignment-form]');
 const [assignee,nextAction]=assignmentFields.querySelectorAll('input');
 const checklist=dialog.querySelector('[data-checklist]'),checkNext=checklist.querySelector('[data-check-next]');
 const checkSave=checklist.querySelector('[data-save-checklist]');
 const steps=[['confirm-scope','Confirm affected routers and subscribers'],['check-uplink','Check the uplink and failover'],
  ['review-telemetry','Review traffic, latency and optics'],['notify-team','Notify the team'],['verify-recovery','Verify recovery']];
 for(const [id,label] of steps){
  const row=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.value=id;
  row.style.display='block';
  row.append(input,' '+label);
  checklist.querySelector('[data-steps]').append(row);
 }
 function renderChecklist(data){
  checklist.hidden=false;
  const saved=data.checklist;
  for(const input of checklist.querySelectorAll('[type=checkbox]'))input.checked=saved?.completed.includes(input.value)||false;
  checkNext.value=saved?.nextAction||'';
  checklist.querySelector('[data-check-by]').textContent=saved?'Updated by '+saved.by+' · '+formatWorkspaceDateTime(saved.time):'';
  checkSave.hidden=!writable;
 }
 checkSave.onclick=()=>{
  if(writable&&report&&!busy)void request('save-checklist',{
   completed:[...checklist.querySelectorAll('[type=checkbox]:checked')].map(input=>input.value),
   nextAction:checkNext.value.trim(),previousTime:report.checklist?.time??null});
 };
 let busy=false,report=null,pendingNote=null;
 const current=()=>dialog.open&&epoch===toolsEpoch&&user===firebaseUser&&workspace===workspaceId&&page==='Incident timeline';
 function renderHandoff(data){
  report=data;
  renderChecklist(data);
  dialog.querySelector('[data-handoff-state]').textContent=data.investigation
   ? (data.open?'Investigating':'Investigation started')+' · '+data.investigation.actor+' · '+formatWorkspaceDateTime(data.investigation.time)
   : data.open?'Open incident · No investigation recorded':'Incident recovered';
  dialog.querySelector('[data-assignment]').textContent=data.assignment
   ? 'Assigned to '+data.assignment.assignee+' · '+(data.assignment.nextAction||'No next action') : 'Unassigned';
  assignmentFields.hidden=!data.open;
  assignee.value=data.assignment?.assignee||'';
  nextAction.value=data.assignment?.nextAction||'';
  investigate.hidden=!data.open||!!data.investigation;
  const list=dialog.querySelector('ol');
  list.replaceChildren();
  for(const item of data.notes){
   const row=document.createElement('li'),metadata=document.createElement('strong'),body=document.createElement('p');
   metadata.textContent=item.actor+' · '+formatWorkspaceDateTime(item.time);
   body.textContent=item.text;
   body.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';
   row.append(metadata,body);
   list.append(row);
  }
  if(!data.notes.length)list.textContent='No handoff notes yet.';
  form.hidden=!writable;
 }
 async function request(action,extra={}){
  if(busy||!current())return;
  busy=true;
  checklist.disabled=true;
  for(const control of form.elements)control.disabled=true;
  status.textContent=action==='handoff-get'?'Loading handoff…':'Saving handoff…';
  try{
   const data=await api('incident-timeline',{action,incidentId,...extra},AbortSignal.timeout(15000));
   if(!current())return;
   renderHandoff(data);
   if(action==='handoff-note'){note.value='';pendingNote=null}
   status.textContent=action==='handoff-get'?'':'Handoff saved.';
  }catch(error){if(current())status.textContent=error.message}
  finally{busy=false;checklist.disabled=!writable;for(const control of form.elements)control.disabled=false}
 }
 form.hidden=true;
 form.onsubmit=e=>{
  e.preventDefault();
  if(!writable||!report||busy)return;
  const text=note.value.trim();
  if(!text){status.textContent='Enter a handoff note.';return}
  if(pendingNote?.text!==text)pendingNote={text,id:crypto.randomUUID()};
  void request('handoff-note',{note:text,requestId:pendingNote.id});
 };
 assignmentFields.querySelector('[data-assign]').onclick=()=>{
  if(writable&&report?.open&&assignee.reportValidity())void request('assign',{assignee:assignee.value,nextAction:nextAction.value});
 };
 investigate.onclick=()=>{if(writable&&report?.open)void request('investigate')};
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 dialog.showModal();
 void request('handoff-get');
});
