import {loadFirebaseGoogleClient} from './google-oauth-client.mjs';
import {defaults} from './automation-settings.mjs';
import {randomBytes,createHash} from 'node:crypto';
import {decryptAutomationSecrets,encryptAutomationSecrets,publicAutomation} from './automation-settings.mjs';
export const ORIGIN='https://swiftstream-portal-routerdesk.web.app',REDIRECT=ORIGIN+'/api/automation/drive/callback';
export async function authorizeDrive({db,root,uid,key,ownerEmail,clientLoader=loadFirebaseGoogleClient}){const configRef=root.collection('settings').doc('automation'),doc=await configRef.get(),record=doc.exists?doc.data():{config:defaults()},secrets=decryptAutomationSecrets(record,uid,key);if(!record.config?.drive?.clientId||!secrets.driveClientSecret){const client=await clientLoader();record.config={...record.config,drive:{...record.config.drive,clientId:client.clientId}};secrets.driveClientSecret=client.clientSecret;await configRef.set({config:record.config,secrets:encryptAutomationSecrets(secrets,uid,key),credentialStatus:{...record.credentialStatus,drive:true}},{merge:true})}const state=randomBytes(32).toString('hex'),verifier=randomBytes(32).toString('base64url');await db.collection('routerdeskDriveStates').doc(state).set({uid,ownerEmail,verifier,expiresAt:Date.now()+600000});const query=new URLSearchParams({client_id:record.config.drive.clientId,redirect_uri:REDIRECT,response_type:'code',scope:'openid email https://www.googleapis.com/auth/drive.file',access_type:'offline',prompt:'consent',include_granted_scopes:'true',login_hint:ownerEmail,state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'});return{url:'https://accounts.google.com/o/oauth2/v2/auth?'+query,clientId:record.config.drive.clientId,redirectUri:REDIRECT}}
const callbackMessages={
 invalid_state:'The authorization link is missing or invalid. Return to Automation and click Authorize Google Drive again.',
 expired_state:'This authorization attempt expired or was already used. Start a new authorization from Automation; do not refresh the callback page.',
 state_store:'RouterDesk could not read the authorization attempt. Check the named Firestore database and function service account permissions.',
 owner_changed:'The configured owner changed during authorization. Start again using the authorized owner account.',
 settings_missing:'The saved Drive connection settings were not found. Start authorization again from Automation.',
 credentials:'RouterDesk could not decrypt the saved Drive credentials. Verify that routerdeskApi uses the original ROUTERDESK_CREDENTIAL_KEY; do not generate a new key.',
 cancelled:'Google Drive authorization was cancelled or did not return a code. Start again and grant consent.',
 invalid_client:'Google rejected the OAuth client credentials (invalid_client). Check the Google sign-in Web client configuration; a changed client secret requires updating the server connection.',
 invalid_grant:'Google rejected the authorization code (invalid_grant). Start a fresh authorization; do not reuse a callback link.',
 redirect_mismatch:'Google rejected the callback URL. Add the exact RouterDesk callback URL to the OAuth client used by this authorization.',
 token_exchange:'Google could not exchange the authorization code. Check the OAuth client configuration and try a fresh authorization.',
 token_network:'The function could not reach Google to exchange the authorization code. Check outbound access and retry.',
 identity:'RouterDesk could not verify the Google account. Retry authorization with the owner account.',
 wrong_owner:'The selected Google account is not the authorized RouterDesk owner. Choose the same account used to sign in to RouterDesk.',
 offline_missing:'Google did not return offline access. Revoke the RouterDesk connection in your Google account, then authorize again and grant consent.',
 save_failed:'Google authorized access, but RouterDesk could not save the connection. Check Firestore permissions and retry authorization.',
 unexpected:'Google Drive authorization failed unexpectedly. Start again and check the function logs for the diagnostic code.'
};
export function driveCallbackFailure(code){const safeCode=Object.hasOwn(callbackMessages,code)?code:'unexpected';return Object.assign(Error(callbackMessages[safeCode]),{driveCode:safeCode})}
export function publicDriveFailure(error){const code=Object.hasOwn(callbackMessages,error?.driveCode)?error.driveCode:'unexpected';return {code,message:callbackMessages[code]}}
export async function driveCallback({db,key,query,ownerEmail,fetcher=fetch}){
 let configRef,stored,stage='state_store';
 try{
  const state=typeof query.state==='string'?query.state:'';
  if(!/^[a-f0-9]{64}$/.test(state))throw driveCallbackFailure('invalid_state');
  const ref=db.collection('routerdeskDriveStates').doc(state);
  const authorization=await db.runTransaction(async tx=>{const doc=await tx.get(ref);if(!doc.exists)throw driveCallbackFailure('expired_state');const value=doc.data();if(value.expiresAt<Date.now())throw driveCallbackFailure('expired_state');tx.delete(ref);return value});
  if(typeof authorization.uid!=='string'||!authorization.uid||authorization.uid.includes('/'))throw driveCallbackFailure('invalid_state');
  configRef=db.collection('routerdeskUsers').doc(authorization.uid).collection('settings').doc('automation');
  if(authorization.ownerEmail?.toLowerCase()!==ownerEmail.toLowerCase())throw driveCallbackFailure('owner_changed');
  stage='settings_missing';const snapshot=await configRef.get();if(!snapshot.exists)throw driveCallbackFailure(stage);stored=snapshot.data();
  stage='credentials';const secrets=decryptAutomationSecrets(stored,authorization.uid,key);
  if(!stored.config?.drive?.clientId||!secrets.driveClientSecret)throw driveCallbackFailure('settings_missing');
  if(query.error||typeof query.code!=='string'||!query.code)throw driveCallbackFailure('cancelled');
  stage='token_network';const response=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:query.code,client_id:stored.config.drive.clientId,client_secret:secrets.driveClientSecret,redirect_uri:REDIRECT,grant_type:'authorization_code',code_verifier:authorization.verifier}),signal:AbortSignal.timeout(15000)});
  stage='token_exchange';const token=await response.json();
  if(!response.ok||!token.access_token){const code={invalid_client:'invalid_client',invalid_grant:'invalid_grant',redirect_uri_mismatch:'redirect_mismatch'}[token.error]||'token_exchange';throw driveCallbackFailure(code)}
  stage='identity';const infoResponse=await fetcher('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+token.access_token},signal:AbortSignal.timeout(12000)}),identity=await infoResponse.json();
  if(!infoResponse.ok||!identity.email_verified||typeof identity.email!=='string')throw driveCallbackFailure('identity');
  if(identity.email.toLowerCase()!==ownerEmail.toLowerCase())throw driveCallbackFailure('wrong_owner');
  if(!token.refresh_token&&!secrets.driveRefreshToken)throw driveCallbackFailure('offline_missing');
  secrets.driveRefreshToken=token.refresh_token||secrets.driveRefreshToken;
  stage='save_failed';const config={...stored.config,drive:{...stored.config.drive,connected:true,connectedEmail:identity.email,lastError:'',lastErrorCode:''}};
  await configRef.set({config,secrets:encryptAutomationSecrets(secrets,authorization.uid,key)},{merge:true});return ORIGIN+'/automation';
 }catch(error){
  const safe=error?.driveCode?error:driveCallbackFailure(stage),failure=publicDriveFailure(safe);
  if(configRef)try{await configRef.set({config:{...stored?.config,drive:{...stored?.config?.drive,lastError:failure.message,lastErrorCode:failure.code}}},{merge:true})}catch{}
  throw safe;
 }
}
export async function driveToken({record,uid,key,fetcher=fetch}){const secrets=decryptAutomationSecrets(record,uid,key);if(!secrets.driveRefreshToken||!secrets.driveClientSecret)throw Error('Unattended Google Drive is not connected.');const response=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:record.config.drive.clientId,client_secret:secrets.driveClientSecret,refresh_token:secrets.driveRefreshToken,grant_type:'refresh_token'}),signal:AbortSignal.timeout(15000)});const token=await response.json();if(!response.ok||!token.access_token)throw Error('Google Drive offline access expired or was revoked. Reconnect Drive in Automation settings.');return token.access_token}
export function driveApiFailure(status,data){const codes=[...(Array.isArray(data?.error?.errors)?data.error.errors.map(e=>e?.reason):[]),...(Array.isArray(data?.error?.details)?data.error.details.map(e=>e?.reason):[])];if(codes.some(c=>['accessNotConfigured','SERVICE_DISABLED','serviceDisabled'].includes(c)))return 'Google Drive API is disabled for the OAuth project. Enable Google Drive API in Google Cloud project swiftstream-portal, then retry.';if(codes.some(c=>['insufficientPermissions','ACCESS_TOKEN_SCOPE_INSUFFICIENT'].includes(c)))return 'Google Drive authorization lacks file access. Reauthorize Google Drive in Automation using the owner account.';if(codes.includes('storageQuotaExceeded'))return 'Google Drive storage quota is full. Free space in the owner account, then retry.';if(codes.some(c=>['dailyLimitExceeded','rateLimitExceeded','userRateLimitExceeded'].includes(c))||status===429)return 'Google Drive rate or daily limit reached. Retry later; the encrypted export remains stored.';if(codes.includes('insufficientFilePermissions'))return 'Google Drive denied access to the backup folder or file. Check owner-account access and reconnect Drive in Automation.';return 'Google Drive request failed (HTTP '+status+'). Check that Google Drive API is enabled for swiftstream-portal and reauthorize the owner account in Automation.'}
async function request(token,path,options={},fetcher=fetch){let response;try{response=await fetcher('https://www.googleapis.com/'+path,{...options,headers:{...(options.headers||{}),Authorization:'Bearer '+token},signal:AbortSignal.timeout(20000)})}catch{throw Error('Google Drive request timed out.')}if(response.status===404)return null;const data=await response.json();if(!response.ok)throw Object.assign(Error(driveApiFailure(response.status,data)),{status:502,driveFailure:true});return data}
export async function uploadScheduledBackup(options){return uploadExport({...options,scheduled:true})}
export async function trashScheduledBackup({token,backup,fetcher=fetch}){const path='drive/v3/files/'+encodeURIComponent(backup.driveFileId),file=await request(token,path+'?fields=id,trashed,appProperties',{},fetcher);if(!file||file.trashed)return;if(file.appProperties?.routerdeskProject!=='swiftstream-portal-automation'||file.appProperties?.backupId!==backup.id||file.appProperties?.scheduled!=='true')throw Error('Retention refused to trash a file not verified as an app-created scheduled backup.');await request(token,path+'?fields=id,trashed',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({trashed:true})},fetcher)}

