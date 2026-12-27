import test from 'node:test';
import assert from 'node:assert/strict';
import {service} from '../functions/service.mjs';
import {memoryFirestore} from './memory-firestore.mjs';

test('workspace network links are editable only by the owner and reference saved routers',async()=>{
 const {db}=memoryFirestore(),root=db.collection('routerdeskUsers').doc('owner');
 await root.collection('devices').doc('core').set({name:'Core'});
 await root.collection('devices').doc('site').set({name:'Site'});
 const call=(body,role='owner')=>service({db,uid:'owner',actorUid:role,role,path:'network-map',body});
 const add={action:'add',from:'core',to:'site',port:'WAN3'};
 await assert.rejects(call(add,'viewer'),{status:403});
 await assert.rejects(call({...add,to:'foreign'}),{status:404});
 await assert.rejects(call({...add,to:'core'}),{status:400});
 const result=await call(add),[link]=result.data.links;
 assert.equal(link.port,'WAN3');
 assert.deepEqual((await call(add)).data.links,[link]);
 assert.deepEqual((await call({action:'get'},'viewer')).data.links,[link]);
 assert.deepEqual((await call({action:'remove',id:link.id})).data.links,[]);
});

test('impact distinguishes a working alternate path, unknown alternate path and isolated routers',async()=>{
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 const impact=runInNewContext(readFileSync(new URL('../public/network-impact.js',import.meta.url),'utf8')+'\nmapOutageImpact');
 const link=(from,to,tone)=>({from,to,tone});
 const topology=[link('core','site','down'),link('site','leaf','up'),link('core','backup','up'),
  link('backup','site','unknown'),link('leaf','site','up'),link('foreign','elsewhere','down')];
 const states=()=>Object.fromEntries(impact('core',topology).map(({id,state})=>[id,state]));
 assert.deepEqual(states(),{site:'unknown',leaf:'unknown'});
 topology[3].tone='up';
 assert.deepEqual(states(),{site:'alternate',leaf:'alternate'});
 topology[3].tone='down';
 assert.deepEqual(states(),{site:'affected',leaf:'affected'});
});

test('validation finds missing interfaces and routers outside the mapped path',async()=>{
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 const validate=runInNewContext(readFileSync(new URL('../public/network-impact.js',import.meta.url),'utf8')+'\nvalidateMappedLinks');
 const missing={from:'core',to:'site',tone:'unknown',issue:'missing-interface'};
 const removed={from:'site',to:'removed',tone:'unknown'};
 const result=validate('core',[missing,removed],new Set(['core','site','remote']));
 assert.equal(result.missingInterfaces[0],missing);
 assert.equal(result.missingRouters[0],removed);
 assert.equal(result.disconnected.join(','),'remote');
});

test('path diagnostics prefer a working alternate and handle unmapped routers',async()=>{
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 const path=runInNewContext(readFileSync(new URL('../public/network-impact.js',import.meta.url),'utf8')+'\ndiagnosticPath');
 const links=[{from:'core',to:'site',tone:'down'},{from:'core',to:'backup',tone:'up'},
  {from:'backup',to:'site',tone:'up'},{from:'site',to:'core',tone:'up'}];
 assert.equal(path('core','site',links)[0].to,'backup');
 assert.equal(path('core','unmapped',links),null);
 assert.equal(path('core','site',links.slice(0,1))[0].tone,'down');
});
