import test from 'node:test';
import assert from 'node:assert/strict';
import {service} from '../functions/service.mjs';
import {memoryFirestore} from './memory-firestore.mjs';

test('incident handoffs are scoped, attributed and independent of outage status',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner');
 const alert=root.collection('alerts').doc('incident');
 await alert.set({status:'active'});
 const call=(action,role,body={})=>service({
  db,uid:'owner',role,actorUid:role,actorEmail:'operator@example.com',
  path:'incident-timeline',body:{action,incidentId:'incident',...body}
 });
 await assert.rejects(call('investigate','viewer'),{status:403});
 await assert.rejects(call('handoff-get','viewer',{incidentId:'other'}),{status:404});
 const opened=await call('investigate','operator');
 assert.equal(opened.data.investigation.actor,'operator@example.com');
 assert.equal((await alert.get()).data().status,'active');
 await call('handoff-note','operator',{note:'Checking WAN3',requestId:'one'});
 await call('handoff-note','operator',{note:'Checking WAN3',requestId:'one'});
 assert.equal((await call('handoff-get','viewer')).data.notes.length,1);
 const checklist={completed:['check-uplink'],nextAction:'Verify recovery',previousTime:null};
 await assert.rejects(call('save-checklist','viewer',checklist),{status:403});
 const updated=await call('save-checklist','operator',checklist);
 assert.equal(updated.data.checklist.nextAction,'Verify recovery');
 await assert.rejects(call('save-checklist','operator',checklist),{status:409});
 await alert.set({status:'resolved'},{merge:true});
 await assert.rejects(call('investigate','operator'),{status:409});
 assert.equal((await call('handoff-get','viewer')).data.open,false);
});
