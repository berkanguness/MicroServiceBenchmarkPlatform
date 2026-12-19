// Explicit diagnostic: 6 BFF + 6 direct requests, no load, no official benchmark.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, openSync, closeSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bffTraceObservation } from './lib/bff-trace.mjs';
import { queries, decode, validate } from './lib/contract.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
assert(!process.env.DOCKER_HOST&&!process.env.DOCKER_CONTEXT,'Local Docker context required');
const docker=(args)=>{
    const p=spawnSync('docker',args,{encoding:'utf8',timeout:30000});
    assert.equal(p.status,0,'Docker command failed');return p.stdout+(p.stderr||'');
};
assert(/^npipe:\/\//.test(docker(['context','inspect','--format','{{.Endpoints.docker.Host}}']).trim()),'Local Docker Desktop required');
const busy=spawnSync('pwsh',['-NoProfile','-Command','if(Get-Process k6 -ErrorAction SilentlyContinue){exit 2}else{exit 0}'],{timeout:15000});
assert.equal(busy.status,0,'Active k6 or PowerShell unavailable');
mkdirSync(join(root,'results'),{recursive:true});
const lock=join(root,'results','campaign.lock');
const fd=openSync(lock,'wx');
try {
writeFileSync(fd,String(process.pid));
const since=new Date().toISOString(), rows=[];
for(const [scenario,patient] of [['S1',3],['S2',1]]) for(const protocol of ['rest','graphql','grpc']){
    const id=randomUUID();
    try{
        const r=await fetch('http://127.0.0.1:8085/api/bff/patients/'+patient+'/lab?scenario='+scenario+'&protocol='+protocol,
            {headers:{'X-Request-Id':id},signal:AbortSignal.timeout(10000)});
        const body=await r.json();
        rows.push({path:'bff',scenario,protocol,id,headerVerified:r.ok&&bffTraceObservation(id,protocol,body,r.headers).valid});
    }catch{rows.push({path:'bff',scenario,protocol,id,headerVerified:false});}
}
for(const [scenario,patient] of [['S1',3],['S2',1]]) for(const protocol of ['rest','graphql','grpc']){
    const id=randomUUID();
    let responseVerified=false;
    try{
        if(protocol==='grpc'){
            const protoDir=fileURLToPath(new URL('../../services/CommonProto/src/main/proto/',import.meta.url));
            const p=spawnSync('grpcurl',['-plaintext','-max-time','10','-import-path',protoDir,'-proto','lab.proto',
                '-H','x-request-id: '+id,'-d',JSON.stringify({patient_id:patient}),'127.0.0.1:9091',
                'hospital.LabService/'+(scenario==='S1'?'GetPatientSummary':'GetPatientLabHistory')],
                {encoding:'utf8',timeout:15000,maxBuffer:8*1024*1024});
            if(p.status===0){
                const value=JSON.parse(p.stdout);
                responseVerified=String(value.patient?.id)===String(patient) &&
                    (scenario==='S1'?Boolean(value.latestReport):value.reports?.length===100);
            }
        }else{
            const headers={'X-Request-Id':id,'Content-Type':'application/json'};
            const r=await fetch(protocol==='rest'?'http://127.0.0.1:8080/api/v1/patients/'+patient+'/'+(scenario==='S1'?'summary':'lab-history'):
                'http://127.0.0.1:8080/graphql',
                {headers,signal:AbortSignal.timeout(10000),...(protocol==='graphql'?{method:'POST',body:JSON.stringify({query:queries[scenario],operationName:scenario,variables:{id:String(patient)}})}:{})});
            const decoded=decode(protocol,r.status,await r.text(),scenario);
            responseVerified=decoded.ok&&validate(decoded.value,scenario);
        }
    }catch{}
    rows.push({path:'direct',scenario,protocol,id,responseVerified});
}
const logs=docker(['logs','--since',since,'lab-result-service']);
for(const r of rows){
    const marker='qa_trace_received protocol='+r.protocol+' requestId='+r.id;
    r.backendObserved=logs.split(/\r?\n/).some(l=>l.trimEnd().endsWith(marker));
}
const result={official:false,scope:'Direct response and BFF response/backend receipt correlation; not a load trial',passed:rows.every(r=>(r.path==='bff'?r.headerVerified:r.responseVerified)&&r.backendObserved),rows};
mkdirSync(join(root,'results'),{recursive:true});
const out=join(root,'results','web-trace-'+randomUUID()+'.json');
writeFileSync(out,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));console.log(out);
if(!result.passed) process.exitCode=1;

} finally { closeSync(fd); unlinkSync(lock); }
