import test from 'node:test';
import assert from 'node:assert/strict';
import {automationService} from '../functions/automation-service.mjs';
import {memoryFirestore} from './memory-firestore.mjs';
test('traffic ranges query saved owner minute samples, scope interfaces, preserve missing values',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner'),devices=root.collection('devices'),now=Date.now();await devices.doc('a').set({host:'router'});await root.collection('settings').doc('automation').set({config:{monitorEnabled:true}});
 for(const [id,age,rx] of [['recent',100000,1200],['older',2*3600000,10],['ancient',25*3600000,20]])await devices.doc('a').collection('rdHistory').doc(id).set({time:now-age,interfaces:[{name:'wan',rx,tx:2},{name:'lan',rx:50,tx:50}]});
 const call=body=>automationService({db,root,devices,uid:'owner',body:{action:'traffic-history',deviceId:'a',interfaces:['wan','missing'],...body}});
 for(const [hours,count] of [[1,1],[6,2],[24,2]]){const result=await call({hours});assert.equal(result.data.samples.length,count);assert.equal(result.data.collectionEnabled,true);assert.deepEqual(result.data.samples.at(-1).interfaces,[{name:'wan',rx:1200,tx:2},{name:'missing',rx:null,tx:null}]);}
 assert.equal((await call({hours:2})).status,400);assert.equal((await call({hours:1,interfaces:[]})).status,400);assert.equal((await call({hours:1,deviceId:'foreign'})).status,404);
});
