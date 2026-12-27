import test from 'node:test';import assert from 'node:assert/strict';
import {memoryFirestore} from './memory-firestore.mjs';import {service} from '../functions/service.mjs';import {maintenanceActive,suppressedUntil} from '../functions/maintenance.mjs';import {syncBackgroundAlerts,deliverOutbox} from '../functions/jobs.mjs';import {defaults} from '../functions/automation-settings.mjs';
test('maintenance API is owner scoped, validates duration, and preserves device credentials',async()=>{
 const {db}=memoryFirestore(),ref=db.collection('routerdeskUsers').doc('owner').collection('devices').doc('one');await ref.set({name:'Router',credential:'encrypted-secret'});
 const call=(body,uid='owner')=>service({db,uid,path:'devices',body});assert.equal((await call({action:'start-maintenance',token:'one',minutes:30},'other')).status,404);assert.equal((await call({action:'start-maintenance',token:'one',minutes:0})).status,400);
 const r=await call({action:'start-maintenance',token:'one',minutes:30,note:'Upgrade'});assert.ok(maintenanceActive(r.data.maintenance));assert.equal((await ref.get()).data().credential,'encrypted-secret');assert.ok(!JSON.stringify(r).includes('encrypted-secret'));assert.equal((await call({action:'end-maintenance',token:'one'})).data.maintenance,null);
});
test('outage suppression is endpoint-specific, expires exactly, and leaves CPU/backup notifications enabled',()=>{
 const windows=[{key:'["vpn.example",80]',endpoint:'vpn.example:80',maintenance:{until:1000}}];assert.equal(suppressedUntil({type:'connection',deviceKey:'["vpn.example",80]'},windows,999),1000);assert.equal(suppressedUntil({type:'connection',deviceKey:'["vpn.example",81]'},windows,999),null);assert.equal(suppressedUntil({type:'connection',deviceKey:'["vpn.example",80]'},windows,1000),null);for(const type of ['cpu','memory','scheduled-backup'])assert.equal(suppressedUntil({type,deviceKey:'["vpn.example",80]'},windows,999),null);
});
test('collector keeps outage history during maintenance and queues a persistent outage once after expiry',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner'),now=1000000,ref=root.collection('devices').doc('one'),config=defaults();config.notifications.telegram=true;
 await ref.set({name:'Router',host:'vpn.example',port:80,maintenance:{startedAt:now,until:now+60000}});const rows=[['Router','','Offline','vpn.example',0,0,'','','',{port:80,error:'Connection timeout',checkedAt:now,health:{consecutiveFailures:3}}]];
 await syncBackgroundAlerts({root,rows,config,now});assert.equal((await root.collection('notificationOutbox').get()).size,0);assert.equal((await root.collection('alerts').get()).size,1);
 await syncBackgroundAlerts({root,rows,config,now:now+60001});assert.equal((await root.collection('notificationOutbox').get()).size,1);await syncBackgroundAlerts({root,rows,config,now:now+120000});assert.equal((await root.collection('notificationOutbox').get()).size,1);
});
test('pending notifications are suppressed at delivery without calling Telegram or email',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner'),now=Date.now(),config=defaults();config.notifications.telegram=true;config.notifications.email=true;await root.collection('devices').doc('one').set({host:'vpn.example',port:80,maintenance:{startedAt:now,until:now+60000}});
 await root.collection('notificationOutbox').doc('job').set({status:'pending',createdAt:now,nextAttemptAt:now,event:{type:'packet-loss',deviceKey:'["vpn.example",80]',alertId:'alert'}});
 await deliverOutbox({root,record:{config},uid:'owner',key:Buffer.alloc(32).toString('base64'),ownerEmail:'owner@example.com',now,fetcher:()=>{throw Error('Must not send')}});assert.equal((await root.collection('notificationOutbox').doc('job').get()).data().status,'suppressed');
});
