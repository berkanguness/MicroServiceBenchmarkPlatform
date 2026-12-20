import { checkPreparation, checkApproval } from './lib/readiness.mjs';
import { resolveExecutionTopology } from './lib/execution-topology.mjs';
import { verify } from './lib/trial.mjs';
import { spawnSync } from 'node:child_process';
import { readFileSync,writeFileSync,appendFileSync,existsSync,openSync,closeSync,unlinkSync,mkdirSync } from 'node:fs';
import { randomUUID,createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { resolve,join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('.',import.meta.url));
const results=join(root,'results');
const json=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const digest=data=>createHash('sha256').update(data).digest('hex');
const command=(exe,args)=>{
  const p=spawnSync(exe,args,{encoding:'utf8',cwd:root});
  assert.equal(p.status,0,p.stderr || p.error?.message || 'Preflight failed. Inspect the local deployment record.');
  return p.stdout.trim();
};
const [tier,selector,approval,action]=process.argv.slice(2);
assert(['core','recommended','full'].includes(tier) && selector);
// "S2:graphql" selects one protocol of a label; rows, journal keys and gates are unchanged.
const [label,protocolFilter]=selector.split(':');
assert(protocolFilter===undefined || (label!=='all' && ['rest','graphql','grpc'].includes(protocolFilter)),'Selector is LABEL or LABEL:rest|graphql|grpc');
const plan=JSON.parse(command('pwsh',['-NoProfile','-File','run-final-suite.ps1','-AsJson']));
const manifest=json(join(root,'final-suite.json'));
const selected=plan.filter(r=>(tier!=='core'||r.core) && (selector==='all'||([r.labels].flat().includes(label) && (!protocolFilter || r.protocol===protocolFilter))));
assert(selected.length,'No direct rows. Use evidence.mjs for externally controlled trials.');
// Keep protocol rotation within each repeat. Finish all lower steps before escalating.
if(label==='S4') selected.sort((x,y)=>x.vus-y.vus || x.repetition-y.repetition);
if(label==='S10') selected.sort((x,y)=>x.repetition-y.repetition ||
  (x.repetition===2?-1:1)*(Number(x.connectionMode==='fresh')-Number(y.connectionMode==='fresh')));
if(!action){
  console.log(JSON.stringify({tier,selector,direct:selected.length,rows:selected},null,2));
  process.exit(0);
}
const preparing=action==='--prepare', recovering=action==='--recover';
assert(approval && (((preparing || recovering) && selector==='all') || (action==='--execute' && selector!=='all')),'Explicit selection required');

const file=resolve(approval), a=json(file);
const executionTopology=resolveExecutionTopology(a);
const generator=executionTopology.mode==='two-machine'?'remote':'local';
const sha=command('git',['rev-parse','HEAD']);
assert.equal(command('git',['status','--porcelain','--untracked-files=normal']),'','Dirty checkout');
checkApproval(a,sha);
assert(preparing || recovering || a.allowed.includes(label));
const deployment=(bff=false)=>JSON.parse(command(process.execPath,['verify-deployment.mjs','--approval',file,...(bff?['--bff']:[])]));
const campaign=digest(readFileSync(file));
mkdirSync(results,{recursive:true});
const journal=join(results,campaign+'.jsonl'), lock=join(results,'campaign.lock');
if(recovering){
  command('pwsh',['-NoProfile','-Command', "if(Get-Process -Name k6 -ErrorAction SilentlyContinue){exit 2} else {exit 0}"]);
  if(existsSync(lock)){
    const owner=Number(readFileSync(lock,'utf8'));
    assert(Number.isSafeInteger(owner) && owner>0,'Missing lock owner, manual review required');
    try { process.kill(owner,0); throw Error('Campaign still active'); }
    catch(err){ if(err.code!=='ESRCH') throw err; }
    unlinkSync(lock);
  }
}
const fd=openSync(lock,'wx');
writeFileSync(fd,String(process.pid));
const history=()=>existsSync(journal)?readFileSync(journal,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
const record=row=>appendFileSync(journal,JSON.stringify(row)+'\n');
try {
  const preparation=journal+'.ready';
  if(recovering){
    const pending=journal+'.pending';
    if(existsSync(pending)){
      const entry=json(pending);
      assert(entry.campaign===campaign && entry.qaSha===sha && /^[a-f0-9]{32}$/.test(entry.id));
      assert(entry.key===digest(JSON.stringify(entry.row)) && plan.some(r=>digest(JSON.stringify(r))===entry.key));
      const prior=history().find(r=>r.id===entry.id);
      if(prior) assert(prior.key===entry.key && prior.campaign===campaign);
      else record({...entry,status:'interrupted',reason:'No committed completion record. Review artifacts separately.'});
      unlinkSync(pending);
    }
    console.log('Recovery complete. No workload started.');
  } else if (preparing) {
    assert(a.shakedownApproved===true,'Shakedown approval missing');
    const before=deployment(true);
    const ids=[];
    for(const protocol of ['all','rest','graphql','grpc']){
      const id=randomUUID().replaceAll('-','');
      ids.push(id);
      const env={...process.env,PROFILE:'shakedown',WORKLOAD:'S1',WARMUP_SECONDS:'2',
        DURATION_SECONDS:'10',THINK_TIME_SECONDS:'0.25',VUS:'1',REQUEST_TIMEOUT:'5s'};
      env.QA_K6_GENERATOR=generator;
      for(const key of ['S5_MIX','S9_OPERATION','CONNECTION_MODE','READY_FOR_MEASUREMENT','PREFLIGHT_ONLY']) delete env[key];
      const child=spawnSync('pwsh',['-NoProfile','-File','run.ps1','-Mode',protocol==='all'?'smoke':'load',
        '-Protocol',protocol,'-Generator',generator,'-TrialId',id,'-K6',env.QA_K6||'k6'],{env,cwd:root,stdio:'inherit'});
      assert.equal(child.status,0);
    }
    const fingerprint=checkPreparation(results,ids,a,executionTopology);
    assert.deepEqual(deployment().inventory,before.inventory);
    assert.equal(campaign,digest(readFileSync(file)));
    assert.equal(command('git',['rev-parse','HEAD']),sha);
    writeFileSync(preparation,JSON.stringify({ids,fingerprint,inventory:before.inventory,campaign,
      executionTopology,checkedAt:new Date().toISOString()}));
    console.log('Preparation complete. No benchmark started.');
  } else {
  assert(!existsSync(journal+'.pending'),'Run --recover before continuing');
  const ready=json(preparation);
  assert(ready.campaign===campaign && ready.fingerprint===checkPreparation(results,ready.ids,a,executionTopology));
  const past=history(), used=new Set(), folders=[];
  for(const e of past){
    assert(/^[a-f0-9]{32}$/.test(e.id) && !used.has(e.id),'Duplicate or invalid run ID');
    assert(e.campaign===campaign && e.qaSha===sha && digest(JSON.stringify(e.row))===e.key,'Journal identity mismatch');
    assert.deepEqual(e.executionTopology ?? {mode:'single-machine'},executionTopology,'Journal topology mismatch');
    used.add(e.id);
  }
  for(const r of selected){
    const key=digest(JSON.stringify(r));
    const prior=past.filter(e=>e.key===key && e.status==='verified');
    assert(prior.length<=1);
    if(prior.length){ assert(prior[0].fingerprint?.length===64); folders.push(verify(prior[0],r,results,a,manifest).folder); continue; }
    assert(digest(readFileSync(file))===campaign && command('git',['rev-parse','HEAD'])===sha);
    assert(command('git',['status','--porcelain'])==='');
    if(r.profile==='spike' || r.profile==='high') assert(a.highLoadApproved===true && a.generatorCapacityEvidence);
    if(r.vus>=200 || r.seconds>120 || r.profile==='spike' || r.workload==='S8' || (r.workload==='S9' && a.s9?.max>=200)) assert(a.lowerLoadEvidence && a.safetyApproved===true);
    if(r.status!=='configured') assert(a.profileApprovals?.[r.profile]?.trim());
    assert.deepEqual(deployment().inventory,ready.inventory,'Deployment changed since preparation');
    const env={...process.env};
    for(const k of ['ARRIVAL_RATE','PREALLOCATED_VUS','MAX_VUS','S9_OPERATION','CONNECTION_MODE','SPIKE_STAGES','S5_MIX']) delete env[k];
    Object.assign(env,{PROFILE:r.profile,WORKLOAD:r.workload,VUS:String(r.vus),WARMUP_SECONDS:'30',DURATION_SECONDS:String(r.seconds),THINK_TIME_SECONDS:String(r.thinkTimeSeconds ?? manifest.thinkTimeSeconds),REQUEST_TIMEOUT:'30s',READY_FOR_MEASUREMENT:'yes'});
    if(r.mix) env.S5_MIX=r.mix;
    if(r.spikeStages) env.SPIKE_STAGES=r.spikeStages;
    if(r.connectionMode) env.CONNECTION_MODE=r.connectionMode;
    if(r.workload==='S9'){
      assert([a.s9.rate,a.s9.pre,a.s9.max].every(x=>Number.isSafeInteger(x)&&x>0) && a.s9.pre<=a.s9.max && a.s9.max<=200);
      Object.assign(env,{ARRIVAL_RATE:String(a.s9.rate),PREALLOCATED_VUS:String(a.s9.pre),MAX_VUS:String(a.s9.max),S9_OPERATION:r.operation,VUS:String(a.s9.pre)});

    }
    if(r.workload==='S8'){
      for(const k of ['baselineVus','saturationVus','baselineSeconds','rampUpSeconds','saturationSeconds','rampDownSeconds','recoverySeconds']){
        env['S8_'+k.replace(/[A-Z]/g,c=>'_'+c).toUpperCase()]=String(manifest.s8Recovery[k]);
      }
    }
    const id=randomUUID().replaceAll('-','');
    assert(!used.has(id));
    used.add(id);
    const trial={key,id,row:r,qaSha:sha,campaign,executionTopology};
    const pending=journal+'.pending';
    writeFileSync(pending,JSON.stringify(trial),{flag:'wx'});
    env.QA_K6_GENERATOR=generator;
    const child=spawnSync('pwsh',['-NoProfile','-File','run.ps1','-Mode','load','-Protocol',r.protocol,
      '-Generator',generator,'-EnvironmentRecord',file,'-TrialId',id,'-K6',env.QA_K6||'k6'],{cwd:root,env,stdio:'inherit'});
    try {
      assert.equal(child.status,0);
      assert.deepEqual(deployment().inventory,ready.inventory,'Deployment changed during measurement');
      const {folder,fingerprint}=verify(trial,r,results,a,manifest);
      record({...trial,status:'verified',fingerprint});
      folders.push(folder);
    } catch(err){
      record({...trial,status:child.status===0?'invalid':'failed',reason:err.message});
      throw err;
    } finally {
      if(history().some(row=>row.id===id)) unlinkSync(pending);
    }
  }
  console.log(command(process.execPath,['report.mjs','--output-dir',join(results,'analysis-'+randomUUID()),...folders]));
  }
} finally {closeSync(fd);unlinkSync(lock);}
