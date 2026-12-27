import {randomBytes} from 'node:crypto';
import {ORIGIN} from './drive-offline.mjs';
export function driveResultPage(failure=null){
 const nonce=randomBytes(18).toString('base64');
 const payload=JSON.stringify({type:'routerdesk-drive-result',ok:!failure,...(failure?{code:failure.code,message:failure.message}:{})}).replace(/</g,'\\u003c');
 return {nonce,html:`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>RouterDesk Drive authorization</title><body><h1>Google Drive authorization</h1><p id="result"></p><a href="${ORIGIN}/automation">Return to RouterDesk Automation</a><script nonce="${nonce}">const result=${payload};document.getElementById('result').textContent=result.ok?'Google Drive is connected. You can close this window.':result.message+' ['+result.code+']';history.replaceState(null,'','/api/automation/drive/callback');if(window.opener){window.opener.postMessage(result,${JSON.stringify(ORIGIN)});if(result.ok)setTimeout(()=>window.close(),700)}else if(result.ok)location.replace(${JSON.stringify(ORIGIN+'/automation')});</script></body></html>`};
}
