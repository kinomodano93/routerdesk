import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {driveResultPage} from '../functions/drive-result.mjs';
import {automationService} from '../functions/automation-service.mjs';
import {memoryFirestore} from './memory-firestore.mjs';

test('Drive callback posts only a safe result to the Firebase origin and clears callback query',()=>{
 for(const failure of [null,{code:'cancelled',message:'Consent declined </script><script>bad()</script>'}]){
  const page=driveResultPage(failure),script=page.html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];let delivered,cleared;const element={};
  vm.runInNewContext(script,{document:{getElementById:()=>element},history:{replaceState:(a,b,path)=>cleared=path},window:{opener:{postMessage:(data,origin)=>delivered={data,origin}}},setTimeout:()=>{}});
  assert.equal(delivered.origin,'https://swiftstream-portal-routerdesk.web.app');assert.equal(delivered.data.ok,!failure);assert.equal(cleared,'/api/automation/drive/callback');assert.ok(!script.includes('</script>'));assert.ok(!('code_verifier' in delivered.data));assert.ok(page.html.includes('nonce="'+page.nonce+'"'));
 }
});
test('Drive setup exposes public identifiers without credentials',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner');await root.collection('settings').doc('automation').set({config:{drive:{clientId:'client.apps.googleusercontent.com'}},secrets:'private-encrypted-value'});
 const result=await automationService({db,root,uid:'owner',body:{action:'drive-setup'}});assert.equal(result.data.clientId,'client.apps.googleusercontent.com');assert.equal(result.data.redirectUri,'https://swiftstream-portal-routerdesk.web.app/api/automation/drive/callback');assert.ok(!JSON.stringify(result).includes('private-encrypted-value'));
});
