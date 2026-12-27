import test from 'node:test';
import assert from 'node:assert/strict';
import {loadFirebaseGoogleClient} from '../functions/google-oauth-client.mjs';
import {authorizeDrive} from '../functions/drive-offline.mjs';
import {publicAutomation,decryptAutomationSecrets} from '../functions/automation-settings.mjs';
import {memoryFirestore} from './memory-firestore.mjs';

test('Firebase Google OAuth configuration is read with a server token and setup errors hide provider details',async()=>{
 const client=await loadFirebaseGoogleClient({accessToken:'server-token',fetcher:async(url,options)=>{assert.equal(url,'https://identitytoolkit.googleapis.com/v2/projects/swiftstream-portal/defaultSupportedIdpConfigs/google.com');assert.equal(options.headers.Authorization,'Bearer server-token');return Response.json({enabled:true,clientId:'existing.apps.googleusercontent.com',clientSecret:'private-secret'})}});
 assert.equal(client.clientSecret,'private-secret');
 for(const response of [Response.json({error:'private-provider-error'},{status:403}),Response.json({enabled:false,clientId:'existing.apps.googleusercontent.com',clientSecret:'private-secret'})])await assert.rejects(loadFirebaseGoogleClient({accessToken:'server-token',fetcher:async()=>response}),error=>error.status===503&&!error.message.includes('private-provider-error'));
});

test('Authorize works without saved client fields, encrypts discovered client and keeps automation disabled',async()=>{
 const {db}=memoryFirestore(),uid='owner',key=Buffer.alloc(32,9).toString('base64'),root=db.collection('routerdeskUsers').doc(uid);let reads=0;
 const result=await authorizeDrive({db,root,uid,key,ownerEmail:'owner@example.com',clientLoader:async()=>{reads++;return{clientId:'existing.apps.googleusercontent.com',clientSecret:'private-secret'}}});
 const url=new URL(result.url);assert.equal(url.searchParams.get('client_id'),'existing.apps.googleusercontent.com');assert.equal(url.searchParams.get('access_type'),'offline');assert.equal(url.searchParams.get('redirect_uri'),'https://swiftstream-portal-routerdesk.web.app/api/automation/drive/callback');assert.ok(!result.url.includes('private-secret'));
 const record=(await root.collection('settings').doc('automation').get()).data();assert.equal(record.config.monitorEnabled,false);assert.equal(record.config.backups.enabled,false);assert.equal(decryptAutomationSecrets(record,uid,key).driveClientSecret,'private-secret');assert.ok(!JSON.stringify(publicAutomation(record)).includes('private-secret'));
 await authorizeDrive({db,root,uid,key,ownerEmail:'owner@example.com',clientLoader:async()=>{throw Error('Should reuse encrypted configuration')}});assert.equal(reads,1);
});
