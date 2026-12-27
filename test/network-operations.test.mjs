import test from 'node:test';
import assert from 'node:assert/strict';
import {networkOperations,poolCapacity} from '../functions/network-operations.mjs';
import {memoryFirestore} from './memory-firestore.mjs';

test('pool counts merge overlapping IPv4 ranges and deduplicate allocated addresses',()=>{
 const [p]=poolCapacity([{name:'ppp',ranges:'10.0.0.1-10.0.0.4,10.0.0.3-10.0.0.5'}],
  [{pool:'ppp',address:'10.0.0.2'},{pool:'ppp',address:'10.0.0.2'},{pool:'other',address:'10.0.0.4'}]);
 assert.deepEqual(p,{name:'ppp',total:5,used:1,available:4,chained:false});
 assert.equal(poolCapacity([{name:'odd',ranges:'invalid'}],[])[0].total,null);
});
test('only the owner can configure operations on a saved router',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner'),devices=root.collection('devices');
 await devices.doc('core').set({name:'Core'});
 const body={action:'save',deviceId:'core',enabled:true,gateway:'192.168.1.1',primary:'WAN3',backup:'WAN4',capacity:10000,threshold:80};
 await assert.rejects(networkOperations({root,devices,role:'viewer',body}),{status:403});
 await assert.rejects(networkOperations({root,devices,role:'owner',body:{...body,deviceId:'other'}}),{status:404});
 const saved=await networkOperations({root,devices,role:'owner',body});
 assert.equal(saved.data.settings.primary,'WAN3');
 assert.equal((await devices.doc('core').get()).data().networkOperations.capacity,10000);
});
