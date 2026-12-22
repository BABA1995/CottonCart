// Local-only integration runner. Uses a disposable Firestore JVM on a separate port.
// Reuses the local auth emulator for throwaway phone and legacy accounts.
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync,writeFileSync,unlinkSync,existsSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
const port=8193;
const root='http://127.0.0.1:'+port;
const jar=join(process.env.FIREBASE_EMULATORS_PATH??'../work/emulators','cloud-firestore-emulator-v1.19.8.jar');
const files=[];
let server;
const list=['admin','notifications','reviews','marketing','security'];
async function online(){try{return (await fetch(root,{redirect:'error'})).status>0;}catch{return false;}}
try {
  if(!process.argv.includes('--attached')){
    if(await online())throw Error('Port 8193 is already in use.');
    if(!existsSync(jar))throw Error('Local Firestore jar missing.');
    server=spawn('java',['-jar',jar,'--host','127.0.0.1','--port',String(port),'--project_id','demo-cottoncart','--rules','firestore.rules'],{stdio:'ignore',windowsHide:true});
    for(let n=0;n<80 && !(await online());n++)await delay(250);
  }
  const prefix='.qa-'+randomUUID()+'-';
  for(const project of ['demo-admin','demo-alerts','demo-reviews','demo-referrals','demo-cottoncart']){
    const r=await fetch(root+'/emulator/v1/projects/'+project+':securityRules',{method:'PUT',redirect:'error',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({rules:{files:[{name:'firestore.rules',content:readFileSync('firestore.rules','utf8')}]}})});
    if(!r.ok)throw Error(await r.text());
  }
  for(const name of [...list.map(n=>n+'.test.mjs'),'quote.test.mjs','review-shop.mjs']){
    const code=readFileSync(name,'utf8').replace(/\b(8080|8187|8188|8189|8191)\b/g,String(port))
      .replace("'./quote.test.mjs'","'./"+prefix+"quote.test.mjs'").replace("'./review-shop.mjs'","'./"+prefix+"review-shop.mjs'");
    writeFileSync(prefix+name,code,{flag:'wx'});
    files.push(prefix+name);
  }
  const result=spawnSync(process.execPath,['--test','--test-concurrency=1',...files.slice(0,list.length),'appearance.test.mjs','performance.test.mjs'],{stdio:'inherit',windowsHide:true});
  process.exitCode=result.status??1;
}finally{
  for(const f of files)unlinkSync(f);
  server?.kill();
}
