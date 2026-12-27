import test from 'node:test';
import assert from 'node:assert/strict';
import {telegramCommand,runTelegramAssistant,telegramAssistantSettings} from '../functions/telegram-assistant.mjs';
import {encryptAutomationSecrets} from '../functions/automation-settings.mjs';
import {memoryFirestore} from './memory-firestore.mjs';

test('plain-language questions select fixed read-only commands',()=>{
 assert.equal(telegramCommand('Which routers are offline?'),'status');
 assert.equal(telegramCommand('/wan3@routerdesk_bot'),'wan3');
 assert.equal(telegramCommand('what changed in the last 24 hours?'),'digest');
 assert.equal(telegramCommand('delete the router'),'help');
});

test('assistant replies only to the configured private user and advances the update offset',async()=>{
 const {db}=memoryFirestore(),uid='owner',root=db.collection('routerdeskUsers').doc(uid);
 const key=Buffer.alloc(32,5).toString('base64'),now=Date.parse('2026-12-18T00:00:00Z');
 const record={config:{monitorEnabled:true,notifications:{telegram:true,chatId:'123'}},
  secrets:encryptAutomationSecrets({telegramToken:'100:fixture'},uid,key)};
 await root.collection('settings').doc('automation').set(record);
 await assert.rejects(telegramAssistantSettings({root,role:'viewer',body:{action:'get'}}),{status:403});
 await telegramAssistantSettings({root,role:'owner',body:{action:'save',enabled:true,digest:false,hour:8}});
 const requests=[];
 const update=(id,from,type='private')=>({update_id:id,message:{chat:{id:123,type},from:{id:from},text:'/status',date:now/1000}});
 const fetcher=async(url,options)=>{
  const method=url.split('/').at(-1);
  requests.push([method,JSON.parse(options.body)]);
  return Response.json({ok:true,result:method==='getUpdates'?[update(20,124),update(21,123,'group'),update(22,123)]:{}});
 };
 await runTelegramAssistant({root,devices:root.collection('devices'),uid,key,record,fetcher,now});
 assert.equal(requests.filter(([method])=>method==='sendMessage').length,1);
 assert.equal(requests[1][1].chat_id,'123');
 assert.equal((await root.collection('settings').doc('telegramAssistant').get()).data().offset,23);
});
