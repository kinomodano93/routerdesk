import {onSchedule} from 'firebase-functions/v2/scheduler';
import {runAllOwners,cleanupHistory} from './jobs.mjs';
import {driveCallback} from './drive-offline.mjs';
import {onRequest} from 'firebase-functions/v2/https';
import {defineSecret,defineString} from 'firebase-functions/params';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {service} from './service.mjs';
const app=initializeApp();
const credentialKey=defineSecret('ROUTERDESK_CREDENTIAL_KEY');
const ownerEmail=defineString('ROUTERDESK_OWNER_EMAIL',{default:'youlo1709@gmail.com'});
const allowedOrigins=['https://swiftstream-portal-routerdesk.web.app','https://swiftstream-portal-routerdesk.firebaseapp.com'];
export const routerdeskApi=onRequest({region:'asia-southeast1',secrets:[credentialKey],timeoutSeconds:60,memory:'256MiB',maxInstances:3,concurrency:20,invoker:'public'},async(req,res)=>{
  res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');
  try{
    if(req.method==='GET'&&req.path==='/api/automation/drive/callback'){try{const location=await driveCallback({db:getFirestore(app,'routerdesk'),key:credentialKey.value(),query:req.query,ownerEmail:ownerEmail.value()});return res.redirect(302,location)}catch{return res.status(400).type('text/plain').send('Google Drive connection failed. Return to RouterDesk Automation and review the Drive connection error or start authorization again.')}}
    if(req.method!=='POST')return res.status(405).json({error:'POST required.'});
    const origin=req.get('origin');if(!allowedOrigins.includes(origin))return res.status(403).json({error:'Request origin is not allowed.'});
    const auth=req.get('authorization')||'';if(!auth.startsWith('Bearer '))return res.status(401).json({error:'Sign in to RouterDesk.'});
    let identity;try{identity=await getAuth().verifyIdToken(auth.slice(7),true)}catch{return res.status(401).json({error:'Your sign-in expired. Sign in again.'})}
    if(!identity.email_verified||identity.email?.toLowerCase()!==ownerEmail.value().toLowerCase())return res.status(403).json({error:'This account is not authorized for RouterDesk.'});
    if(!req.is('application/json')||!req.body||typeof req.body!=='object'||Array.isArray(req.body))return res.status(400).json({error:'A JSON object is required.'});
    if(Buffer.byteLength(JSON.stringify(req.body))>16384)return res.status(413).json({error:'Request too large.'});
    const result=await service({uid:identity.uid,path:req.path.replace(/^\/api\//,''),body:req.body,origin,key:credentialKey.value(),ownerEmail:identity.email,db:getFirestore(app,'routerdesk')});
    return res.status(result.status).json(result.data);
  }catch(error){return res.status(error.status||500).json({error:error.status?error.message:'Unable to complete the request. Check Firebase database and runtime configuration.'})}
});

export const routerdeskMonitor=onSchedule({region:'asia-southeast1',schedule:'every 1 minutes',timeZone:'Asia/Manila',secrets:[credentialKey],timeoutSeconds:540,memory:'512MiB',maxInstances:1,retryCount:0},async event=>{await runAllOwners({db:getFirestore(app,'routerdesk'),key:credentialKey.value(),ownerEmail:ownerEmail.value(),eventId:event.scheduleTime||String(Date.now()),isAuthorizedOwner:async uid=>{try{const u=await getAuth().getUser(uid);return!u.disabled&&u.emailVerified&&u.email?.toLowerCase()===ownerEmail.value().toLowerCase()}catch{return false}}})});
export const routerdeskRetention=onSchedule({region:'asia-southeast1',schedule:'every 24 hours',timeZone:'Asia/Manila',timeoutSeconds:540,memory:'256MiB',maxInstances:1,retryCount:0},async()=>cleanupHistory(getFirestore(app,'routerdesk')));
