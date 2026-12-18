// Local-only adapter; no shell commands, paths or target URLs supplied by browser.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { frozenBackendArgs } from './lib/frozen-backend.mjs';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, openSync, closeSync, unlinkSync, existsSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateTelemetry } from './lib/telemetry.mjs';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const HOST = '127.0.0.1:5180';
const ORIGIN = 'http://' + HOST;
export const LABELS = ['S1','S2','S2b','S3','S4','S5','S8','S9','S10','spike','soak'];
const TIERS = ['core','recommended','full'];
const json = p => JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const fail = message => { throw Error(message); };

export function parseRequest(b, official) {
    if (!b || typeof b !== 'object' || Array.isArray(b)) fail('Invalid request');
    const exact = keys => Object.keys(b).length === keys.length && keys.every(k => Object.hasOwn(b,k));
    if (b.mode === 'pilot' && (exact(['mode','protocol','concurrency']) || (exact(['mode','protocol','concurrency','durationSeconds']) && [30,45,60].includes(b.durationSeconds))) &&
        ['rest','graphql','grpc'].includes(b.protocol) && [1,5,10].includes(b.concurrency)) return b;
    if (official && TIERS.includes(b.tier)) {
        if (b.mode === 'prepare' && exact(['mode','tier'])) return b;
        if (b.mode === 'official' && exact(['mode','tier','label']) && LABELS.includes(b.label)) return b;
    }
    fail('Invalid or unauthorized run selection');
}

export function pilotResult(root,id,protocol,concurrency,durationSeconds=30) {
    const folder=join(root,'results',id+'-load-'+protocol);
    const run=json(join(folder,'run.json')), s=json(join(folder,'summary.json'));
    if (run.runId!==id || s.runId!==id || s.evidence!=='backend' || run.protocol!==protocol || run.exitCode!==0 || run.safetyStop || run.recoveryAlert ||
        s.config?.official!==false || s.config?.protocol!==protocol || s.config?.scenario!=='S1' || s.config?.profile!=='shakedown' || s.config?.vus!==concurrency || s.config?.seconds!==durationSeconds || s.config?.warmup!==6 ||
        s.status!=='completed' || s.thresholdsPassed!==true || !Number.isSafeInteger(s.totalOperations) ||
        s.totalOperations<=0 || s.successfulOperations!==s.totalOperations || s.incompleteOperations!==0 ||
        s.droppedIterations>0) fail('Pilot records did not pass validation');
    validateTelemetry(run,s.config,json(join(folder,'resource-monitor.json')));
    return {id,state:'pilot verified; non-official', total:s.totalOperations, successful:s.successfulOperations, ...measurements(s)};
}

function measurements(s) {
    if(s.config?.profile==='s8') return {}; // use the phase report, not whole-run percentiles
    const finite=n=>Number.isFinite(n)&&n>=0?n:null;
    return {p95Ms:finite(s.data?.metrics?.qa_operation_ms?.values?.['p(95)']),rps:finite(s.successfulRps)};
}

function child(exe,args,env,root,log) {
    return new Promise((ok,no) => {
        const p=spawn(exe,args,{cwd:root,env,shell:false,windowsHide:true,stdio:['ignore','pipe','pipe']});
        let output='';
        const collect = c => { if(output.length<262144) output+=c.toString().slice(0,262144-output.length); };
        p.stdout.on('data',collect); p.stderr.on('data',collect);
        p.on('error',no);
        p.on('close',code => {
            try { appendFileSync(log,output+'\n'); code===0 ? ok(output) : no(Error('Command failed: '+exe+' (exit '+code+')')); }
            catch(e){ no(e); }
        });
    });
}

