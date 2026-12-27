import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const target = resolve(process.argv[2] ?? 'public/index.html');
const original = "catch{throw Error('Server response unavailable. Reload the page or sign in again.'+dashboardReferenceText(dashboardReference(null,response)))}";
const marker = 'RouterDesk backend unavailable (HTTP ';
const replacement = `catch{
    const status = response.status;
    const referenceId = dashboardReference(null, response);
    let message = 'RouterDesk received an unexpected server response. Try again.';
    if (status === 401) {
      message = 'Your RouterDesk session could not be verified. Sign in again.';
    } else if (status >= 500 && status <= 599) {
      message = 'RouterDesk backend unavailable (HTTP ' + status + '). Try again shortly.';
    }
    throw Object.assign(Error(message + dashboardReferenceText(referenceId)), {
      httpStatus: status,
      referenceId
    });
  }`;

const html = await readFile(target, 'utf8');
const apiStart = html.indexOf('async function api(path,body,signal)');
if (apiStart === -1) {
  throw new Error('Unsupported RouterDesk frontend. No files changed.');
}
const responseHandler = html.indexOf('if(!response.ok)', apiStart);
if (responseHandler === -1) {
  throw new Error('RouterDesk response handler could not be located. No files changed.');
}
const apiPrefix = html.slice(apiStart, responseHandler);
if (apiPrefix.includes(marker)) {
  console.log('RouterDesk workspace error patch is already applied.');
} else {
  if (!apiPrefix.includes(original) || html.split(original).length !== 2) {
    throw new Error('The workspace error handler differs from the supported release. No files changed.');
  }
  await writeFile(target, html.replace(original, replacement), 'utf8');
  console.log('Updated ' + target);
}
