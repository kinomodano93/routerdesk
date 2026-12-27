import test from 'node:test';import assert from 'node:assert/strict';import {personalPreferences,validatePersonalPreferences} from '../functions/preferences.mjs';import {memoryFirestore} from './memory-firestore.mjs';import {service} from '../functions/service.mjs';
test('preferences are isolated by verified actor inside the workspace and reset changes only that account',async()=>{const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner');await personalPreferences({root,actorUid:'viewer',body:{action:'save',preferences:{theme:'dark',density:'compact',timezone:'UTC',clock:'24h',alertToasts:false}},now:1000});await personalPreferences({root,actorUid:'owner',body:{action:'save',preferences:{theme:'light'}},now:2000});const viewer=await personalPreferences({root,actorUid:'viewer',body:{action:'get'}});assert.equal(viewer.data.preferences.theme,'dark');assert.equal(viewer.data.preferences.timezone,'UTC');assert.equal(viewer.data.preferences.alertToasts,false);await personalPreferences({root,actorUid:'viewer',body:{action:'save',preferences:{theme:'system'}}});assert.equal((await personalPreferences({root,actorUid:'viewer',body:{action:'get'}})).data.preferences.clock,'24h');await personalPreferences({root,actorUid:'viewer',body:{action:'reset'}});assert.equal((await personalPreferences({root,actorUid:'viewer',body:{action:'get'}})).data.preferences.theme,'system');assert.equal((await personalPreferences({root,actorUid:'owner',body:{action:'get'}})).data.preferences.theme,'light')});
test('preferences reject unsupported fields, spoofed identities, unsafe startup routes and invalid timezones',async()=>{const {db}=memoryFirestore(),root=db.collection('users').doc('owner');for(const input of [{pollInterval:1},{alertToasts:'false'},{theme:'evil'},{landingPage:'Team access'},{timezone:'unknown/time'},{clock:'strange'},{bandwidth:'bytes'},{defaultGroup:'wrong'}])assert.throws(()=>validatePersonalPreferences(input));await assert.rejects(personalPreferences({root,actorUid:'viewer',body:{action:'get',actorUid:'owner'}}));await assert.rejects(personalPreferences({root,actorUid:null,body:{action:'get'}}),e=>e.status===401);assert.equal(validatePersonalPreferences({}).timezone,'Asia/Manila')});
test('viewer can edit personal preferences through service but cannot write device/workspace settings',async()=>{const {db}=memoryFirestore();await service({db,uid:'owner',actorUid:'viewer',role:'viewer',path:'preferences',body:{action:'save',preferences:{landingPage:'Devices',defaultGroup:'group:Office',bandwidth:'gbps'}}});const result=await service({db,uid:'owner',actorUid:'viewer',role:'viewer',path:'preferences',body:{action:'get'}});assert.equal(result.data.preferences.landingPage,'Devices');assert.equal(result.data.preferences.defaultGroup,'group:office');assert.equal((await db.collection('routerdeskUsers').doc('owner').collection('settings').get()).size,0);assert.equal((await db.collection('routerdeskUsers').doc('owner').collection('devices').get()).size,0);await assert.rejects(service({db,uid:'owner',actorUid:'viewer',role:'viewer',path:'settings',body:{action:'save',trafficSources:[]}}),e=>e.status===403)});

test('dashboard layout is account scoped and partial preference updates preserve it',async()=>{
  const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner');
  const order=['monitoring-status-card','network-traffic-card','overview-pppoe','interface-traffic-card'];
  const overviewLayout={order,hidden:['interface-traffic-card']};
  const save=preferences=>personalPreferences({root,actorUid:'viewer',body:{action:'save',preferences}});
  await save({overviewLayout,defaultGroup:'group:Office'});
  const result=await save({theme:'dark'});
  assert.deepEqual(result.data.preferences.overviewLayout,overviewLayout);
  assert.equal(result.data.preferences.defaultGroup,'group:office');
  const owner=await personalPreferences({root,actorUid:'owner',body:{action:'get'}});
  assert.equal(owner.data.preferences.overviewLayout,null);
  assert.throws(()=>validatePersonalPreferences({overviewLayout:{order,hidden:order}}));
  assert.throws(()=>validatePersonalPreferences({overviewLayout:{order:[...order.slice(0,3),order[0]],hidden:[]}}));
  assert.equal((await save({overviewLayout:null})).data.preferences.overviewLayout,null);
});

test('legacy stored keys and invalid stored values cannot block dashboard saves',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner');
 const ref=root.collection('userPreferences').doc('viewer');
 await ref.set({notificationsReadAt:123,preferences:{theme:'dark',density:'obsolete',oldDashboard:true}});
 const args={db,uid:'owner',actorUid:'viewer',role:'viewer',path:'preferences'};
 const overviewLayout={order:['monitoring-status-card','network-traffic-card','overview-pppoe','interface-traffic-card'],hidden:['interface-traffic-card']};
 const saved=await service({...args,body:{action:'save',preferences:{overviewLayout,defaultGroup:'all'}}});
 assert.equal(saved.status,200);
 assert.deepEqual(saved.data.preferences.overviewLayout,overviewLayout);
 assert.equal(saved.data.preferences.theme,'dark');
 assert.equal(saved.data.preferences.density,'comfortable');
 const loaded=await service({...args,body:{action:'get'}});
 assert.equal(loaded.data.notificationsReadAt,123);
 assert.equal(Object.hasOwn(loaded.data.preferences,'oldDashboard'),false);
 assert.deepEqual(loaded.data.preferences.overviewLayout,overviewLayout);
 await assert.rejects(personalPreferences({root,actorUid:'viewer',body:{action:'save',preferences:{oldDashboard:true}}}),/Unsupported personal preference/);
});
