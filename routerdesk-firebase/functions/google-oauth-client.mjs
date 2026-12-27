// Read the existing Firebase Google sign-in Web client only on the server.
// Neither the admin access token nor the OAuth secret is returned to the browser.
const PROJECT='swiftstream-portal';
const setupError=()=>Object.assign(Error('Google Drive authorization needs administrator setup. Enable Google sign-in in Firebase Authentication and allow the function service account to read Firebase Authentication configuration (firebaseauth.configs.get). Then retry Authorize Google Drive. No OAuth secret should be entered in the dashboard.'),{status:503});
export async function loadFirebaseGoogleClient({fetcher=fetch,accessToken}={}){
 try{
  if(!accessToken){const {applicationDefault}=await import('firebase-admin/app');accessToken=(await applicationDefault().getAccessToken()).access_token}
  const response=await fetcher('https://identitytoolkit.googleapis.com/v2/projects/'+PROJECT+'/defaultSupportedIdpConfigs/google.com',{headers:{Authorization:'Bearer '+accessToken},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw setupError();
  const client=await response.json();
  if(client.enabled!==true||!client.clientId||!client.clientSecret||!client.clientId.endsWith('.apps.googleusercontent.com'))throw setupError();
  return {clientId:client.clientId,clientSecret:client.clientSecret};
 }catch{throw setupError()}
}
