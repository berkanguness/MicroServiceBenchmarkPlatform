import test from 'node:test';
import assert from 'node:assert/strict';
import {composeIssues,volumeIssues} from '../verify-infra.mjs';
const config=()=>({services:{k6:{profiles:['k6'],environment:{GRPC_URL:'lab-result-service:9091',PROTO_DIR:'/proto',SUMMARY_PATH:'/results/smoke-summary.json'},working_dir:'/results',command:['run','/tests/k6/smoke.js'],volumes:[
    {target:'/tests/k6',type:'bind',source:'C:\\repo\\tests\\k6',read_only:true},
    {target:'/proto',type:'bind',source:'C:\\repo\\services\\CommonProto\\src\\main\\proto',read_only:true},
    {target:'/results',type:'bind',source:'C:\\repo\\tests\\k6\\results\\compose-smoke',read_only:false}
]}}});
test('Compose smoke uses in-network gRPC, read-only sources and writable retained evidence',()=>{
    assert.deepEqual(composeIssues(config()),[]);
    for(const mutate of [c=>c.services.k6.environment.GRPC_URL='127.0.0.1:9091',c=>c.services.k6.volumes.pop(),c=>c.services.k6.volumes[1].read_only=false,c=>c.services.k6.command=['run','/tests/k6/load.js'],c=>c.services.k6.profiles=[]]){
        const c=config();mutate(c);assert(composeIssues(c).length>0);
    }
});
test('Postgres acceptance rejects another project volume and anonymous/bind storage',()=>{
    const c={Mounts:[{Destination:'/var/lib/postgresql/data',Type:'volume',Name:'ym491local_lab-pgdata'}]};
    assert.deepEqual(volumeIssues(c,'ym491local'),[]);
    assert(volumeIssues(c,'other').length>0);
    c.Mounts[0].Type='bind';assert(volumeIssues(c,'ym491local').length>0);
});
