import {createHash} from 'node:crypto';
import {open,router} from './routeros.mjs';
import {driveToken} from './drive-offline.mjs';
const fail=(message,status=502)=>Object.assign(Error(message),{status});
export const MAX_ROUTER_COPY_BYTES=500000;
export function rosString(value){return '"'+[...Buffer.from(value,'utf8')].map(b=>'\\'+b.toString(16).padStart(2,'0').toUpperCase()).join('')+'"'}
export async function readRouterFileBytes(credentials,file,{fetcher=fetch}={}){
 const size=Number(file.size);if(!Number.isSafeInteger(size)||size<=0||size>MAX_ROUTER_COPY_BYTES)throw fail('Direct router copies require a non-empty file no larger than 500 KB.',413);
 const parts=[];for(let offset=0;offset<size;){const length=Math.min(24576,size-offset),script=':local r [/file/read file='+rosString(file.name)+' offset='+offset+' chunk-size='+length+']; :put [:convert ($r->"data") from=raw to=base64]';
  const result=await router(credentials,'execute',fetcher,{script,'as-string':''},20000);const output=Array.isArray(result)?result[0]?.ret:result?.ret,encoded=typeof output==='string'?output.replace(/[\r\n]/g,'').trim():'';
  if(!encoded||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded))throw fail('RouterOS did not return binary-safe file data. Check support and permission for execute, file/read and convert to base64.');
  const bytes=Buffer.from(encoded,'base64');if(bytes.length!==length||bytes.toString('base64')!==encoded)throw fail('Router file read was incomplete. No Drive copy was created.');parts.push(bytes);offset+=bytes.length;
 }
 const records=await router(credentials,'file?.proplist=.id,name,size,last-modified',fetcher),current=Array.isArray(records)?records.find(f=>f.name===file.name&&(!file['.id']||String(f['.id']??'')===String(file['.id']))):null;
 if(!current||Number(current.size)!==size||(file['last-modified']&&current['last-modified']!==file['last-modified']))throw fail('The router file changed while reading. Refresh and retry.',409);
 return Buffer.concat(parts);
}
async function driveRequest(token,path,options={},fetcher=fetch){const response=await fetcher('https://www.googleapis.com/'+path,{...options,headers:{...(options.headers||{}),Authorization:'Bearer '+token},signal:AbortSignal.timeout(20000)});if(!response.ok)throw fail('Google Drive copy failed (HTTP '+response.status+'). Check the unattended connection.',502);return response.json()}
export async function copyRouterFileToDrive({root,devices,uid,key,body,fetcher=fetch}){
 if(!/^[a-zA-Z0-9_-]{1,128}$/.test(body.deviceId||'')||(body.fileId!==undefined&&(typeof body.fileId!=='string'||body.fileId.length>256||/[\x00-\x1f\x7f]/.test(body.fileId)))||typeof body.name!=='string'||body.name.length>255)throw fail('Select a valid router backup file.',400);
 const doc=await devices.doc(body.deviceId).get();if(!doc.exists)throw fail('Device not found.',404);const settings=await root.collection('settings').doc('automation').get();if(!settings.data()?.config?.drive?.connected)throw fail('Connect unattended Google Drive in Automation first.',400);
 const credentials=await open(doc.data().credential,uid,{DEVICE_CREDENTIAL_KEY:key}),records=await router(credentials,'file?.proplist=.id,name,type,size,last-modified',fetcher),file=Array.isArray(records)?records.find(f=>f.name===body.name&&(!body.fileId||String(f['.id']??'')===body.fileId)):null;
 if(!file||!(/\.(backup|rsc)$/i.test(file.name)||file.type==='backup'))throw fail('This backup file no longer matches the router file list. Refresh files and retry.',404);
 const transferId=createHash('sha256').update(body.deviceId+'\0'+file.name).digest('hex'),ref=root.collection('routerFileTransfers').doc(transferId),now=Date.now();
 await root.firestore.runTransaction(async tx=>{const prior=await tx.get(ref);if(prior.data()?.status==='copying'&&now-prior.data().startedAt<180000)throw fail('This router file is already being copied.',409);tx.set(ref,{deviceId:body.deviceId,name:file.name,status:'copying',startedAt:now,error:null},{merge:true})});
 try{const bytes=await readRouterFileBytes(credentials,file,{fetcher}),sha256=createHash('sha256').update(bytes).digest('hex'),md5=createHash('md5').update(bytes).digest('hex'),sourceKey=createHash('sha256').update(body.deviceId+'\0'+file.name+'\0'+sha256).digest('hex'),token=await driveToken({record:settings.data(),uid,key,fetcher});
 const query="trashed=false and appProperties has { key='routerdeskSource' and value='"+sourceKey+"' }",existing=await driveRequest(token,'drive/v3/files?q='+encodeURIComponent(query)+'&fields=files(id,name,size,md5Checksum)&pageSize=10',{},fetcher);let uploaded=existing.files?.find(f=>Number(f.size)===bytes.length&&f.md5Checksum===md5);
 if(!uploaded){const folderQuery="trashed=false and mimeType='application/vnd.google-apps.folder' and appProperties has { key='routerdeskRouterFiles' and value='swiftstream-portal' }",folders=await driveRequest(token,'drive/v3/files?q='+encodeURIComponent(folderQuery)+'&fields=files(id)&pageSize=10',{},fetcher);let folder=folders.files?.[0]?.id;if(!folder)folder=(await driveRequest(token,'drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'RouterDesk Router Files',mimeType:'application/vnd.google-apps.folder',appProperties:{routerdeskRouterFiles:'swiftstream-portal'}})},fetcher)).id;
 const boundary='rd_'+sourceKey,metadata={name:file.name.split('/').pop(),parents:[folder],mimeType:/\.backup$/i.test(file.name)?'application/octet-stream':'text/plain',appProperties:{routerdeskSource:sourceKey,sha256,routerdeskProject:'swiftstream-portal-router-files'}},payload=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: '+metadata.mimeType+'\r\n\r\n',bytes,'\r\n--'+boundary+'--\r\n']);
 uploaded=await driveRequest(token,'upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body:payload},fetcher);
 uploaded=await driveRequest(token,'drive/v3/files/'+encodeURIComponent(uploaded.id)+'?fields=id,name,size,md5Checksum',{},fetcher);if(Number(uploaded.size)!==bytes.length||uploaded.md5Checksum!==md5)throw fail('Drive checksum verification failed. The original router file is unchanged.');}
 const result={deviceId:body.deviceId,name:file.name,fileId:uploaded.id,sizeBytes:bytes.length,sha256,copiedAt:Date.now(),status:'copied'};await ref.set({...result,error:null},{merge:true});return{status:200,data:result};
 }catch(error){try{await ref.set({status:'failed',error:error.status?error.message:'Router file copy failed. Check router and Drive access.'},{merge:true})}catch{}throw error}
}
