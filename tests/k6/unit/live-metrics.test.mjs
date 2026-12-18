import test from 'node:test';import assert from 'node:assert/strict';
import {state,accept,metrics,percentile} from '../lib/live-metrics.mjs';
const point=(value,scenario='S1',id='a'.repeat(32))=>({type:'Point',metric:'qa_operation_ms',data:{value,time:'2026-12-18T12:00:00Z',tags:{run_id:id,protocol:'rest',workload:scenario,profile:'shakedown'}}});
test('live p95/p99 are interpolated from measurement points, not means or warmup HTTP samples',()=>{
 const s=state('a'.repeat(32),'rest');for(let n=1;n<=100;n++)accept(s,point(n));
 accept(s,{...point(9999),metric:'http_req_duration'});
 assert.equal(percentile(s.latencies,.95),95.05);assert.equal(percentile(s.latencies,.99),99.01);
 const text=metrics([s],Date.parse('2026-12-18T12:01:00Z'));assert(text.includes('quantile="0.95"} 95.05'));assert(!text.includes('9999'));
});
test('mismatched identity, negative values, S8 whole-run and stale metrics cannot become dashboard comparisons',()=>{
 for(const bad of [point(-1),point(1,'S1','b'.repeat(32))]){const s=state('a'.repeat(32),'rest');accept(s,point(1));accept(s,bad);assert(!metrics([s],Date.parse('2026-12-18T12:01:00Z')).includes('quantile="'));}
 const s=state('a'.repeat(32),'rest');accept(s,point(1,'S8'));assert(!metrics([s],Date.parse('2026-12-18T12:01:00Z')).includes('quantile="'));
 const t=state('a'.repeat(32),'rest');accept(t,point(1));assert(!metrics([t],Date.parse('2026-12-18T15:00:00Z')).includes('quantile="'));
});
