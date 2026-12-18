// Read-only Prometheus exporter. No load generation, no changes to backend instrumentation.
import http from 'node:http';
import {readdirSync,statSync,openSync,readSync,closeSync,existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {state,accept,metrics} from '../../tests/k6/lib/live-metrics.mjs';
const root=process.env.RESULTS_DIR||'/results',states=new Map();
let scanning=false;
function update(){
    if(scanning)return;scanning=true;
    try{
        const folders=readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()&&/^([a-f0-9]{32}|[0-9A-Za-z_-]+)-load-(rest|graphql|grpc)$/.test(d.name))
            .map(d=>({name:d.name,mtime:statSync(join(root,d.name)).mtimeMs})).sort((a,b)=>b.mtime-a.mtime);
        const selected=[];
        for(const protocol of ['rest','graphql','grpc']){
            const found=folders.filter(d=>d.name.endsWith('-load-'+protocol)).slice(0,2);selected.push(...found);
        }
        for(const old of [...states.keys()])if(!selected.some(d=>d.name===old))states.delete(old);
        for(const folder of selected){
            const match=/^(.*)-load-(rest|graphql|grpc)$/.exec(folder.name),raw=join(root,folder.name,'raw.json');
            if(!existsSync(raw))continue;
            let entry=states.get(folder.name);
            if(!entry){entry={state:state(match[1],match[2]),offset:0,tail:''};states.set(folder.name,entry);}
            const size=statSync(raw).size;if(size<entry.offset){entry.state.invalid=true;continue;}
            const fd=openSync(raw,'r');
            try{
                // Bound each observation cycle. A lag is visible through the last-sample timestamp.
                let budget=8*1024*1024;
                const buf=Buffer.alloc(64*1024);
                while(entry.offset<size&&budget>0){
                    const n=readSync(fd,buf,0,Math.min(buf.length,budget,size-entry.offset),entry.offset);if(!n)break;
                    entry.offset+=n;budget-=n;entry.tail+=buf.subarray(0,n).toString('utf8');
                    const lines=entry.tail.split('\n');entry.tail=lines.pop();
                    if(entry.tail.length>1024*1024){entry.state.invalid=true;break;}
                    for(const line of lines){if(!line.trim())continue;try{accept(entry.state,JSON.parse(line));}catch{entry.state.invalid=true;}}
                }
            }finally{closeSync(fd);}
            const runPath=join(root,folder.name,'run.json');
            if(existsSync(runPath)){
                try{
                    const run=JSON.parse(readFileSync(runPath,'utf8').replace(/^\uFEFF/,''));
                    entry.state.complete=run.runId===match[1]&&run.exitCode===0&&!run.safetyStop&&!run.recoveryAlert;
                    if(!entry.state.complete)entry.state.invalid=true;
                }catch{entry.state.invalid=true;}
            }
        }
    }catch{}finally{scanning=false;}
}
update();setInterval(update,2000);
const server=http.createServer((req,res)=>{
    if(req.method!=='GET'||!['/metrics','/health'].includes(req.url)){res.writeHead(404);return res.end();}
    res.setHeader('Cache-Control','no-store');
    if(req.url==='/health'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({ready:existsSync(root)}));}
    res.setHeader('Content-Type','text/plain; version=0.0.4');
    res.end(metrics([...states.values()].map(v=>v.state)));
});
server.listen(Number(process.env.EXPORTER_PORT||9464),process.env.EXPORTER_HOST||'0.0.0.0',()=>console.log('QA_EXPORTER_READY '+server.address().port));
