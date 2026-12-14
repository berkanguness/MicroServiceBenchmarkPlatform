import { readFileSync, writeFileSync,existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const [output,...dirs]=process.argv.slice(2);
assert(output && dirs.length);
const ids=new Set();
const records=dirs.map(dir=>{
  const read=key=>JSON.parse(readFileSync(join(dir,key+'.json'),'utf8'));
  const run=read('run');
  assert(!ids.has(run.runId));
  ids.add(run.runId);
  const res=[read('resource-monitor')].flat();
  const load=res.filter(x=>x.phase==='load');
  const recovery=res.filter(x=>x.phase==='recovery');
  const minmax=(key,values,fn=Math.max)=>{
    const numbers=values.map(x=>x[key]).filter(Number.isFinite);
    return numbers.length?fn(...numbers):null;
  };
  const row={id:run.runId,protocol:run.protocol,stop:run.safetyStop?.code??run.recoveryAlert?.code??null,
    cpuPct:minmax('hostCpuPercent',load),freeMiB:minmax('availableMiB',load,Math.min),
    paging:minmax('pagesPerSec',load),k6CpuPct:minmax('k6CpuPercentHost',load),
    recoveryPaging:minmax('pagesPerSec',recovery),recoveryUP:recovery.length>0 && recovery.every(x=>x.readiness==='UP')};
  if(!existsSync(join(dir,'summary.json'))) return {...row,accepted:false};
  const s=read('summary'), c=s.config,m=s.data.metrics;
  assert(c.official===false && s.evidence==='backend' && s.runId===run.runId && c.protocol===run.protocol);
  const mix={};
  for(const line of readFileSync(join(dir,'raw.json'),'utf8').split('\n')){
    if(!line.includes('qa_operations'))continue;
    const x=JSON.parse(line);
    if(x.type==='Point' && x.metric==='qa_operations' && x.data.tags.query_type){
      const key=x.data.tags.query_type;
      mix[key]=(mix[key]||0)+x.data.value;
    }
  }
  const valid=run.exitCode===0 && s.thresholdsPassed && s.incompleteOperations===0 && s.successfulOperations===s.totalOperations && s.totalOperations>0
    && !row.stop && row.recoveryUP && load.length>0 && !res.some(x=>x.containerFailure||x.monitorError||x.readinessFailure)
    && (c.scenario!=='S9' || (s.scheduledMeasurementIterations===s.totalOperations && !s.droppedIterations))
    && (c.scenario!=='S5'||(mix.S1>0 && mix.S2>0));
  return {...row,sha:s.gitSha,dataset:s.datasetChecksum,case:c.connectionMode??c.scenario,
    total:s.totalOperations,ok:s.successfulOperations,error:m.qa_failure_rate?.values.rate,
    p95:m.qa_operation_ms?.values['p(95)'],rps:s.successfulRps,mix,accepted:valid};
});
assert(new Set(records.filter(r=>r.sha).map(r=>r.sha+r.dataset)).size<=1);
writeFileSync(output,JSON.stringify({official:false,records},null,2));
console.table(records.map(({sha,dataset,...r})=>r));
