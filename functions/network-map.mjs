import {createHash} from 'node:crypto';

const fail=(message,status=400)=>Object.assign(Error(message),{status});
const deviceId=value=>typeof value==='string'&&/^[\w-]{1,128}$/.test(value);

export async function networkMap({root,devices,role,body}){
 const ref=root.collection('settings').doc('networkMap');
 if(body.action==='get'){
  const snapshot=await ref.get();
  const links=snapshot.data()?.links||[];
  const ids=[...new Set(links.flatMap(link=>[link.from,link.to]))];
  const serviceRows=await Promise.all(ids.map(async id=>{
   const ref=devices.doc(id);
   const [device,plan]=await Promise.all([ref.get(),ref.collection('deviceOperations').doc('plan').get()]);
   return [id,device.exists?plan.data()?.services||[]:[]];
  }));
  return {status:200,data:{links,core:snapshot.data()?.core||null,services:Object.fromEntries(serviceRows)}};

 }
 if(role!=='owner')throw fail('Only the owner can edit the network map.',403);
 if(body.action==='set-core'){
  const core=body.core;
  if(core!==null&&!deviceId(core))throw fail('Choose a saved core router.');
  await root.firestore.runTransaction(async tx=>{
   if(core!==null&&!(await tx.get(devices.doc(core))).exists)throw fail('Core router was not found.',404);
   tx.set(ref,{core},{merge:true});
  });
  const saved=(await ref.get()).data();
  return {status:200,data:{links:saved.links||[],core:saved.core||null}};
 }
 if(!['add','remove'].includes(body.action))throw fail('Choose a network map action.');
 const {from,to}=body;
 const port=typeof body.port==='string'?body.port.trim():'';
 if(body.action==='add'&&(!deviceId(from)||!deviceId(to)||from===to||port.length>128||/[\x00-\x1f\x7f]/.test(port))){
  throw fail('Choose two different saved routers and a valid interface name.');
 }
 const linkId=body.action==='add'?createHash('sha256').update(JSON.stringify([from,to,port])).digest('hex'):body.id;
 if(typeof linkId!=='string'||! /^[a-f0-9]{64}$/.test(linkId))throw fail('Select a valid link.');
 const result=await root.firestore.runTransaction(async tx=>{
  const settings=(await tx.get(ref)).data()||{};
  const saved=settings.links||[],core=settings.core||null;
  if(body.action==='remove'){
   const updated=saved.filter(link=>link.id!==linkId);
   tx.set(ref,{links:updated},{merge:true});
   return {links:updated,core};
  }
  const [source,destination]=await Promise.all([tx.get(devices.doc(from)),tx.get(devices.doc(to))]);
  if(!source.exists||!destination.exists)throw fail('One of the routers has been removed.',404);
  if(saved.some(link=>link.id===linkId))return {links:saved,core};
  if(saved.length>=24)throw fail('The map supports up to 24 links.');
  const updated=[...saved,{id:linkId,from,to,port}];
  tx.set(ref,{links:updated},{merge:true});
  return {links:updated,core};
 });
 return {status:200,data:result};
}
