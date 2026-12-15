import { canonical, validate, patientId } from './lib/contract.mjs';
import { isDeepStrictEqual } from 'node:util';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export function equivalentBff(direct, bff, scenario, protocol) {
  if (!validate(direct,scenario) || bff?.protocol !== protocol || bff.scenario !== scenario ||
      !Number.isFinite(bff.hopLatencyMs) || bff.hopLatencyMs < 0 ||
      !Number.isSafeInteger(bff.payloadBytes) || bff.payloadBytes <= 0 ||
      bff.payloadMeasure !== (protocol === 'grpc' ? 'protobuf-serialized-size' : 'utf8-http-body') ||
      !Array.isArray(bff.reports) || bff.reports.length !== (scenario==='S1'?1:100)) return false;
  const reports=bff.reports.map(r=>({...r,items:r?.items?.map(({critical,...item})=>({...item,isCritical:critical}))}));
  const value={patient:bff.patient,...(scenario==='S1'?{latestReport:reports[0]}:{reports})};
  return validate(value,scenario) && isDeepStrictEqual(canonical(direct),canonical(value));
}

export function verifyDeployment(expected, info, readiness, targets, patient) {
  const issues = [];
  const actual = info?.build?.git?.sha;
  const d = info?.lab?.dataset;
  if (!/^[a-f0-9]{40}$/.test(expected) || actual !== expected) issues.push('backend-sha');
  if (readiness?.status !== 'UP') issues.push('lab-readiness');
  if (patient?.status !== 'UP') issues.push('patient-health');
  if (d?.present !== true || d.verifyMode !== 'full' || !Number.isFinite(Date.parse(d.verifiedAt)) ||
      d.seed !== 4912026 || d.patientCount !== 1000 || d.reportCount !== 10080 || d.itemCount !== 100800 ||
      d.checksumSha256 !== 'a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d') issues.push('dataset');
  for (const job of ['lab-result-service','cadvisor','prometheus']) {
    const matches = (targets?.data?.activeTargets ?? []).filter(t => t.labels?.job === job);
    if (targets?.status !== 'success' || matches.length !== 1 || matches[0].health !== 'up') issues.push(job);
  }
  return { expected, actual, issues, dataset: d?.checksumSha256, verifiedAt: d?.verifiedAt,
    readyForSmoke: issues.length === 0, official: false };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const git = (...args) => execFileSync('git', args, {cwd:root,encoding:'utf8'}).trim();
  const expected = git('rev-parse','--verify','origin/main^{commit}');
  async function get(url) {
    try {
      const response = await fetch('http://127.0.0.1:'+url,{redirect:'error',signal:AbortSignal.timeout(5000)});
      return response.ok ? await response.json() : null;
    } catch { return null; }
  }
  const inputs = await Promise.all(['8081/actuator/info','8081/actuator/health/readiness',
    '9090/api/v1/targets','8085/actuator/health'].map(get));
  const result = {...verifyDeployment(expected,...inputs),qaSha:git('rev-parse','HEAD'),checkedAt:new Date().toISOString()};
  if (result.readyForSmoke && process.argv.includes('--bff')) {
    for (const scenario of ['S1','S2']) {
      const id=patientId(scenario);
      const direct=await get('8080/api/v1/patients/'+id+'/'+(scenario==='S1'?'summary':'lab-history'));
      for(const protocol of ['rest','graphql','grpc']){
        const data=await get('8085/api/bff/patients/'+id+'/lab?scenario='+scenario+'&protocol='+protocol);
        if(!equivalentBff(direct,data,scenario,protocol)) result.issues.push('bff-'+scenario+'-'+protocol);
      }
    }
    result.bffVerified=result.issues.length===0;
    result.readyForSmoke=result.bffVerified;
  }
  const dir=join(root,'results');
  mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'deployment-'+Date.now()+'.json'),JSON.stringify(result,null,2),{flag:'wx'});
  console.log(result);
  if (!result.readyForSmoke) process.exitCode=2;
}
