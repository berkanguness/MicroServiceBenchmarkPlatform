import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyDeployment } from '../verify-deployment.mjs';

test('deployment requires matching SHA, complete seed, health and targets',()=>{
  const sha='a'.repeat(40), health={status:'UP'};
  const targets={status:'success',data:{activeTargets:['lab-result-service','cadvisor','prometheus'].map(job=>({labels:{job},health:'up'}))}};
  const dataset={present:true,verifyMode:'full',verifiedAt:'2026-12-14T12:00:00Z',seed:4912026,
    patientCount:1000,reportCount:10080,itemCount:100800,
    checksumSha256:'a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d'};
  const check=(actual=sha,data=dataset,patient=health)=>verifyDeployment(sha,{build:{git:{sha:actual}},lab:{dataset:data}},health,targets,patient);
  assert.equal(check().readyForSmoke,true);
  assert.equal(check().official,false);
  assert.deepEqual(check('unknown').issues,['backend-sha']);
  assert.deepEqual(check('b'.repeat(40),{...dataset,itemCount:0},null).issues,['backend-sha','patient-health','dataset']);
  targets.data.activeTargets[1].health='down';
  assert.deepEqual(check().issues,['cadvisor']);
});

import { fixture } from './fixture.mjs';
import { equivalentBff } from '../verify-deployment.mjs';
for (const scenario of ['S1','S2']) test('BFF field equality '+scenario,()=>{
  const raw=fixture(scenario);
  const reports=(raw.reports??[raw.latestReport]).map(r=>({...r,items:r.items.map(({isCritical,...i})=>({...i,critical:isCritical}))}));
  for(const protocol of ['rest','graphql','grpc']){
    const bff={protocol,scenario,patient:raw.patient,reports,payloadBytes:123,hopLatencyMs:1,
      payloadMeasure:protocol==='grpc'?'protobuf-serialized-size':'utf8-http-body'};
    assert(equivalentBff(raw,bff,scenario,protocol));
    assert(!equivalentBff(raw,{...bff,payloadMeasure:'network'},scenario,protocol));
    reports.at(-1).items[0].critical=true;
    assert(!equivalentBff(raw,bff,scenario,protocol));
    reports.at(-1).items[0].critical=false;
  }
});
