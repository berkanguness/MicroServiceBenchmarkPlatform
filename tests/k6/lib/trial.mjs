import { validateTelemetry } from './telemetry.mjs';
import { readFileSync,existsSync,readSync,openSync,closeSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { singleMachineTopology } from './execution-topology.mjs';
const json=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const digest=data=>createHash('sha256').update(data).digest('hex');

function hashFile(file, requireBytes=true){
  const fd=openSync(file,'r'), buffer=Buffer.alloc(1024*1024), hash=createHash('sha256');
  try{
    let n, bytes=0;
    while((n=readSync(fd,buffer,0,buffer.length,null))>0) {bytes+=n; hash.update(buffer.subarray(0,n));}
    if(requireBytes) assert(bytes>0);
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
  const topology=e.executionTopology ?? singleMachineTopology;
  if(e.executionTopology) {
    assert.deepEqual(run.executionTopology,topology,'Execution topology missing from run evidence');
    if(a.executionTopology) assert.deepEqual(a.executionTopology,topology,'Approval topology mismatch');
  }
  assert(s.config.vus===(r.workload==='S9'?a.s9.pre:r.vus) && s.config.warmup===manifest.warmupSeconds && s.config.seconds===(r.workload==='S8'?300:r.seconds));
  // The measured run must use the think time the plan row prescribes (0.5 s for S1/S4, 0 elsewhere).
  assert.equal(s.config.pause ?? 0,r.thinkTimeSeconds ?? manifest.thinkTimeSeconds ?? 0,'Think time differs from the plan');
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
  validateTelemetry(run,s.config,samples);
  const raw=join(folder,'raw.json');
  assert(existsSync(raw));
  const rawHash=hashFile(raw);
  assert(!e.fingerprint || e.fingerprint.length===64);
  let fingerprintParts=[run,s,samples,rawHash,phases];
  if(topology.mode==='two-machine') {
    const generator=artifact(folder,'generator-run');
    const generatorSummary=artifact(folder,'generator-summary');
    const generatorSamples=JSON.parse(readFileSync(join(folder,'generator-resource-monitor.json'),'utf8').replace(/^\uFEFF/,''));
    const controllerStart=Date.parse(run.controllerStartedAt), controllerEnd=Date.parse(run.controllerCompletedAt);
    const generatorStart=Date.parse(generator.k6StartedAt), generatorEnd=Date.parse(generator.k6EndedAt);
    const generatorComplete=Date.parse(generator.completedAt);
    assert.deepEqual(generator.executionTopology,topology,'Generator topology mismatch');
    assert(generator.runId===e.id && generator.exitCode===0 && generator.k6ExitCode===0);
    const generatorCreated=Date.parse(generator.startedAt);
    const controllerK6Start=Date.parse(generator.controllerK6StartedAt);
    assert(Number.isFinite(controllerStart) && Number.isFinite(controllerEnd) && controllerEnd>controllerStart &&
      Number.isFinite(controllerK6Start) && controllerK6Start>=controllerStart && controllerK6Start<=controllerEnd);
    assert.equal(run.controllerK6StartedAt,generator.controllerK6StartedAt,'Controller/generator start timestamp mismatch');
    assert(Number.isFinite(generatorCreated) && generatorCreated<=generatorStart && Number.isFinite(generatorStart) &&
      Number.isFinite(generatorEnd) && generatorEnd>=generatorStart && Number.isFinite(generatorComplete) &&
      generatorComplete>=generatorEnd,'Generator timestamps are invalid');
    assert(generator.k6ProcessTerminated===true && generator.hostName,'Remote k6 process termination is unverified');
    assert(Array.isArray(generatorSamples) && generatorSamples.length>=3 &&
      generator.resourceMonitorSamples===generatorSamples.length,'Generator telemetry is incomplete');
    assert(generatorSamples.every(sample=>
      Number.isFinite(Date.parse(sample.timestamp)) && Number.isFinite(sample.availableMiB) &&
      Number.isFinite(sample.pagesPerSec) && Number.isFinite(sample.hostCpuPercent) &&
      (sample.phase==='preflight' || sample.phase==='recovery' || Number.isFinite(sample.k6CpuPercentHost)) &&
      !sample.monitorError),'Invalid generator telemetry sample');
    for(let index=1;index<generatorSamples.length;index++) {
      assert(Date.parse(generatorSamples[index-1].timestamp)<=Date.parse(generatorSamples[index].timestamp),
        'Generator telemetry timestamps are out of order');
    }
    assert.equal(generator.rawSha256,rawHash,'Transferred raw output hash mismatch');
    assert.equal(generator.summarySha256,hashFile(join(folder,'generator-summary.json')),'Transferred summary hash mismatch');
    if(r.workload==='S8') {
      const { s8Evaluation: _s8Evaluation, ...withoutLocalEvaluation }=s;
      assert.deepEqual(withoutLocalEvaluation,generatorSummary);
    } else {
      assert.deepEqual(s,generatorSummary,'Transferred summary differs from validated summary');
    }
    assert.equal(generator.generatorTelemetrySha256,hashFile(join(folder,'generator-resource-monitor.json')),
      'Transferred generator telemetry hash mismatch');
    assert.equal(generator.stdoutSha256,hashFile(join(folder,'generator-console.stdout.log'),false));
    assert.equal(generator.stderrSha256,hashFile(join(folder,'generator-console.stderr.log'),false));
    assert.equal(run.generatorRunSha256,hashFile(join(folder,'generator-run.json')),
      'Controller and generator run-record hashes differ');
    fingerprintParts=[...fingerprintParts,generator,generatorSamples];
  }
  const fingerprint=digest(JSON.stringify(fingerprintParts));
  if(e.fingerprint) assert.equal(fingerprint,e.fingerprint);
  return {folder,fingerprint};
}
