import { readFileSync,existsSync,readSync,openSync,closeSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const json=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const digest=data=>createHash('sha256').update(data).digest('hex');

function hashFile(file){
  const fd=openSync(file,'r'), buffer=Buffer.alloc(1024*1024), hash=createHash('sha256');
  try{
    let n, bytes=0;
    while((n=readSync(fd,buffer,0,buffer.length,null))>0) {bytes+=n; hash.update(buffer.subarray(0,n));}
    assert(bytes>0);
    return hash.digest('hex');
  } finally {closeSync(fd);}
}
const artifact=(folder,name)=>json(join(folder,name+'.json'));
export function verify(e,r,results,a,manifest){
  assert(/^[a-zA-Z0-9_-]+$/.test(e.id) && ['grpc','graphql','rest'].includes(r.protocol));
  const folder=join(results,e.id+'-load-'+r.protocol);
  const run=artifact(folder,'run'), s=artifact(folder,'summary'), samples=artifact(folder,'resource-monitor');
  assert(run.runId===e.id && s.runId===e.id && run.exitCode===0 && !run.safetyStop && !run.recoveryAlert);
  assert(s.status==='completed' && s.thresholdsPassed===true && s.incompleteOperations===0 && s.evidence==='backend' && s.config.official===true && !s.config.pilot);
  assert(s.gitSha===a.backendSha && s.datasetChecksum===a.dataset && s.config.protocol===r.protocol && s.config.scenario===r.workload && s.config.profile===r.profile);
  assert(s.environmentRecordSha256===digest(readFileSync(join(folder,'environment.json'))));
  assert.deepEqual(artifact(folder,'environment'),a);
  assert(s.config.vus===(r.workload==='S9'?a.s9.pre:r.vus) && s.config.warmup===manifest.warmupSeconds && s.config.seconds===(r.workload==='S8'?300:r.seconds));
  let phases=null;
  if(r.workload==='S8'){
    phases=artifact(folder,'s8-evaluation');
    assert(run.s8EvaluationStatus==='passed' && phases.evaluation?.status==='passed');
    assert.deepEqual(phases,s.s8Evaluation);
    const windows=phases.evaluation.windowResults;
    assert(windows?.length===6 && windows.every((w,i)=>w.id==='w'+(i+1) && w.verified===true) && windows.at(-1).passed===true, 'Incomplete recovery coverage or relapse');
    assert([s.phaseMetrics.baseline,s.phaseMetrics.saturation,...s.phaseMetrics.recoveryWindows].every(x=>x.dataIntegrityErrors===0),'Integrity failure');
  }
  if(r.workload==='S10') assert(s.config.connectionMode===r.connectionMode);
  if(r.workload==='S9') assert(s.config.arrivalRate===a.s9.rate && s.config.maxVUs===a.s9.max && s.config.operation===r.operation && s.startedOperations===a.s9.rate*r.seconds && !s.droppedIterations);
  const start=Date.parse(run.k6StartedAt)+1000*s.config.warmup, end=start+r.seconds*1000;
  assert(samples.every(x=>!x.monitorError && !x.readinessFailure && !x.containerFailure));
  assert(samples.filter(x=>x.phase==='load'||x.phase.startsWith('s8_')).every(x=>x.dockerStats?.some(d=>d.Name==='lab-result-service') && !x.prometheusError && x.hikariMetrics?.length));
  const times=samples.filter(x=>x.phase==='load'||x.phase.startsWith('s8_')).map(x=>Date.parse(x.timestamp)).filter(t=>t>=start && t<=end);
  assert(times.length>=3 && samples.slice(-3).every(x=>x.phase==='recovery' && x.readiness==='UP'));
  const borders=[start,...times.filter(t=>t>start && t<end),end];
  assert(borders.slice(1).every((t,i)=>t>borders[i] && t-borders[i]<=20000),'Telemetry gap');
  const raw=join(folder,'raw.json');
  assert(existsSync(raw));
  const rawHash=hashFile(raw);
  assert(!e.fingerprint || e.fingerprint.length===64);
  const fingerprint=digest(JSON.stringify([run,s,samples,rawHash,phases]));
  if(e.fingerprint) assert.equal(fingerprint,e.fingerprint);
  return {folder,fingerprint};
}
