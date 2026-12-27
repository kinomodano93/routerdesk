export function notificationMessage(event){return['RouterDesk · '+(event.status==='resolved'?'RECOVERED':event.severity.toUpperCase()),event.deviceName+' · '+event.endpoint,event.title,event.message,new Date(event.time).toISOString()].join('\n').slice(0,3500)}
const failure=(code,message,retryAfter=null)=>({code,message,retryAfter});
// Provider descriptions are used only to classify errors. Never echo their raw body,
// request URLs, bot tokens, recipient IDs or API keys into status responses/logs.
export function telegramFailure(status,data={}){
 const code=Number(data?.error_code)||status,description=String(data?.description||'').toLowerCase();
 if(code===401||code===404)return failure('invalid-token','Telegram delivery failed: the bot token was rejected. Update the token in Automation.');
 if(code===403&&/blocked/.test(description))return failure('bot-blocked','Telegram delivery failed: the recipient blocked the bot. Unblock it and press Start in Telegram, then retry.');
 if(code===403&&/kicked|not a member/.test(description))return failure('bot-not-member','Telegram delivery failed: the bot is no longer in the destination group. Add it back and allow it to send messages.');
 if(code===400&&/chat not found/.test(description))return failure('chat-not-found','Telegram delivery failed: the destination chat was not found. Open the bot and press Start; save your numeric recipient chat ID, not the bot username.');
 if(data?.parameters?.migrate_to_chat_id)return failure('chat-migrated','Telegram delivery failed: the group was upgraded. Update the destination to its new supergroup chat ID in Automation.');
 if(code===403||/not enough rights|have no rights|not allowed to send/.test(description))return failure('send-forbidden','Telegram delivery failed: the bot cannot send to this chat. Check group membership and send-message permissions.');
 if(code===429){const seconds=Number(data?.parameters?.retry_after),retryAfter=Number.isInteger(seconds)&&seconds>0&&seconds<=86400?seconds:null;return failure('rate-limited','Telegram delivery failed: rate limited.'+(retryAfter?' Retry after '+retryAfter+' seconds.':' Retry later.'),retryAfter)}
 if(code>=500)return failure('provider-unavailable','Telegram delivery failed: Telegram is temporarily unavailable. Retry later.');
 return failure('rejected','Telegram delivery failed. Check bot token, chat ID and bot access.');
}
export function emailFailure(status,data={}){
 const description=String(data?.message||data?.error?.message||'').toLowerCase();
 if(status===401)return failure('invalid-key','Email delivery failed: Resend rejected the API key. Update it in Automation.');
 if(status===403&&/domain|verif/.test(description))return failure('sender-unverified','Email delivery failed: verify the sender domain in Resend and use an authorized sender address.');
 if(status===403)return failure('send-forbidden','Email delivery failed: the Resend key cannot send with these settings. Check key permissions and the verified sender.');
 if(status===429)return failure('rate-limited','Email delivery failed: Resend rate or sending quota reached. Retry later.');
 if(status>=500)return failure('provider-unavailable','Email delivery failed: Resend is temporarily unavailable. Retry later.');
 return failure('rejected','Email delivery failed. Check the Resend key and verified sender domain.');
}
function transportFailure(channel,error){const label=channel==='telegram'?'Telegram':'Email';return ['TimeoutError','AbortError'].includes(error?.name)?failure('timeout',label+' delivery timed out. Check notification health before retrying; the provider may already have accepted the message.'):failure('network-or-response',label+' delivery failed: the provider could not be reached or returned an unreadable response. Retry later.')}
export async function deliverNotifications({event,config,secrets,ownerEmail,eventId,fetcher=fetch,skip=[],onResult=async()=>{}}){
 const message=notificationMessage(event),delivered=[],failures=new Map();
 if(config.notifications.telegram&&!skip.includes('telegram')){
  if(!secrets.telegramToken||!config.notifications.chatId)failures.set('telegram',failure('configuration-missing','Telegram delivery failed: save a bot token and numeric recipient chat ID in Automation.'));
  else try{const response=await fetcher('https://api.telegram.org/bot'+secrets.telegramToken+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:config.notifications.chatId,text:message,disable_web_page_preview:true}),signal:AbortSignal.timeout(12000)}),data=await response.json();if(response.ok&&data.ok)delivered.push('telegram');else failures.set('telegram',telegramFailure(response.status,data))}catch(error){failures.set('telegram',transportFailure('telegram',error))}
 }
 if(config.notifications.email&&!skip.includes('email')){
  if(!secrets.resendKey||!config.notifications.emailFrom)failures.set('email',failure('configuration-missing','Email delivery failed: save a Resend API key and verified sender in Automation.'));
  else try{const response=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+secrets.resendKey,'Content-Type':'application/json','Idempotency-Key':'routerdesk-'+eventId},body:JSON.stringify({from:config.notifications.emailFrom,to:[ownerEmail],subject:'RouterDesk: '+event.title,text:message}),signal:AbortSignal.timeout(12000)}),data=await response.json();if(response.ok&&data.id)delivered.push('email');else failures.set('email',emailFailure(response.status,data))}catch(error){failures.set('email',transportFailure('email',error))}
 }
 for(const channel of ['telegram','email'])if(config.notifications[channel]&&!skip.includes(channel))try{const f=failures.get(channel);await onResult({channel,ok:delivered.includes(channel),error:f?.message||null,errorCode:f?.code||null,retryAfter:f?.retryAfter||null})}catch{}
 if(failures.size)throw Object.assign(Error([...failures.values()].map(f=>f.message).join(' ')),{status:502,notificationFailure:true,delivered});
 return delivered;
}
