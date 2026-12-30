import {createHash} from 'node:crypto';
import {recordActivity} from './activity.mjs';
const fail=(message,status=403)=>Object.assign(Error(message),{status});
export const memberId=email=>createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
export async function resolveAccess({db,identity,ownerEmail}){
 const email=String(identity.email||'').toLowerCase();if(!identity.email_verified||!identity.uid)throw fail('A verified Google account is required.');
 if(email===ownerEmail.toLowerCase())return{uid:identity.uid,actorUid:identity.uid,role:'owner',email,ownerEmail};
 const doc=await db.collection('routerdeskMembers').doc(memberId(email)).get(),m=doc.data();
 if(!doc.exists||m.email!==email||!['operator','viewer'].includes(m.role)||!m.ownerUid)throw fail('This account is not authorized for RouterDesk.');
 const workspace=await db.collection('routerdeskUsers').doc(m.ownerUid).get();if(workspace.data()?.ownerEmail?.toLowerCase()!==ownerEmail.toLowerCase())throw fail('Workspace access is unavailable.');
 return{uid:m.ownerUid,actorUid:identity.uid,role:m.role,email,ownerEmail};
}
export function assertRole(role,path,body={}){
 if(role==='owner')return;
 const reads={'device-operations':['get'],'noc-tools':['snapshot','drills'],'operations-readiness':['coverage','backup','backup-fleet','failover'],'subscriber-watch':['get'],'network-operations':['get','replay'],'network-map':['get'],'optical-history':['get'],sfp:['get'],'pppoe-accounts':['list'],'device-health':['get'],'notification-center':['get','mark-read'],preferences:['get','save','reset'],system:[undefined,'get','status'],devices:['list','maintenance-list'],settings:['get'],alerts:['list'],usage:['summary'],activity:['list'],poll:[undefined],traffic:[undefined],sessions:[undefined],resources:[undefined],logs:[undefined],latency:[undefined],automation:['get','history','traffic-history','ppp-users','ppp-history','availability','monitoring-status'],backups:['list','status','device-files'],'router-updates':['list','check'],'ppp-trends':['summary'],reports:['daily'],subscribers:['search','details'],storage:['get'],access:['self'], 'incident-timeline':['list','handoff-get'],'alert-policies':['list'],'disk-alerts':['get'],reboots:['get'],'critical-interface-settings':['get'],'session-drop-settings':['get'],'metric-alerts':['get','preview'],'temperature-settings':['get'],'interface-health':['get']};
 const operator={'device-operations':['bundle'],'noc-tools':['record-drill'],'subscriber-watch':['pin','unpin','failures'],'network-operations':['pools'],'network-diagnostics':['neighbors','reachability','pppoe-latency','internet-latency','pppoe-compare'],'incident-timeline':['investigate','handoff-note','assign','save-checklist'],devices:['start-maintenance','end-maintenance'],alerts:['acknowledge','sync'],backups:['create','verify','save-drive','copy-device-file-drive'], 'config-changes':['compare','list','check-status','check-now']};
 if(reads[path]?.includes(body.action)||role==='operator'&&operator[path]?.includes(body.action))return;
 throw fail('Your '+role+' role does not permit this action.');
}
export async function accessService({db,root,uid,role='owner',actorEmail,ownerEmail,body}){
 if(body.action==='self')return{status:200,data:{role,workspaceId:uid,email:actorEmail||ownerEmail}};
 if(role!=='owner')throw fail('Only the owner can manage team access.');
 const members=db.collection('routerdeskMembers');
 if(body.action==='list'){const docs=await members.where('ownerUid','==',uid).limit(100).get();return{status:200,data:{members:docs.docs.map(d=>({email:d.data().email,role:d.data().role,updatedAt:d.data().updatedAt})),ownerEmail}}}
 if(!['grant','revoke'].includes(body.action))throw fail('Unsupported access action.',400);
 const email=String(body.email||'').trim().toLowerCase();if(email.length>254||!/^\S+@\S+\.\S+$/.test(email)||email===ownerEmail.toLowerCase())throw fail('Enter a valid team email other than the owner account.',400);
 if(body.action==='grant'){const count=await members.where('ownerUid','==',uid).limit(100).get();if(count.size>=100&&!(await members.doc(memberId(email)).get()).exists)throw fail('The workspace supports up to 100 team accounts.',400)}
 if(body.action==='grant'&&!['operator','viewer'].includes(body.role))throw fail('Choose operator or viewer.',400);
 await db.runTransaction(async tx=>{const ref=members.doc(memberId(email)),old=await tx.get(ref);if(old.exists&&old.data().ownerUid!==uid)throw fail('This account already belongs to another workspace.',409);if(body.action==='revoke')tx.delete(ref);else tx.set(ref,{email,ownerUid:uid,role:body.role,updatedAt:Date.now()})});
 await root.set({ownerEmail},{merge:true});await recordActivity(root,{action:body.action==='grant'?'team_access_granted':'team_access_revoked',deviceName:email,actorEmail:actorEmail||ownerEmail,actorRole:'owner'});
 return{status:200,data:{saved:true}};
}
