import {randomBytes} from 'node:crypto';
import {router} from './routeros.mjs';
const fail=(message,status=502)=>Object.assign(Error(message),{status});
export async function readRouterExport(credentials,{fetcher=fetch,maxBytes=500000,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 const base='routerdesk-export-'+randomBytes(16).toString('hex'),filename=base+'.rsc';let exportPath=filename,fileId=null,content='',cleanupWarning=null,generatedFound=false;
 try{
  await router(credentials,'export',fetcher,{file:base,compact:''},30000);
  let size=0,priorSize=null,ready=false;
  for(let attempt=0;attempt<8;attempt++){
   if(attempt)await wait(Math.min(2000,250*2**(attempt-1)));
   const records=await router(credentials,'file?.proplist=.id,name,size',fetcher);
   const matches=Array.isArray(records)?records.filter(f=>f.name===filename||f.name==='flash/'+filename):[];
   if(matches.length>1)throw fail('Multiple export paths were reported. No file was selected.');
   const file=matches[0];if(!file)continue;generatedFound=true;
   const id=typeof file['.id']==='string'?file['.id']:typeof file['.id']==='number'?String(file['.id']):'';
   fileId=id&&id.length<=256&&!/[\x00-\x1f\x7f]/.test(id)?id:null;exportPath=file.name;size=Number(file.size);
   if(!Number.isSafeInteger(size)||size<0)throw fail('RouterOS returned an invalid export file size.');
   if(size>maxBytes)throw fail('Configuration export exceeds the 500 KB backup limit.',413);
   if(size>0&&size===priorSize){ready=true;break}priorSize=size;
  }
  if(!ready)throw fail(generatedFound?'RouterOS export did not finish writing within the wait window. Retry when the router is less busy.':'The export command completed, but its .rsc file did not appear in the RouterOS file list. Test /export file=routerdesk-test in the router terminal and inspect /file print.');
  if(size>maxBytes)throw fail('Configuration export exceeds the 500 KB backup limit.',413);
  let offset=0;const parts=[];
  while(offset<size){const response=await router(credentials,'file/read',fetcher,{file:exportPath,'chunk-size':String(Math.min(32768,size-offset)),offset:String(offset)});const chunk=Array.isArray(response)?response[0]?.data:response?.data;if(typeof chunk!=='string'||!chunk.length)throw fail('RouterOS returned an incomplete export file. No backup was saved.');const bytes=Buffer.from(chunk,'utf8');if(bytes.length>32768||offset+bytes.length>size)throw fail('RouterOS export file size changed while reading. Retry the backup.');parts.push(bytes);offset+=bytes.length}
  content=Buffer.concat(parts).toString('utf8');if(Buffer.byteLength(content)!==size||!content.trim())throw fail('RouterOS export could not be verified. No backup was saved.');
 }catch(error){throw fail('Configuration export failed. '+(error.status?error.message:'Check router connectivity and REST export/file access.'),error.status||502)}
 finally{if(generatedFound)try{await router(credentials,'file/remove',fetcher,{'.id':fileId||exportPath})}catch{cleanupWarning='Temporary export '+exportPath+' could not be removed from the router. Remove only this file manually.'}}
 return{content,cleanupWarning};
}
