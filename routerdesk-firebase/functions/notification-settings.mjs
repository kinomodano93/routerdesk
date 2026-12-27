import {saveAutomation} from './automation-settings.mjs';
export async function saveNotificationChannel({root,uid,key,ownerEmail,body}){
 if(!['telegram','email'].includes(body.channel)||typeof body.enabled!=='boolean')throw Object.assign(Error('Choose Telegram or email and an enabled state.'),{status:400});
 const channel=body.channel,notifications={[channel]:body.enabled};
 if(channel==='telegram')notifications.chatId=String(body.chatId||'').trim();else notifications.emailFrom=String(body.emailFrom||'').trim();
 if(body.notifyWarnings!==undefined)notifications.notifyWarnings=body.notifyWarnings;
 return saveAutomation({root,uid,key,ownerEmail,body:{config:{notifications},credentials:channel==='telegram'?{telegramToken:body.credential??''}:{resendKey:body.credential??''}}});
}
