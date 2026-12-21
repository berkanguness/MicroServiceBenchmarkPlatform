import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
test('exporter reads the existing k6 JSON stream, exposes real quantiles and hides invalidated runs',async()=>{
 const root=mkdtempSync(join(tmpdir(),'qa-live-')),id='a'.repeat(32),folder=join(root,id+'-load-rest');mkdirSync(folder);
 const time=new Date().toISOString(),tags={run_id:id,protocol:'rest',workload:'S1',profile:'shakedown'};
 const rows=Array.from({length:100},(_,i)=>({type:'Point',metric:'qa_operation_ms',data:{value:i+1,time,tags}}));
 writeFileSync(join(folder,'raw.json'),rows.map(JSON.stringify).join('\n')+'\n');
 const exe=fileURLToPath(new URL('../../../monitoring/qa-live/exporter.mjs',import.meta.url));
 const child=spawn(process.execPath,[exe],{env:{...process.env,RESULTS_DIR:root,EXPORTER_HOST:'127.0.0.1',EXPORTER_PORT:'0'},stdio:'pipe'});
 let errors='',ready='';child.stderr.on('data',c=>errors+=c);child.stdout.on('data',c=>ready+=c);
 try{
  for(let i=0;i<40&&!/QA_EXPORTER_READY (\d+)/.test(ready);i++)await new Promise(r=>setTimeout(r,50));
  const port=/QA_EXPORTER_READY (\d+)/.exec(ready)?.[1];assert(port,errors);
  let body='';for(let i=0;i<40;i++){try{const r=await fetch('http://127.0.0.1:'+port+'/metrics');body=await r.text();if(body.includes('quantile="0.95"'))break;}catch{}await new Promise(r=>setTimeout(r,100));}
  assert(body.includes('quantile="0.95"} 95.05'),errors);
  writeFileSync(join(folder,'run.json'),JSON.stringify({runId:id,exitCode:1,safetyStop:{reason:'test'}}));
  for(let i=0;i<40;i++){const r=await fetch('http://127.0.0.1:'+port+'/metrics');body=await r.text();if(!body.includes('quantile="0.95"'))break;await new Promise(r=>setTimeout(r,100));}
  assert(!body.includes('quantile="0.95"'));
 }finally{child.kill();await new Promise(r=>child.once('exit',r));rmSync(root,{recursive:true,force:true});}
});
