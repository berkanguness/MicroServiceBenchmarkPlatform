import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, variants } from '../lib/evidence.mjs';
import { config,k6Scenario } from '../lib/config.mjs';
const sha='a'.repeat(40), dataset='b'.repeat(64);
for(const [scenario,modes] of Object.entries(variants)){
  test(scenario+' mock contract rejects missing, inconsistent and duplicate evidence',()=>{
    const rows=[];
    for(const protocol of ['rest','graphql','grpc']){
      for(let repeat=1;repeat<=(scenario==='monitoring'?5:3);repeat++){
        for(const [i,variant] of modes.entries()) rows.push({
          scenario,protocol,repeat,variant,runId:'fixture-'+rows.length,approved:true,official:true,
          approvalRef:'fixture',evidence:'backend',qaSha:sha,backendSha:sha,dataset,controls:dataset,
          stable:true,integrity:true,equivalent:true,cacheHits:1,cacheMisses:1,stateVerified:true,
          rows:i+1,limit:i+1,networkBytes:20,httpBytes:5,protobufBytes:3,hops:2,traceId:'fixture-'+rows.length,errorRate:0,
          samples:10,serializationMs:1,isolated:true,disposable:true,restored:true,injectedMs:i,
          observedMs:i,toleranceMs:1,sqlQueries:1,roundTrips:2,outageSeconds:10,reconnectSeconds:5,
          recoverySeconds:10,errors:scenario==='monitoring'?0:1,cancelled:1,releasedSeconds:1,
          leakedConnections:0,ready:true,before:dataset,after:dataset,resultVerified:true,serverCancelled:true,
          modeVerified:true,firstMode:'ON',start:new Date(rows.length*1000).toISOString(),end:new Date(rows.length*1000+500).toISOString(),
          p95Ms:i?100:103,successfulRps:10,cpuSeconds:2,peakMiB:100,resultHash:dataset,inputHash:dataset
        });
      }
    }
    const out=evaluate(rows);
    if(scenario==='monitoring'){
      assert.equal(out.at(-1).p95MsPct,3);
      assert.throws(()=>evaluate([{...rows[0],start:rows[2].start,end:rows[2].end},...rows.slice(1)]));
    }
    assert.throws(()=>evaluate(rows.slice(1)));
    assert.throws(()=>evaluate([...rows,rows[0]]));
    const bad={S6:{stateVerified:false},S7:{limit:0},S11:{traceId:null},S13:{samples:0},S14:{restored:false},
      S15:{observedMs:100},S16:{roundTrips:0},S8b:{after:sha},S8c:{leakedConnections:1},monitoring:{modeVerified:false}};
    assert.throws(()=>evaluate([{...rows[0],...bad[scenario]},...rows.slice(1)]));
    assert.throws(()=>evaluate([{...rows[0],controls:'c'.repeat(64)},...rows.slice(1)]));
  });
}
test('bounded pilot preserves executor and cannot become official',()=>{
  const base={QA_PILOT:'yes',WARMUP_SECONDS:'2',DURATION_SECONDS:'10',VUS:'1'};
  const arrival={...base,PROFILE:'arrival-rate',WORKLOAD:'S9',S9_OPERATION:'S1',ARRIVAL_RATE:'3',PREALLOCATED_VUS:'1',MAX_VUS:'2'};
  assert.equal(k6Scenario(config(arrival)).executor,'constant-arrival-rate');
  assert.equal(config(arrival).official,false);
  assert.throws(()=>config({...arrival,ARRIVAL_RATE:'6'}));
  for(const mode of ['fresh','reuse']){
    const c={...base,PROFILE:'connection',WORKLOAD:'S10',CONNECTION_MODE:mode};
    assert.equal(config(c).official,false);
    assert.throws(()=>config({...c,VUS:'2'}));
    assert.throws(()=>config({...c,READY_FOR_MEASUREMENT:'yes'}));
  }
});

import { operationScenario,parseMix } from '../lib/workload.mjs';
test('S5 distributes both operations across short windows',()=>{
  const mix=parseMix();
  for(let start=0;start<100;start++){
    const window=Array.from({length:20},(_,i)=>operationScenario('S5',i+start,mix));
    assert(window.includes('S1') && window.includes('S2'));
  }
});
