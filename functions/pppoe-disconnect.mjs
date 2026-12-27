import {createHmac,timingSafeEqual,createHash} from 'node:crypto';
import {router} from './routeros.mjs';
const fail=(m,status=400)=>Object.assign(Error(m),{status});
const mac=(s,key)=>createHmac('sha256',Buffer.from(key,'base64')).update('pppoe-disconnect:'+s).digest('base64url');
const fingerprint=s=>JSON.stringify([s['.id'],s.name,s['session-id'],s['caller-id']||'',s.address||'']);
export async function disconnectPppoe({root,uid,key,credentials,body,fetcher=fetch,now=Date.now()}){
 const read=async()=>{const rows=await router(credentials,'ppp/active/print',fetcher,{'.proplist':'.id,name,service,session-id,caller-id,address,uptime'});if(!Array.isArray(rows))throw fail('Cannot read active sessions.',502);return rows.filter(s=>s.service==='pppoe')};
 if(body.action==='session-list'){if(typeof body.name!=='string'||!body.name||body.name.length>128)throw fail('Choose an account.');const rows=await read();return{status:200,data:{deviceId:body.deviceId,name:body.name,sessions:rows.filter(s=>s.name===body.name&&/^\*[0-9a-f]+$/i.test(s['.id'])&&s['session-id']).map(s=>{const payload=Buffer.from(JSON.stringify({uid,deviceId:body.deviceId,fingerprint:fingerprint(s),expires:now+120000})).toString('base64url');return{sessionId:s['session-id'],address:s.address||'',uptime:s.uptime||'',callerId:s['caller-id']||'',ticket:payload+'.'+mac(payload,key)}})}}}
 if(body.confirm!==true||typeof body.ticket!=='string'||body.ticket.length>4096)throw fail('Confirm the selected session.');
 const [payload,signature,...extra]=body.ticket.split('.');if(extra.length||!signature)throw fail('Invalid session selection.');const expected=Buffer.from(mac(payload,key)),given=Buffer.from(signature);if(expected.length!==given.length||!timingSafeEqual(expected,given))throw fail('Invalid session selection.');let claim;try{claim=JSON.parse(Buffer.from(payload,'base64url').toString())}catch{throw fail('Invalid session selection.')}
 if(claim.uid!==uid||claim.deviceId!==body.deviceId||!Number.isFinite(claim.expires)||claim.expires<now||claim.expires>now+120000)throw fail('Session selection expired. Refresh sessions.',409);
 const session=(await read()).find(s=>fingerprint(s)===claim.fingerprint);if(!session)throw fail('That session has ended or changed. Refresh sessions.',409);
 const ref=root.collection('pppoeDisconnectTickets').doc(createHash('sha256').update(body.ticket).digest('hex'));try{await ref.create({expiresAt:now+86400000})}catch(e){if(e.code===6||e.code==='already-exists')throw fail('This disconnect was already attempted. Refresh sessions.',409);throw e}
 try{await router(credentials,'ppp/active/remove',fetcher,{'.id':session['.id']})}catch{throw fail('Disconnect outcome could not be confirmed. Refresh sessions before trying again.',502)}
 return{status:200,data:{disconnected:true,note:'Selected session disconnected. The account remains unchanged and may reconnect.'}};
}