export async function uploadManualBackup(options){return uploadExport({...options,scheduled:false})}
async function uploadExport({token,backup,content,scheduled,fetcher=fetch}){
 const project=scheduled?'swiftstream-portal-automation':'swiftstream-portal',bytes=Buffer.byteLength(content),md5=createHash('md5').update(content).digest('hex'),fields='id,name,size,md5Checksum';
 const matches=file=>file&&file.name===backup.filename&&Number(file.size)===bytes&&file.md5Checksum===md5;
 const existingQuery="trashed=false and appProperties has { key='routerdeskProject' and value='"+project+"' } and appProperties has { key='backupId' and value='"+backup.id+"' }";
 const existing=await request(token,'drive/v3/files?q='+encodeURIComponent(existingQuery)+'&fields=files('+fields+')&pageSize=100',{},fetcher),match=existing?.files?.find(matches);if(match)return match.id;
 const folderQuery="trashed=false and mimeType='application/vnd.google-apps.folder' and appProperties has { key='routerdeskProject' and value='"+project+"' }";
 const folders=await request(token,'drive/v3/files?q='+encodeURIComponent(folderQuery)+'&fields=files(id)&pageSize=10',{},fetcher);let folder=folders?.files?.[0]?.id;
 if(!folder)folder=(await request(token,'drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:scheduled?'RouterDesk Scheduled Backups':'RouterDesk Backups',mimeType:'application/vnd.google-apps.folder',appProperties:{routerdeskProject:project}})},fetcher))?.id;
 if(!folder)throw Error('Google Drive backup folder could not be created.');
 const boundary='routerdesk_'+randomBytes(12).toString('hex'),metadata={name:backup.filename,mimeType:'text/plain',parents:[folder],appProperties:{routerdeskProject:project,backupId:backup.id,sha256:backup.sha256,...(scheduled?{scheduled:'true'}:{})}},body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n',content,'\r\n--'+boundary+'--\r\n']);
 const file=await request(token,'upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body},fetcher);if(!file?.id)throw Error('Google Drive did not return a file ID.');
 const verified=await request(token,'drive/v3/files/'+encodeURIComponent(file.id)+'?fields='+fields,{},fetcher);if(!matches(verified))throw Error('Drive upload verification failed: filename, byte size or content checksum does not match. The encrypted export remains available; retry checks existing copies before uploading.');return file.id;
}
