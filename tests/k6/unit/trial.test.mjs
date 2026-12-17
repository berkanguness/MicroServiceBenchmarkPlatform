import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,mkdirSync,writeFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { verify } from '../lib/trial.mjs';

test('resume checks evidence fingerprint, identity, time coverage and recovery',()=>{
  const dir=mkdtempSync(join(tmpdir(),'trial-'));
  try {
    const id='fixture', folder=join(dir,id+'-load-rest');
    mkdirSync(folder);
    const save=(name,value)=>writeFileSync(join(folder,name+'.json'),JSON.stringify(value));
    const a={qaSha:'a'.repeat(40),backendSha:'b'.repeat(40),dataset:'c'.repeat(64)};
    const r={protocol:'rest',workload:'S1',profile:'capacity',vus:5,seconds:120};
    const manifest={warmupSeconds:30};
    const s={runId:id,status:'completed',thresholdsPassed:true,incompleteOperations:0,evidence:'backend',
      config:{official:true,protocol:'rest',scenario:'S1',profile:r.profile,vus:5,warmup:30,seconds:120},
      gitSha:a.backendSha,datasetChecksum:a.dataset,
      environmentRecordSha256:createHash('sha256').update(JSON.stringify(a)).digest('hex')};
    const run={runId:id,exitCode:0,k6StartedAt:new Date(0).toISOString()};
    const samples=Array.from({length:12},(_,i)=>({phase:'load',timestamp:new Date(35000+10000*i).toISOString(),
      dockerStats:[{Name:'lab-result-service'}],hikariMetrics:[{}]}));
    for(let i=0;i<3;i++)samples.push({phase:'recovery',readiness:'UP'});
    save('resource-monitor',samples);
    save('run',run);
    save('summary',s);
    save('environment',a);
    save('raw',{test:true});
    const check=fingerprint=>verify({id,fingerprint},r,dir,a,manifest);
    const stamp=check().fingerprint;
    assert.equal(check(stamp).fingerprint,stamp);
    save('raw',{test:false});
    assert.throws(()=>check(stamp));
    save('run',{...run,recoveryAlert:{code:'unstable'}});
    assert.throws(()=>check());
    save('run',run);
    save('resource-monitor',samples.slice(3));
    assert.throws(()=>check());
    save('resource-monitor',samples);
    save('summary',{...s,datasetChecksum:'d'.repeat(64)});
    assert.throws(()=>check());
  } finally {rmSync(dir,{recursive:true,force:true});}
});
