import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { resolveExecutionTopology } from './execution-topology.mjs';

export function checkPreparation(results, ids, approval, executionTopology) {
  const hash=createHash('sha256');
  assert(Array.isArray(ids) && ids.length===4 && new Set(ids).size===4);
  for (const [index,protocol] of ['all','rest','graphql','grpc'].entries()) {
    const id=ids[index], mode=index?'load':'smoke';
    assert(/^[a-f0-9]{32}$/.test(id));
    const folder=join(results,id+'-'+mode+'-'+protocol);
    const read=name=>{
      const bytes=readFileSync(join(folder,name+'.json'));
      hash.update(bytes);
      return JSON.parse(bytes.toString('utf8'));
    };
    const run=read('run'), summary=read('summary'), info=read('actuator-info');
    assert(run.runId===id && run.mode===mode && run.protocol===protocol && run.exitCode===0 &&
      !run.safetyStop && !run.recoveryAlert && summary.evidence==='backend');
    if (executionTopology?.mode==='two-machine') {
      assert.deepEqual(run.executionTopology,executionTopology);
      const generator=read('generator-run');
      const generatorSamples=read('generator-resource-monitor');
      assert.deepEqual(read('generator-summary'),summary);
      const sha256=file=>createHash('sha256').update(readFileSync(join(folder,file))).digest('hex');
      assert.equal(run.generatorRunSha256,sha256('generator-run.json'));
      assert(generator.runId===id && generator.exitCode===0 && generator.k6ExitCode===0);
      assert(generator.rawSha256===sha256('raw.json') && generator.summarySha256===sha256('generator-summary.json'));
      assert(generator.generatorTelemetrySha256===sha256('generator-resource-monitor.json'));
      assert(generatorSamples.length>=3 && generatorSamples.every(sample=>
        Number.isFinite(sample.availableMiB) && Number.isFinite(sample.hostCpuPercent) &&
        Number.isFinite(sample.pagesPerSec) &&
        (sample.phase==='preflight' || sample.phase==='recovery' || Number.isFinite(sample.k6CpuPercentHost))));
    }
    assert(info.build.git.sha===approval.backendSha && info.lab.dataset.checksumSha256===approval.dataset);
    if (!index) {
      const checks=summary.data.metrics.checks.values;
      assert(summary.kind==='protocol-smoke' && summary.protocol==='all' && checks.passes>=44 &&
        checks.fails===0 && checks.rate===1,'Incomplete three-protocol smoke');
    } else {
      const c=summary.config, samples=read('resource-monitor');
      assert(summary.runId===id && c.protocol===protocol && c.profile==='shakedown' &&
        c.scenario==='S1' && c.vus===1 && c.official===false && summary.status==='completed' &&
        summary.thresholdsPassed===true && summary.incompleteOperations===0 && summary.totalOperations>0 &&
        summary.totalOperations===summary.successfulOperations && summary.gitSha===approval.backendSha &&
        summary.datasetChecksum===approval.dataset && samples.some(x=>x.phase==='load') &&
        samples.slice(-3).every(x=>x.phase==='recovery' && x.readiness==='UP'));
    }
  }
  return hash.digest('hex');
}

export function checkApproval(a,sha) {
  resolveExecutionTopology(a);
  assert(a.qaSha===sha && a.approved===true && a.approvedBy?.trim() && a.approvalRef?.trim() &&
    Date.parse(a.approvedAt)<=Date.now(),'Approval or QA SHA missing');
  assert(/^[a-f0-9]{40}$/.test(a.backendSha) && /^[a-f0-9]{64}$/.test(a.dataset));
  assert(Array.isArray(a.allowed) && a.equivalenceEvidence && a.fullVerificationEvidence);
  assert(a.repetition===3 && a.protocolOrder && a.cachePolicy && a.monitoringMode,'Missing experiment controls');
  const denySecrets=value=>{
    for(const [key,v] of Object.entries(value)){
      assert(!/password|secret|token|credential|api[_-]?key|authorization/i.test(key),'Remove credentials from the environment record');
      if(v && typeof v==='object') denySecrets(v);
    }
  };
  denySecrets(a);
}
