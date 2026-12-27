import test from 'node:test';
import assert from 'node:assert/strict';
import {automationService} from '../functions/automation-service.mjs';
import {memoryFirestore} from './memory-firestore.mjs';
test('traffic ranges query saved owner minute samples, scope interfaces, preserve missing values',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner'),devices=root.collection('devices'),now=Date.now();await devices.doc('a').set({host:'router'});await root.collection('settings').doc('automation').set({config:{monitorEnabled:true}});
 for(const [id,age,rx] of [['recent',100000,1200],['older',2*3600000,10],['ancient',25*3600000,20]])await devices.doc('a').collection('rdHistory').doc(id).set({time:now-age,ping:id==='recent'?{avg:0}:null,interfaces:[{name:'wan',rx,tx:2},{name:'lan',rx:50,tx:50}]});
 const call=body=>automationService({db,root,devices,uid:'owner',body:{action:'traffic-history',deviceId:'a',interfaces:['wan','missing'],...body}});
 for(const [hours,count] of [[1,1],[6,2],[24,2]]){const result=await call({hours});assert.equal(result.data.samples.length,count);assert.equal(result.data.collectionEnabled,true);assert.deepEqual(result.data.samples.at(-1).interfaces,[{name:'wan',rx:1200,tx:2},{name:'missing',rx:null,tx:null}]);}
 const savedPing=await call({hours:6,interfaces:[],pingOnly:true});
 assert.deepEqual(savedPing.data.samples.map(s=>s.pingAvg),[null,0]);
 assert.ok(savedPing.data.samples.every(s=>s.interfaces.length===0));
 assert.equal((await call({hours:2})).status,400);assert.equal((await call({hours:1,interfaces:[]})).status,400);assert.equal((await call({hours:1,deviceId:'foreign'})).status,404);
});

test('short History and PPPoE Diagnostics use minute samples and preserve zero and missing values',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner'),devices=root.collection('devices'),now=Date.now();
 const device=devices.doc('a');await device.set({host:'router'});
 await root.collection('settings').doc('automation').set({config:{monitorEnabled:true,pppEnabled:true}});
 for(const [id,age] of [['recent',60000],['compare',420000],['twelve-hours',7200000]]){
   await device.collection('rdHistory').doc(id).set({time:now-age,ping:{avg:0,loss:0},
     interfaces:[{name:'WAN3',rx:0,tx:7}],ppp:[{username:'alice',callerId:'A',rx:2,tx:3},{username:'alice',callerId:'B',rx:10,tx:11}]});
 }
 const call=body=>automationService({db,root,devices,uid:'owner',body:{deviceId:'a',...body}});
 for(const [range,minutes,count] of [['5m',5,1],['1h',60,2]]){
   const {data}=await call({action:'history',range,interfaces:['WAN3'],compare:true});
   assert.equal(data.duration,minutes*60000);assert.equal(data.resolution,'minute');assert.equal(data.current.length,count);
   assert.equal(data.current.at(-1).rx,0);assert.equal(data.current.at(-1).pingAvg,0);
   if(range==='5m')assert.equal(data.previous.length,1);
   const ppp=await call({action:'ppp-history',range,username:'alice',callerId:'A'});
   assert.equal(ppp.data.current.length,count);
   assert.equal(ppp.data.current.at(-1).rx,2);
 }
 const missing=await call({action:'history',range:'5m',interfaces:['WAN3','missing']});
 assert.equal(missing.data.current[0].rx,null);
});

test('12-hour comparison uses bounded hourly rollups and excludes the incomplete hour',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner'),devices=root.collection('devices');
 const device=devices.doc('a');await device.set({host:'router'});
 const end=Math.floor(Date.now()/3600000)*3600000;
 for(let i=0;i<=24;i++){
  await device.collection('rdHourly').doc(String(i)).set({time:end-i*3600000,
   interfaces:[{name:'WAN3',count:1,rxSum:i,txSum:0}]});
 }
 const {data}=await automationService({db,root,devices,uid:'owner',body:{
  action:'history',deviceId:'a',range:'12h',interfaces:['WAN3'],compare:true
 }});
 assert.equal(data.current.length,12);
 assert.equal(data.previous.length,12);
 assert.equal(data.current.at(-1).rx,1);
 assert.equal(data.previous.at(-1).rx,13);
 assert.equal(data.completedHours,true);
});
