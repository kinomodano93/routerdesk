import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {open,router} from './routeros.mjs';
const ID=/^[a-zA-Z0-9_-]{1,128}$/;
export const MAX_EXPORT_BYTES=500000;
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export function exportText(result){const content=typeof result?.ret==='string'?result.ret:Array.isArray(result)?result.map(row=>typeof row?.ret==='string'?row.ret:'').filter(Boolean).join('\n'):'';if(!content.trim())throw fail('RouterOS did not return configuration text. Check export/read permissions and RouterOS REST support.',502);if(Buffer.byteLength(content)>MAX_EXPORT_BYTES)throw fail('Configuration export exceeds the 500 KB backup limit.',413);return content}
export function encryptBackup(content,uid,id,key){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',Buffer.from(key,'base64'),iv);cipher.setAAD(Buffer.from(uid+':backup:'+id));const encrypted=Buffer.concat([cipher.update(content,'utf8'),cipher.final()]);return['v1',iv.toString('base64'),cipher.getAuthTag().toString('base64'),encrypted.toString('base64')].join('.')}
export function decryptBackup(blob,uid,id,key){try{const [version,iv,tag,encrypted]=blob.split('.');if(version!=='v1')throw Error('Version');const decipher=createDecipheriv('aes-256-gcm',Buffer.from(key,'base64'),Buffer.from(iv,'base64'));decipher.setAAD(Buffer.from(uid+':backup:'+id));decipher.setAuthTag(Buffer.from(tag,'base64'));return Buffer.concat([decipher.update(Buffer.from(encrypted,'base64')),decipher.final()]).toString('utf8')}catch{throw fail('Backup cannot be decrypted. Verify the original encryption key is still configured.',500)}}
export function backupMetadata(doc){const b=doc.data();return{id:doc.id,deviceId:b.deviceId,deviceName:b.deviceName,endpoint:b.endpoint,filename:b.filename,createdAt:b.createdAt,sizeBytes:b.sizeBytes,sha256:b.sha256,format:'rsc',driveFileId:b.driveFileId||null}}
export async function handleBackups({uid,body,key,root,devices,fetcher=fetch}){
 const backups=root.collection('backups');
 if(body.action==='list'){const result=await backups.orderBy('createdAt','desc').limit(100).get();return{status:200,data:{backups:result.docs.map(backupMetadata)}}}
 if(body.action==='create'){
  if(!ID.test(body.deviceId||''))throw fail('Select a device.');
  const device=await devices.doc(body.deviceId).get();if(!device.exists)throw fail('Device not found.',404);
  const d=device.data(),credentials=await open(d.credential,uid,{DEVICE_CREDENTIAL_KEY:key});let result;
  try{result=await router(credentials,'export',fetcher,{})}catch(e){throw fail('Configuration export failed. Check RouterOS read/export permissions. '+e.message,e.status||502)}
  const content=exportText(result),ref=backups.doc(),createdAt=Date.now(),name=String(d.name||'router').replace(/[^a-zA-Z0-9_-]/g,'-').slice(0,40),filename=name+'-'+new Date(createdAt).toISOString().replace(/[:.]/g,'-')+'-'+ref.id.slice(0,6)+'.rsc';
  const record={deviceId:device.id,deviceName:d.name,endpoint:d.host+':'+d.port,filename,createdAt,sizeBytes:Buffer.byteLength(content),sha256:createHash('sha256').update(content).digest('hex'),ciphertext:encryptBackup(content,uid,ref.id,key)};
  await ref.set(record);return{status:200,data:{backup:backupMetadata({id:ref.id,data:()=>record})}};
 }
 if(!ID.test(body.id||''))throw fail('Invalid backup ID.');const ref=backups.doc(body.id),doc=await ref.get();if(!doc.exists)throw fail('Backup not found.',404);
 if(body.action==='download'){const content=decryptBackup(doc.data().ciphertext,uid,doc.id,key);if(createHash('sha256').update(content).digest('hex')!==doc.data().sha256)throw fail('Backup integrity check failed.',500);return{status:200,data:{filename:doc.data().filename,content,sha256:doc.data().sha256}}}
 if(body.action==='drive-record'){if(typeof body.driveFileId!=='string'||!/^[a-zA-Z0-9_-]{10,200}$/.test(body.driveFileId))throw fail('Invalid Google Drive file ID.');await ref.set({driveFileId:body.driveFileId},{merge:true});return{status:200,data:{saved:true}}}
 return{status:400,data:{error:'Unsupported backup action.'}};
}
