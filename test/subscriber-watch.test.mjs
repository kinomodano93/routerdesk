import test from 'node:test';
import assert from 'node:assert/strict';
import {subscriberWatch,saveWatchedComparison} from '../functions/subscriber-watch.mjs';
import {memoryFirestore} from './memory-firestore.mjs';

test('pinned sessions persist comparisons and count distinct accounts with recent loss',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner'),devices=root.collection('devices');
 await devices.doc('router').set({name:'Core'});
 const call=(action,role='operator',fields={})=>subscriberWatch({root,devices,role,
  body:{action,deviceId:'router',username:'alice',callerId:'A',...fields}});
 await assert.rejects(call('pin','viewer'),{status:403});
 await call('pin');
 await saveWatchedComparison(root,'router','alice',{callerId:'B',checkedAt:Date.now(),subscriber:{loss:100},internet:{loss:0}});
 await saveWatchedComparison(root,'router','alice',{callerId:'A',checkedAt:Date.now(),subscriber:{loss:10},internet:{loss:0}});
 const {data}=await call('get','viewer');
 assert.equal(data.rows[0].samples.length,1);
 assert.equal(data.lossAccounts,1);
 await call('unpin');
 assert.equal((await call('get')).data.rows.length,0);
});
