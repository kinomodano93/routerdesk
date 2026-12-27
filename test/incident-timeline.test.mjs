import test from 'node:test';import assert from 'node:assert/strict';import {incidentTimeline,timelineRange} from '../functions/incident-timeline.mjs';import {memoryFirestore} from './memory-firestore.mjs';import {assertRole} from '../functions/access.mjs';
const now=Date.parse('2026-11-21T12:00:00+08:00'),start=Date.parse('2026-11-21T00:00:00+08:00');async function setup(){const {db}=memoryFirestore(),root=db.collection('users').doc('owner'),devices=root.collection('devices');await devices.doc('one').set({name:'Router one',host:'vpn.example',port:1,location:'Office',credential:'SECRET'});await devices.doc('two').set({name:'Router two',host:'vpn.example',port:2,group:'Branch'});return{root,devices}}
test('timeline uses inclusive Philippine dates with real date/range validation',()=>{assert.equal(timelineRange('2026-11-21','2026-11-21',now).start,start);assert.equal(timelineRange('2026-11-21','2026-11-21',now).end,start+86400000);for(const [a,b]of [['2026-02-30','2026-03-01'],['2026-11-22','2026-11-22'],['2026-10-01','2026-11-21'],['2026-11-21','2026-11-20']])assert.throws(()=>timelineRange(a,b,now))});
test('timeline scopes endpoint/port/group and links deliveries by exact alert ID only',async()=>{const {root,devices}=await setup();await root.collection('alerts').doc('a').set({endpoint:'vpn.example:1',type:'connection',title:'Offline',message:'Cannot reach router',firstSeen:start+1000,resolvedAt:start+61000,status:'resolved',severity:'critical'});await root.collection('alerts').doc('b').set({endpoint:'vpn.example:2',type:'disk-storage',title:'Disk',firstSeen:start+5000,status:'active'});await root.collection('notificationOutbox').doc('exact').set({createdAt:start+1000,status:'sent',deliveredChannels:['telegram'],event:{alertId:'a'}});await root.collection('notificationOutbox').doc('nearby').set({createdAt:start+1001,status:'failed',lastError:'Do not link',event:{alertId:'different'}});const result=await incidentTimeline({root,devices,now,body:{action:'list',group:'group:office',startDay:'2026-11-21',endDay:'2026-11-21'}});assert.equal(result.data.events.length,2);assert.ok(result.data.events.every(e=>e.deviceId==='one'));const recovery=result.data.events.find(e=>e.kind==='Recovery observed');assert.equal(recovery.durationMs,60000);assert.equal(recovery.deliveries.length,1);assert.equal(recovery.deliveries[0].id,'exact');assert.ok(!JSON.stringify(result).includes('SECRET'));assert.ok(!JSON.stringify(result).includes('Do not link'));await assert.rejects(incidentTimeline({root,devices,now,body:{action:'list',group:'group:office',deviceId:'two'}}),/workspace\/group/)});
test('reboots label estimates, maintenance planned overlap is retained, status/type filters are explicit',async()=>{const {root,devices}=await setup();await devices.doc('one').collection('rdReboots').doc('1').set({observedAt:start+1000,estimatedBootAt:start-1000,maintenance:true});await root.collection('rdActivity').doc('m').set({time:start-1000,action:'maintenance_started',deviceId:'one',outcome:'success',maintenanceUntil:start+100000});const result=await incidentTimeline({root,devices,now,body:{action:'list',deviceId:'one',startDay:'2026-11-21',endDay:'2026-11-21'}});assert.equal(result.data.events.length,2);assert.equal(result.data.events.find(e=>e.category==='reboot').estimatedBootAt,start-1000);assert.equal(result.data.events.find(e=>e.category==='maintenance').time,start-1000);const active=await incidentTimeline({root,devices,now,body:{action:'list',deviceId:'one',status:'active',startDay:'2026-11-21',endDay:'2026-11-21'}});assert.equal(active.data.events.length,0);assertRole('viewer','incident-timeline',{action:'list'});assert.throws(()=>assertRole('viewer','incident-timeline',{action:'save'}));await assert.rejects(incidentTimeline({root,devices,now,body:{action:'list',deviceId:'foreign'}}),/workspace\/group/)});
test('summary merges router outages, preserves alerts and uses only measured session counts',async()=>{
  const {root,devices}=await setup(), alerts=root.collection('alerts');
  const onset=start+20*60000,recovery=onset+5*60000;
  for(const [id,type,endpoint,firstSeen,resolvedAt] of [
    ['outage','connection','vpn.example:1',onset,recovery],
    ['stale','stale','vpn.example:1',onset+1000,recovery-1000],
    ['related','pppoe','vpn.example:1',onset+2000,recovery],
    ['unrelated','pppoe','vpn.example:2',onset+2000,recovery]
  ])await alerts.doc(id).set({type,endpoint,firstSeen,resolvedAt,status:'resolved',title:id});
  const history=devices.doc('one').collection('rdHistory');
  await history.doc('before').set({time:onset-60000,pppoeSessionCount:12});
  await history.doc('missing').set({time:recovery+120000,pppoeSessionCount:null});
  await history.doc('after').set({time:recovery+60000,pppoeSessionCount:0});
  const {data}=await incidentTimeline({root,devices,now,body:{action:'list',includeSummaries:true}});
  assert.equal(data.events.length,8);
  assert.equal(data.summaries.length,1);
  const [summary]=data.summaries;
  assert.deepEqual(summary.refs,['outage','stale']);
  assert.deepEqual(summary.related.map(e=>e.id),['related']);
  assert.equal(summary.before.count,12);
  assert.equal(summary.after.count,0);
});
test('outage context is scoped to the router and omits configuration metadata for viewers',async()=>{
  const {root,devices}=await setup(), onset=start+60000;
  await root.collection('alerts').doc('outage').set({endpoint:'vpn.example:1',type:'connection',firstSeen:onset,status:'active'});
  await devices.doc('one').collection('rdReboots').doc('before').set({observedAt:start-60000});
  await devices.doc('one').collection('rdEvents').doc('link').set({time:onset,linkEvents:[
    {name:'WAN3',from:'up',to:'down',time:onset}]});
  await devices.doc('two').collection('rdEvents').doc('link').set({time:onset,linkEvents:[
    {name:'Foreign',from:'up',to:'down',time:onset}]});
  await root.collection('backups').doc('change').set({deviceId:'one',createdAt:onset-1000,
    tracking:{state:'changed'},content:'SENSITIVE EXPORT'});
  const body={action:'list',includeSummaries:true,startDay:'2026-11-21',endDay:'2026-11-21'};
  const owner=await incidentTimeline({root,devices,now,body,role:'owner'});
  assert.deepEqual(owner.data.summaries[0].context.events.map(e=>e.kind),['reboot','configuration','link']);
  assert.doesNotMatch(JSON.stringify(owner.data),/SENSITIVE EXPORT|Foreign/);
  const viewer=await incidentTimeline({root,devices,now,body,role:'viewer'});
  assert.deepEqual(viewer.data.summaries[0].context.events.map(e=>e.kind),['reboot','link']);
});
