import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export function composeIssues(config) {
    const s=config?.services, k=s?.k6;
    const issues=[];
    if(!k) return ['k6-service'];
    if(!k.profiles?.includes('k6'))issues.push('k6-default-start');
    if(k.environment?.GRPC_URL!=='lab-result-service:9091')issues.push('k6-grpc-address');
    if(k.environment?.PROTO_DIR!=='/proto')issues.push('k6-proto-directory');
    if(k.environment?.SUMMARY_PATH!=='/results/smoke-summary.json'||k.working_dir!=='/results')issues.push('k6-output-path');
    for(const [target,ro,sourceEnd] of [['/tests/k6',true,'/tests/k6'],['/proto',true,'/services/CommonProto/src/main/proto'],['/results',false,'/tests/k6/results/compose-smoke']]){
        const v=k.volumes?.filter(v=>v.target===target)??[];
        if(v.length!==1||v[0].type!=='bind'||Boolean(v[0].read_only)!==ro||
            !String(v[0].source).replaceAll('\\','/').endsWith(sourceEnd))issues.push('k6-mount-'+target);
    }
    if(JSON.stringify(k.command)!==JSON.stringify(['run','/tests/k6/smoke.js']))issues.push('k6-command');
    return issues;
}
export function volumeIssues(container,project){
    const mounts=container?.Mounts?.filter(m=>m.Destination==='/var/lib/postgresql/data')??[];
    return mounts.length===1 && mounts[0].Type==='volume' && typeof mounts[0].Name==='string' &&
        mounts[0].Name===project+'_lab-pgdata' ? []:['postgres-volume'];
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
    const root=fileURLToPath(new URL('../..',import.meta.url));
    const issues=[];
    const command=(exe,args,env=process.env)=>execFileSync(exe,args,{cwd:root,env,encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024,stdio:['ignore','pipe','pipe']}).trim();
    const report={checkedAt:new Date().toISOString(),official:false,configVerified:false,liveVerified:false,issues};
    const temp=mkdtempSync(join(tmpdir(),'ym491-compose-check-'));
    try {
        // Config parse uses placeholder credentials, never reads the actual .env into a report.
        const empty=join(temp,'empty.env');writeFileSync(empty,'');
        const env={...process.env,LAB_DB_PASSWORD:'config-check-only',GRAFANA_ADMIN_PASSWORD:'config-check-only',PROTOCOL:'rest'};
        for(const key of Object.keys(env))if(key.startsWith('COMPOSE_'))delete env[key];
        const cfg=JSON.parse(command('docker',['compose','-f',join(root,'docker-compose.yml'),'--env-file',empty,'--profile','k6','config','--format','json'],env));
        issues.push(...composeIssues(cfg));report.configVerified=issues.length===0;
        assert(!process.env.DOCKER_HOST&&!process.env.DOCKER_CONTEXT,'External context');
        assert(/^npipe:\/\//.test(command('docker',['context','inspect','--format','{{.Endpoints.docker.Host}}'])),'Local Docker Desktop required');
        const pg=JSON.parse(command('docker',['inspect','lab-postgres']))[0];
        const project=pg.Config?.Labels?.['com.docker.compose.project'];
        assert(typeof project==='string'&&/^[a-z0-9][a-z0-9_-]*$/.test(project));
        issues.push(...volumeIssues(pg,project));report.project=project;
        const mounts=pg.Mounts.filter(m=>m.Destination==='/var/lib/postgresql/data');
        report.postgresVolume=mounts[0]?.Name;
        const p=JSON.parse(command(process.execPath,['tests/k6/verify-deployment.mjs','--bff']));
        report.deployment={qaSha:p.qaSha,backendSha:p.actual,ready:p.readyForSmoke,issues:p.issues,missingTelemetry:p.missingTelemetry};
        issues.push(...(p.issues??['missing-deployment-report']));
        report.liveVerified=report.configVerified&&p.readyForSmoke===true&&issues.length===0;
    } catch { issues.push('preflight-failed; inspect Docker, origin/main SHA, service health and local setup'); }
    finally {rmSync(temp,{recursive:true,force:true});}
    report.passed=report.configVerified&&report.liveVerified&&issues.length===0;
    const out=join(root,'tests','k6','results','infra-'+Date.now()+'.json');
    mkdirSync(join(root,'tests','k6','results'),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));console.log('Evidence: '+out);
    if(!report.passed)process.exitCode=1;
}
