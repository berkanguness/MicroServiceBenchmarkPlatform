import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { services, inventoryIssues, telemetryIssues } from '../lib/deployment.mjs';
import { checkPreparation, checkApproval } from '../lib/readiness.mjs';
import { twoMachineTopology } from '../lib/execution-topology.mjs';

const approval={qaSha:'a'.repeat(40),backendSha:'b'.repeat(40),dataset:'c'.repeat(64),
  approved:true,approvedBy:'fixture',approvedAt:'2020-01-01',approvalRef:'fixture',allowed:['S1'],
  repetition:3,protocolOrder:'fixture',cachePolicy:'fixture',monitoringMode:'fixture',equivalenceEvidence:'fixture',fullVerificationEvidence:'fixture'};

test('approval and deployment checks reject wrong limits, stale measurements and credentials',()=>{
  checkApproval(approval,approval.qaSha);
  assert.throws(()=>checkApproval({...approval,executionTopology:{...twoMachineTopology,generator:{...twoMachineTopology.generator,address:'192.168.1.99'}}},approval.qaSha));
  assert.throws(()=>checkApproval({...approval,allowed:'S10'},approval.qaSha));
  assert.throws(()=>checkApproval({...approval,nested:{token:'fixture'}},approval.qaSha));
  const inventory={}, a={resourceLimits:{},imageDigests:{}};
  for(const name of services){
    const image='sha256:'+'a'.repeat(64);
    inventory[name]={image,health:'healthy',status:'running',oom:false,restarts:0,memory:32,nanoCpus:50};
    a.imageDigests[name]=image;
    a.resourceLimits[name]={memory:32,nanoCpus:50};
  }
  assert.deepEqual(inventoryIssues(inventory,a),[]);
  inventory['patient-service'].nanoCpus=100;
  inventory['lab-result-service'].image='sha256:'+'b'.repeat(64);
  inventory['lab-postgres'].oom=true;
  assert.equal(inventoryIssues(inventory,a).length,3);
  const now=Date.now(), names=telemetryIssues(null,now);
  const metrics={data:{result:names.map(name=>({metric:{__name__:name,job:'lab-result-service',name:'lab-result-service'},value:[now/1000,'0']}))}};
  assert.deepEqual(telemetryIssues(metrics,now),[]);
  assert.deepEqual(telemetryIssues(metrics,now+61000),names);
});

test('preparation binds complete three-protocol smoke and three guarded shakedowns',()=>{
  const root=mkdtempSync(join(tmpdir(),'qa-ş-'));
  try {
    const ids=[];
    let path;
    for(const [i,protocol] of ['all','rest','graphql','grpc'].entries()){
      const mode=i?'load':'smoke',runId=String(i).repeat(32);
      ids.push(runId);
      path=join(root,runId+'-'+mode+'-'+protocol);
      mkdirSync(path);
      const save=(key,obj)=>writeFileSync(join(path,key+'.json'),JSON.stringify(obj));
      save('run',{runId,mode,protocol,exitCode:0});
      save('actuator-info',{build:{git:{sha:approval.backendSha}},lab:{dataset:{checksumSha256:approval.dataset}}});
      save('summary',i?{evidence:'backend',runId,config:{protocol,profile:'shakedown',scenario:'S1',vus:1,official:false},
        status:'completed',thresholdsPassed:true,incompleteOperations:0,totalOperations:2,successfulOperations:2,
        gitSha:approval.backendSha,datasetChecksum:approval.dataset}:
        {kind:'protocol-smoke',protocol,evidence:'backend',data:{metrics:{checks:{values:{passes:44,fails:0,rate:1}}}}});
      if(i) save('resource-monitor',[{phase:'load'},...Array(3).fill({phase:'recovery',readiness:'UP'})]);
    }
    assert.equal(checkPreparation(root,ids,approval).length,64);
    assert.throws(()=>checkPreparation(root,[...ids.slice(1),ids[1]],approval));
    assert.throws(()=>checkPreparation(root,ids,{...approval,dataset:'x'}));
    writeFileSync(join(path,'resource-monitor.json'),'[]');
    assert.throws(()=>checkPreparation(root,ids,approval));
  } finally {rmSync(root,{recursive:true,force:true});}
});
