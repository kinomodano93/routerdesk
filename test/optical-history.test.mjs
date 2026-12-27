import test from 'node:test';
import assert from 'node:assert/strict';
import {collectOptics} from '../functions/optical-history.mjs';
import {seal} from '../functions/routeros.mjs';

test('optical alerts require consecutive minutes, distinguish loss, and apply recovery hysteresis', async () => {
  const key = Buffer.alloc(32, 1).toString('base64');
  const credential = await seal({host:'router.example.com',username:'test',password:'test'},'owner',{DEVICE_CREDENTIAL_KEY:key});
  const data = {credential,host:'router.example.com',port:443,name:'Router',
    opticalPolicy:{interfaceName:'WAN3',threshold:-15,revision:1}};
  const device = {id:'one',ref:'device',exists:true,data:()=>data};
  const records = new Map([['device',data]]);
  const events = [];
  const root = {
    collection:name=>({doc:id=>name==='devices'?{get:async()=>device}:name+'/'+id}),
    firestore:{runTransaction:async fn=>fn({
      get:async ref=>({data:()=>records.get(ref)}),
      set(ref,value,options){
        records.set(ref,options?.merge?{...records.get(ref),...value}:value);
        if(ref.startsWith('notificationOutbox/'))events.push(value.event.status);
      }
    })}
  };
  let cycle=0;
  async function sample(rx, loss=false){
    const current=++cycle;
    await collectOptics({root,uid:'owner',key,device,cycle:current,config:{notifications:{telegram:true}},
      fetcher:async url=>Response.json(url.includes('/monitor')?
        [{name:'WAN3','sfp-rx-power':rx,'sfp-rx-loss':loss}]:[{name:'WAN3'}])});
  }
  for(const rx of [-16,-16])await sample(rx);
  await sample(-30,true);
  for(const rx of [-16,-16])await sample(rx);
  assert.deepEqual(events,[]);
  await sample(-16);
  assert.deepEqual(events,['active']);
  for(const rx of [-14,-14,-14.5,-14,-14])await sample(rx);
  assert.deepEqual(events,['active']);
  await sample(-14);
  assert.deepEqual(events,['active','resolved']);
  await sample(-30,true);
  await sample(-30,true);
  await sample(-30,true);
  assert.deepEqual(events,['active','resolved','active']);
  await sample(null,null);
  await sample(-12,false);
  await sample(null,null);
  await sample(-12,false);
  assert.deepEqual(events,['active','resolved','active']);
  await sample(-12,false);
  assert.deepEqual(events,['active','resolved','active','resolved']);

});
