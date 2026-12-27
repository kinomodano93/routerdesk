import test from 'node:test';
import assert from 'node:assert/strict';
import {operationsReadiness,downstreamLinks} from '../functions/operations-readiness.mjs';
import {memoryFirestore} from './memory-firestore.mjs';

test('downstream traversal excludes unrelated routers and handles loops',()=>{
 const links=[{from:'core',to:'site'},{from:'site',to:'core'},{from:'other',to:'branch'}];
 assert.deepEqual([...downstreamLinks('core',links)],['site']);
});

test('a newer unverified copy requires a check even if an older copy passed',async()=>{
 const {db}=memoryFirestore(),root=db.collection('users').doc('owner'),devices=root.collection('devices'),now=100000;
 await devices.doc('router').set({name:'Core'});
 await root.collection('backups').doc('old').set({deviceId:'router',createdAt:100,driveUploadedAt:200,driveFileId:'a',verification:{checkedAt:300,drive:{status:'verified'}}});
 await root.collection('backups').doc('new').set({deviceId:'router',createdAt:400,driveUploadedAt:500,driveFileId:'b'});
 const {data}=await operationsReadiness({root,devices,now,body:{action:'backup',deviceId:'router'}});
 assert.equal(data.status,'Verification needed');
 assert.equal(data.uploadedAt,500);
});
