import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryFirestore} from './memory-firestore.mjs';
import {nocTools,escalationStillNeeded} from '../functions/noc-tools.mjs';

test('pending escalation stops on investigation or recovery',async()=>{
 const {db}=memoryFirestore(),root=db.collection('users').doc('owner');
 const alert=root.collection('alerts').doc('a');
 await root.collection('settings').doc('nocEscalation').set({enabled:true});
 await alert.set({status:'active',severity:'critical'});
 assert.equal(await escalationStillNeeded(root,{alertId:'a'}),true);
 await root.collection('incidentHandoffs').doc('a').set({investigation:{time:100}});
 assert.equal(await escalationStillNeeded(root,{alertId:'a'}),false);
 await alert.set({status:'resolved'},{merge:true});
 assert.equal(await escalationStillNeeded(root,{alertId:'a'}),false);
});

test('restore drill permissions and backup ownership are enforced',async()=>{
 const {db}=memoryFirestore(),root=db.collection('users').doc('owner'),devices=root.collection('devices');
 await devices.doc('router').set({name:'Core'});
 await root.collection('backups').doc('copy').set({deviceId:'other'});
 const body={action:'record-drill',deviceId:'router',backupId:'copy',spare:'Lab',outcome:'passed',testedAt:10,requestId:'one'};
 const call=role=>nocTools({root,devices,role,actorUid:'user',body,now:20});
 await assert.rejects(call('viewer'),{status:403});
 await assert.rejects(call('operator'),{status:404});
});