export async function execute(spec,job,{root=ROOT,approval=null}={}) {
    const resultDir=join(root,'results'); mkdirSync(resultDir,{recursive:true});
    const log=join(resultDir,'web-runner-'+job.id+'.log');
    const env={...process.env};
    if (env.DOCKER_HOST || env.DOCKER_CONTEXT) fail('External Docker context is not allowed');
    for(const k of ['PROFILE','WORKLOAD','VUS','DURATION_SECONDS','WARMUP_SECONDS','THINK_TIME_SECONDS','REQUEST_TIMEOUT',
       'S5_MIX','SPIKE_STAGES','ARRIVAL_RATE','PREALLOCATED_VUS','MAX_VUS','S9_OPERATION','CONNECTION_MODE',
       'READY_FOR_MEASUREMENT','PREFLIGHT_ONLY','QA_K6']) delete env[k];
    for(const k of Object.keys(env)) if(k.startsWith('S8_') || k.startsWith('K6_')) delete env[k];
    const run=(exe,args)=>child(exe,args,env,root,log);
    const lock=join(resultDir,'campaign.lock');
    let fd;
    if(spec.mode==='pilot') { fd=openSync(lock,'wx'); }
    else if(existsSync(lock)) fail('Campaign lock exists; no workload was started');
    try {
        if(fd!==undefined) writeFileSync(fd,String(process.pid));
        await run('pwsh',['-NoProfile','-Command',"if(Get-Process -Name k6 -ErrorAction SilentlyContinue){exit 2} else {exit 0}"]);
        const endpoint=(await run('docker',['context','inspect','--format','{{.Endpoints.docker.Host}}'])).trim();
        if(!/^npipe:\/\//.test(endpoint)) fail('Local Docker Desktop context required');
        const traceFlag=(await run('docker',['inspect','--format','{{range .Config.Env}}{{if eq . "APP_TRACE_ENABLED=true"}}enabled{{end}}{{end}}','lab-result-service'])).trim();
        if(traceFlag) fail('Trace diagnostics must be disabled for load');
        if(spec.mode==='pilot') {
            const frozenFile=join(resultDir,'frozen-environment.json');
            const frozen=existsSync(frozenFile)?json(frozenFile):null;
            const currentSha=(await run('git',['rev-parse','HEAD'])).trim();
            await run(process.execPath,['verify-deployment.mjs','--bff',...frozenBackendArgs(frozen,currentSha)]);
            Object.assign(env,{PROFILE:'shakedown',WORKLOAD:'S1',VUS:String(spec.concurrency),
                WARMUP_SECONDS:'6',DURATION_SECONDS:String(spec.durationSeconds ?? 30),THINK_TIME_SECONDS:'0.25',REQUEST_TIMEOUT:'5s'});
            const id=randomUUID().replaceAll('-',''); job.runs=[{id,state:'running'}];
            try {
                await run('pwsh',['-NoProfile','-File','run.ps1','-Mode','load','-Protocol',spec.protocol,'-TrialId',id,'-K6','k6']);
                job.runs=[pilotResult(root,id,spec.protocol,spec.concurrency,spec.durationSeconds ?? 30)];
            } catch(e) { job.runs=[{id,state:'invalid / review required'}]; throw e; }
        } else {
            if(!approval) fail('Team approval required');
            const campaign=createHash('sha256').update(readFileSync(approval)).digest('hex');
            const journal=join(resultDir,campaign+'.jsonl');
            const history=()=>existsSync(journal)?readFileSync(journal,'utf8').split('\n').filter(Boolean).map(JSON.parse):[];
            const seen=new Set(history().map(r=>r.id));
            try {
                await run(process.execPath,['campaign.mjs',spec.tier,spec.mode==='prepare'?'all':spec.label,approval,spec.mode==='prepare'?'--prepare':'--execute']);
            } finally {
                job.runs=history().filter(r=>!seen.has(r.id)).map(r=>{
                    const row={id:r.id,state:r.status};
                    if(r.status==='verified'){try{const s=json(join(resultDir,r.id+'-load-'+r.row.protocol,'summary.json'));row.total=s.totalOperations;row.successful=s.successfulOperations;Object.assign(row,measurements(s));}catch{row.state='verified journal; summary unavailable';}}
                    return row;
                });
            }
            if(spec.mode==='prepare'){const ready=json(journal+'.ready'); job.runs=ready.ids.map(id=>({id,state:'preparation verified; non-official'}));}
        }
    } finally {
        if(fd!==undefined){closeSync(fd); unlinkSync(lock);}
    }
}

export function makeServer({approval=null, runner=execute, root=ROOT}={}) {
    let job=null;
    const token=randomBytes(32).toString('hex');
    const send=(res,code,body)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));};
    return http.createServer(async(req,res)=>{
        if(req.headers.host!==HOST) return send(res,403,{error:'Local host required'});
        if(req.url==='/api/qa-runner/status' && req.method==='GET') return send(res,200,{token,official:Boolean(approval),labels:LABELS,job});
        if(req.url==='/api/qa-runner/start' && req.method==='POST'){
            if(req.headers.origin!==ORIGIN || req.headers['x-qa-token']!==token ||
                req.headers['content-type']!=='application/json') return send(res,403,{error:'Local confirmation required'});
            let spec;
            try {
                let body='';
                for await(const c of req){body+=c; if(body.length>2048){return send(res,413,{error:'Request too large'});}}
                spec=parseRequest(JSON.parse(body),Boolean(approval));
            } catch { return send(res,400,{error:'Invalid or unauthorized run selection'}); }
            if(job?.state==='running') return send(res,409,{error:'A run is already active'});
            job={id:randomUUID(),state:'running',mode:spec.mode,runs:[]};
            const current=job;
            send(res,202,{job:current});
            Promise.resolve().then(()=>runner(spec,current,{root,approval})).then(()=>{
                current.state='completed';current.message='Local runner finished; review evidence';
            },()=>{
                current.state='failed';current.message='Stopped or failed; inspect local log and evidence';
            });
            return;
        }
        if(req.url?.startsWith('/api/qa-runner')) return send(res,404,{error:'Unknown runner route'});
        // Avoid browser demo / other web API calls contaminating the measurement.
        if(job?.state==='running' && req.url?.startsWith('/api/')) return send(res,409,{error:'Local k6 run active'});
        if(!req.url?.startsWith('/') || req.url.startsWith('//') || !['GET','HEAD'].includes(req.method))
            return send(res,405,{error:'Read-only frontend proxy'});
        const upstream=http.request({host:'127.0.0.1',port:4173,path:req.url,method:req.method,
            headers:{host:'127.0.0.1:4173',accept:req.headers.accept||'*/*'}},r=>{
            res.writeHead(r.statusCode,r.headers);r.pipe(res);
        });
        upstream.setTimeout(10000,()=>upstream.destroy());
        upstream.on('error',()=>{if(!res.headersSent)send(res,502,{error:'Frontend is not ready'});else res.end();});
        upstream.end();
    });
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
    const args=process.argv.slice(2);
    if(args.length && (args.length!==2 || args[0]!=='--approval' || !existsSync(resolve(args[1])))) fail('Usage: node web-runner.mjs [--approval local-record.json]');
    const approval=args.length?resolve(args[1]):null;
    makeServer({approval}).listen(5180,'127.0.0.1',()=>console.log('Local web runner: '+ORIGIN));
}
