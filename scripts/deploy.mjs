import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {projectRoot,validateProject} from './preflight.mjs';
if(process.argv.length>2){console.error('Use node scripts/deploy.mjs without flags. Targets and project are fixed for RouterDesk.');process.exit(1)}
const check=validateProject();for(const e of check.errors)console.error('FAIL: '+e);for(const w of check.warnings)console.log('NOTE: '+w);if(!check.ok)process.exit(1);
const firebase=process.platform==='win32'?'firebase.cmd':'firebase';const cli=spawnSync(firebase,['--version'],{stdio:'pipe',encoding:'utf8',shell:process.platform==='win32'});if(cli.status!==0){console.error('Firebase CLI is unavailable. Install firebase-tools and sign in first.');process.exit(1)}
const cliMajor=Number(cli.stdout.trim().match(/^(\d+)/)?.[1]);if(!Number.isInteger(cliMajor)||cliMajor<14){console.error('Update Firebase CLI (firebase-tools 14 or newer) before deployment.');process.exit(1)}
console.log('Running RouterDesk regression tests…');const files=readdirSync(resolve(projectRoot,'test')).filter(f=>f.endsWith('.test.mjs')).sort().map(f=>resolve(projectRoot,'test',f));const tests=spawnSync(process.execPath,['--test',...files],{cwd:projectRoot,stdio:'inherit'});if(tests.status!==0)process.exit(1);
console.log('Checks passed. Deploying '+check.release+' to swiftstream-portal.');const result=spawnSync(firebase,['deploy','--only','functions:routerdesk,hosting:routerdesk,firestore:routerdesk','--project','swiftstream-portal'],{cwd:projectRoot,stdio:'inherit',shell:process.platform==='win32'});process.exitCode=result.status??1;
