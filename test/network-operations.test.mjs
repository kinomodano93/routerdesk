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

test('failover verification distinguishes recovered, reachable, and missing probes',async()=>{
 const {reviewFailover}=await import('../functions/network-event-review.mjs');
 const step=300000;
 const change='Active IPv4 default gateway changed · A → B';
 const sample=(i,upstream,events=[])=>({time:i*step,services:{upstream},events});
 const rows=reviewFailover([sample(0,100),sample(1,100,[change]),sample(2,null),sample(3,0),
  sample(4,0,[change]),sample(5,null,[change])]);
 assert.deepEqual(rows.map(row=>[row.status,row.observedDelayMinutes]),[
  ['No probe result',null],['Reachable after change',null],['Recovery observed',10]
 ]);
});

test('subscriber impact uses mapped unique disconnects and recurring reports count each link transition',async()=>{
 const {summarizeNetworkIncidents,validateSubscriberGroups}=await import('../functions/network-event-review.mjs');
 const groups=validateSubscriberGroups([{name:'East',port:'WAN3',users:['alice','alice']}]);
 assert.throws(()=>validateSubscriberGroups([...groups,...groups]));
 const link=(name,time)=>({name,time,to:'down'});
 const disconnect=(username,time)=>({username,time,type:'disconnected'});
 const report=summarizeNetworkIncidents({groups,outages:[{type:'connection',start:1}],
  events:[{linkEvents:[link('WAN3',1000),link('WAN3',400000),link('other',1000)],
   events:[disconnect('alice',2000),disconnect('alice',3000),disconnect('bob',2000)]}]});
 assert.deepEqual(report.impact.map(row=>[row.mappedUsers,row.observedDisconnects]),[[1,0],[1,1]]);
 assert.equal(report.linkFlaps[0].count,2);
 assert.equal(report.routerOutages[0].count,1);
});

test('replay merges saved signals without exposing subscriber usernames',async()=>{
 const {memoryFirestore}=await import('./memory-firestore.mjs');
 const {networkOperations}=await import('../functions/network-operations.mjs');
 const {db}=memoryFirestore(),root=db.collection('roots').doc('owner'),devices=root.collection('devices'),ref=devices.doc('a');
 const end=Date.now(),time=end-30000;
 await ref.set({host:'a',port:443});
 await ref.collection('rdHistory').doc('one').set({time,interfaces:[{name:'wan',rx:0,tx:7}],ping:{avg:4}});
 await ref.collection('rdEvents').doc('one').set({time,events:[{type:'disconnected',username:'private'}]});
 await root.collection('opticalDays').doc('a_'+Math.floor(time/86400000)).set({samples:{one:{time,interfaceName:'wan',rxPowerDbm:-15}}});
 const {data}=await networkOperations({root,devices,role:'viewer',body:{action:'replay',deviceId:'a',start:time-1,end,port:'wan'}});
 assert.deepEqual(data.points.map(point=>point.kind),['Telemetry','Optical','PPPoE']);
 assert.equal(data.points[0].rx,0);
 assert.equal(data.points[2].disconnects,1);
 assert.ok(!JSON.stringify(data).includes('private'));
});
