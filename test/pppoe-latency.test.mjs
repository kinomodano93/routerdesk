import test from 'node:test';
import assert from 'node:assert/strict';
import {seal} from '../functions/routeros.mjs';
import {networkDiagnostics} from '../functions/network-diagnostics.mjs';
import {assertRole} from '../functions/access.mjs';

test('subscriber latency uses the live assigned IP and rejects ambiguous sessions',async()=>{
 const key=Buffer.alloc(32,2).toString('base64');
 const credential=await seal({host:'router.example.com',port:443,username:'monitor',password:'fixture'},'owner',{DEVICE_CREDENTIAL_KEY:key});
 const devices={doc:()=>({get:async()=>({exists:true,data:()=>({credential})})})};
 const active=[{name:'alice',service:'pppoe','caller-id':'A',address:'10.1.1.3'},{name:'alice',service:'pppoe','caller-id':'B',address:'10.1.1.4'}];
 const targets=[];
 const fetcher=async(url,options)=>{
  if(url.endsWith('/ppp/active/print'))return Response.json(active);
  targets.push(JSON.parse(options.body).address);
  return Response.json([{time:'1ms'},{time:'2ms'},{status:'timeout'}]);
 };
 const call=body=>networkDiagnostics({devices,uid:'owner',key,fetcher,body:{deviceId:'router',action:'pppoe-latency',username:'alice',...body}});
 assert.equal((await call({})).status,409);
 assert.equal((await call({username:'offline'})).status,404);
 const {data}=await call({callerId:'A',address:'8.8.8.8'});
 assert.deepEqual(targets,['10.1.1.3']);
 assert.equal(data.avg,1.5);
 assert.equal(data.loss,33);
 const internet=await call({action:'internet-latency',address:'10.1.1.99'});
 assert.equal(internet.data.address,'8.8.8.8');
 assert.deepEqual(targets,['10.1.1.3','8.8.8.8']);
 assert.doesNotThrow(()=>assertRole('operator','network-diagnostics',{action:'internet-latency'}));
 assert.throws(()=>assertRole('viewer','network-diagnostics',{action:'pppoe-latency'}));
 assert.doesNotThrow(()=>assertRole('operator','network-diagnostics',{action:'pppoe-latency'}));
});

test('comparison jitter uses consecutive replies and preserves no-reply and unavailable states',async()=>{
 const {summarizeComparisonPing}=await import('../functions/network-diagnostics.mjs');
 const result=summarizeComparisonPing([{time:'1ms'},{time:'4ms'},{status:'timeout'},{time:'10ms'},{time:'11ms'}]);
 assert.equal(result.jitter,2);
 assert.equal(result.loss,20);
 assert.equal(result.sent,5);
 assert.equal(summarizeComparisonPing([{status:'timeout'}]).jitter,null);
 assert.equal(summarizeComparisonPing([{sent:'10',received:'0'}]).unavailable,true);
});
