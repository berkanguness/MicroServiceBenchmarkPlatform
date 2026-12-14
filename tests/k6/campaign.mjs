import { verify } from './lib/trial.mjs';
import { spawnSync } from 'node:child_process';
import { readFileSync,writeFileSync,appendFileSync,existsSync,openSync,closeSync,unlinkSync,mkdirSync } from 'node:fs';
import { randomUUID,createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { resolve,join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('.',import.meta.url));
const results=join(root,'results');
const json=file=>JSON.parse(readFileSync(file,'utf8'));
const digest=data=>createHash('sha256').update(data).digest('hex');
const command=(exe,args)=>{
  const p=spawnSync(exe,args,{encoding:'utf8',cwd:root});
  assert.equal(p.status,0,p.stderr || p.error?.message);
  return p.stdout.trim();
};
const [tier,selector,approval,action]=process.argv.slice(2);
assert(['core','recommended','full'].includes(tier) && selector);
const plan=JSON.parse(command('pwsh',['-NoProfile','-File','run-final-suite.ps1','-AsJson']));
const manifest=json(join(root,'final-suite.json'));
const selected=plan.filter(r=>(tier!=='core'||r.core) && (selector==='all'||[r.labels].flat().includes(selector)));
assert(selected.length,'No direct rows. Use evidence.mjs for externally controlled trials.');
if(!action){
  console.log(JSON.stringify({tier,selector,direct:selected.length,rows:selected},null,2));
  process.exit(0);
}
assert(action==='--execute' && approval && selector!=='all','Explicit single selection required');
selected.sort((x,y)=> x.repetition-y.repetition || (x.profile==='high'?500:x.vus)-(y.profile==='high'?500:y.vus));
const file=resolve(approval), a=json(file);
const sha=command('git',['rev-parse','HEAD']);
assert.equal(command('git',['status','--porcelain','--untracked-files=normal']),'','Dirty checkout');
assert.equal(a.qaSha,sha);
assert(a.approved===true && a.approvedBy?.trim() && a.approvalRef?.trim() && Date.parse(a.approvedAt)<=Date.now());
assert(/^[a-f0-9]{40}$/.test(a.backendSha) && /^[a-f0-9]{64}$/.test(a.dataset));
assert(a.allowed?.includes(selector) && a.equivalenceEvidence && a.fullVerificationEvidence);
const campaign=digest(readFileSync(file));
mkdirSync(results,{recursive:true});
const journal=join(results,campaign+'.jsonl'), lock=join(results,'campaign.lock');
const fd=openSync(lock,'wx');
const history=()=>existsSync(journal)?readFileSync(journal,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
const record=row=>appendFileSync(journal,JSON.stringify(row)+'\n');
try {
  const past=history(), used=new Set(), folders=[];
  for(const e of past){
    assert(/^[a-f0-9]{32}$/.test(e.id) && !used.has(e.id),'Duplicate or invalid run ID');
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
    if(r.vus>=200 || r.profile==='spike' || r.workload==='S8') assert(a.lowerLoadEvidence && a.safetyApproved===true);
    if(r.status!=='configured') assert(a.profileApprovals?.[r.profile]?.trim());
    const env={...process.env};
    for(const k of ['ARRIVAL_RATE','PREALLOCATED_VUS','MAX_VUS','S9_OPERATION','CONNECTION_MODE','SPIKE_STAGES','S5_MIX']) delete env[k];
    Object.assign(env,{PROFILE:r.profile,WORKLOAD:r.workload,VUS:String(r.vus),WARMUP_SECONDS:'30',DURATION_SECONDS:String(r.seconds),THINK_TIME_SECONDS:'0',REQUEST_TIMEOUT:'30s',READY_FOR_MEASUREMENT:'yes'});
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
    const trial={key,id,row:r,qaSha:sha,campaign};
    const pending=journal+'.pending';
    writeFileSync(pending,JSON.stringify(trial),{flag:'wx'});
    const child=spawnSync('pwsh',['-NoProfile','-File','run.ps1','-Mode','load','-Protocol',r.protocol,'-EnvironmentRecord',file,'-TrialId',id,'-K6',env.QA_K6||'k6'],{cwd:root,env,stdio:'inherit'});
    try {
      assert.equal(child.status,0);
      const {folder,fingerprint}=verify(trial,r,results,a,manifest);
      record({...trial,status:'verified',fingerprint});
      folders.push(folder);
    } catch(err){
      record({...trial,status:child.status===0?'invalid':'failed',reason:err.message});
      throw err;
    } finally { unlinkSync(pending); }
  }
  console.log(command(process.execPath,['report.mjs','--output-dir',join(results,'analysis-'+randomUUID()),...folders]));
} finally {closeSync(fd);unlinkSync(lock);}
