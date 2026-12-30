const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const validId=id=>typeof id==='string'&&/^[\w-]{1,128}$/.test(id);

export async function incidentHandoff({db,uid,ownerEmail,root,role,actorUid,actorEmail,body,now=Date.now()}){
 const {action,incidentId,requestId}=body;
 if(!validId(incidentId))throw fail('Select a valid incident.');
 const alert=root.collection('alerts').doc(incidentId);
 const ref=root.collection('incidentHandoffs').doc(incidentId);
 const empty={investigation:null,notes:[],checklist:null};
 if(action==='handoff-get'){
  const [incident,handoff]=await Promise.all([alert.get(),ref.get()]);
  if(!incident.exists)throw fail('Incident no longer available.',404);
  return {status:200,data:{...empty,...handoff.data(),open:incident.data().status==='active'}};
 }
 if(!['owner','operator'].includes(role)||!actorUid)throw fail('Only owners and operators can update incident handoffs.',403);
 if(!['investigate','handoff-note','assign','save-checklist'].includes(action))throw fail('Choose a valid handoff action.');
 const text=typeof body.note==='string'?body.note.trim():'';
 if(action==='handoff-note'&&(!text||text.length>500||!validId(requestId)))throw fail('Enter a note of 1–500 characters.');
 const assignee=typeof body.assignee==='string'?body.assignee.trim().toLowerCase():'';
 const nextAction=typeof body.nextAction==='string'?body.nextAction.trim().slice(0,300):'';
 if(action==='assign'&&assignee&&assignee!==ownerEmail?.toLowerCase()){
  const members=await db.collection('routerdeskMembers').where('ownerUid','==',uid).limit(100).get();
  if(!members.docs.some(doc=>doc.data().email===assignee&&doc.data().role==='operator'))throw fail('Choose a current operator or owner.');
 }
 const steps=['confirm-scope','check-uplink','review-telemetry','notify-team','verify-recovery'];
 if(action==='save-checklist'&&(!Array.isArray(body.completed)||body.completed.length>steps.length||
  new Set(body.completed).size!==body.completed.length||!body.completed.every(step=>steps.includes(step))||
  typeof body.nextAction!=='string'||body.nextAction.length>300))throw fail('Enter valid checklist steps and a next action of up to 300 characters.');
 const actor=String(actorEmail||role).slice(0,254);
 const result=await root.firestore.runTransaction(async tx=>{
  const [incident,snapshot]=await Promise.all([tx.get(alert),tx.get(ref)]);
  if(!incident.exists)throw fail('Incident no longer available.',404);
  const data={...empty,...snapshot.data()};
  const open=incident.data().status==='active';
  if(action==='save-checklist'){
   if(body.previousTime!==(data.checklist?.time??null))throw fail('The checklist changed. Reopen the handoff before saving.',409);
   data.checklist={completed:body.completed,nextAction,by:actor,time:Math.max(now,(data.checklist?.time||0)+1)};
  }else if(action==='assign'){
   if(!open)throw fail('Only open incidents can be assigned.',409);
   data.assignment=assignee?{assignee,nextAction,by:actor,time:now}:null;
  }else if(action==='investigate'){
   if(!open)throw fail('Only open incidents can be marked Investigating.',409);
   if(!data.investigation)data.investigation={actor,time:now};
  }else if(!data.notes.some(note=>note.id===requestId)){
   if(data.notes.length>=100)throw fail('This incident already has 100 handoff notes.',409);
   data.notes=[...data.notes,{id:requestId,actor,time:now,text}];
  }
  tx.set(ref,data);
  return {...data,open};
 });
 return {status:200,data:result};
}
