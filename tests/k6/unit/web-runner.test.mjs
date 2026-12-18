import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { makeServer, parseRequest } from '../web-runner.mjs';

test('pilot is strictly bounded and official requires local approval',()=>{
    assert.deepEqual(parseRequest({mode:'pilot',protocol:'grpc',concurrency:5},false),{mode:'pilot',protocol:'grpc',concurrency:5});
    for(const b of [
        {mode:'pilot',protocol:'rest',concurrency:500},
        {mode:'pilot',protocol:'rest',concurrency:1,url:'https://example.com'},
        {mode:'official',tier:'core',label:'S1'},
        {mode:'official',tier:'core',label:'all'},
        {mode:'pilot',protocol:'rest',concurrency:'1'},
    ]) assert.throws(()=>parseRequest(b,false));
    assert.throws(()=>parseRequest({mode:'official',tier:'core',label:'all'},true));
    assert.equal(parseRequest({mode:'official',tier:'core',label:'S1'},true).label,'S1');
});
test('HTTP rejects foreign host, CSRF, duplicate run, and locks web API during run',async()=>{
    let finish; let calls=0;
    const server=makeServer({runner:async()=>{calls++;await new Promise(r=>finish=r);}});
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const port=server.address().port;
    const req=(path, method='GET',body=null,headers={})=>new Promise((ok,no)=>{
        const p=http.request({hostname:'127.0.0.1',port,path,method,headers:{host:'127.0.0.1:5180',...headers}},r=>{
            let s='';r.on('data',c=>s+=c);r.on('end',()=>ok({status:r.statusCode,body:JSON.parse(s)}));
        });p.on('error',no);p.end(body?JSON.stringify(body):undefined);
    });
    const body={mode:'pilot',protocol:'rest',concurrency:1};
    try{
        assert.equal((await req('/api/qa-runner/status','GET',null,{host:'example.org'})).status,403);
        const {body:status}=await req('/api/qa-runner/status');
        assert.equal((await req('/api/qa-runner/start','POST',body)).status,403);
        const h={origin:'http://127.0.0.1:5180','x-qa-token':status.token,'content-type':'application/json'};
        assert.equal((await req('/api/qa-runner/start','POST',{...body,concurrency:500},h)).status,400);
        assert.equal((await req('/api/qa-runner/start','POST',body,h)).status,202);
        assert.equal((await req('/api/qa-runner/start','POST',body,h)).status,409);
        assert.equal((await req('/api/bff/patients/3/lab')).status,409);
        assert.equal(calls,1);finish();
        await new Promise(r=>setImmediate(r));
        assert.equal((await req('/api/qa-runner/status')).body.job.state,'completed');
    }finally{finish?.();await new Promise(r=>server.close(r));}
});

test('pilot result needs real run identity, success count, telemetry and recovery',async()=>{
    const {mkdtempSync,mkdirSync,writeFileSync,rmSync}=await import('node:fs');
    const {tmpdir}=await import('node:os');
    const {join}=await import('node:path');
    const {pilotResult}=await import('../web-runner.mjs');
    const root=mkdtempSync(join(tmpdir(),'qa-web-run-'));
    const id='a'.repeat(32), folder=join(root,'results',id+'-load-rest');
    mkdirSync(folder,{recursive:true});
    const write=(name,data)=>writeFileSync(join(folder,name),JSON.stringify(data));
    const timestamp=n=>new Date(Date.UTC(2026,0,1)+n*1000).toISOString();
    const run={runId:id,protocol:'rest',exitCode:0,k6StartedAt:timestamp(0)};
    const summary={runId:id,evidence:'backend',status:'completed',thresholdsPassed:true,totalOperations:30,successfulOperations:30,incompleteOperations:0,successfulRps:1,config:{official:false,protocol:'rest',scenario:'S1',profile:'shakedown',vus:1,warmup:6,seconds:30}};
    const samples=[6,16,26,36].map(n=>({timestamp:timestamp(n),phase:'load',dockerStats:[{Name:'lab-result-service',ID:'same'}],hikariMetrics:[{}]}))
        .concat([37,38,39].map(n=>({timestamp:timestamp(n),phase:'recovery',readiness:'UP'})));
    try{
        write('run.json',run);write('summary.json',summary);write('resource-monitor.json',samples);
        assert.equal(pilotResult(root,id,'rest',1).successful,30);
        assert.throws(()=>pilotResult(root,id,'rest',1,60));
        assert.throws(()=>pilotResult(root,id,'rest',5));
        write('run.json',{...run,recoveryAlert:'paging'});assert.throws(()=>pilotResult(root,id,'rest',1));
        write('run.json',run);write('resource-monitor.json',samples.slice(0,3));assert.throws(()=>pilotResult(root,id,'rest',1));
        write('resource-monitor.json',samples);write('summary.json',{...summary,successfulOperations:29});assert.throws(()=>pilotResult(root,id,'rest',1));
    }finally{rmSync(root,{recursive:true,force:true});}
});


test('pilot duration selection remains bounded', () => {
    for (const durationSeconds of [30,45,60]) {
        const request = {mode:'pilot',protocol:'rest',concurrency:5,durationSeconds};
        assert.deepEqual(parseRequest(request,false),request);
    }

    for (const durationSeconds of [0,15,31,61,120,500,-1,'60',null]) {
        assert.throws(() => parseRequest({
            mode:'pilot',protocol:'rest',concurrency:5,durationSeconds
        },false));
    }

    assert.throws(() => parseRequest({
        mode:'pilot',protocol:'rest',concurrency:50,durationSeconds:60
    },false));

    assert.throws(() => parseRequest({
        mode:'official',tier:'core',label:'S1',durationSeconds:60
    },true));
});
