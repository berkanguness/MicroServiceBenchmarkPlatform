import { median } from './statistics.mjs';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const variants = {
  S6: ['cold','warm'], S7: ['small','medium','large'], S11: ['direct','bff'],
  S13: ['encode'], S14: ['read','write'], S15: ['low','medium','high'], S16: ['nested'],
  S8b: ['outage'], S8c: ['cancel'], monitoring: ['ON','OFF']
};
const required = {
  S6: ['cacheHits','cacheMisses'], S7: ['rows','networkBytes'], S11: ['hops'],
  S13: ['serializationMs','samples'], S14: ['rows'], S15: ['injectedMs','observedMs','toleranceMs'],
  S16: ['sqlQueries','roundTrips','rows'], S8b: ['outageSeconds','reconnectSeconds','recoverySeconds','errors'],
  S8c: ['cancelled','releasedSeconds','leakedConnections'], monitoring: ['p95Ms','successfulRps','cpuSeconds','peakMiB']
};
const hash = (s,n) => typeof s === 'string' && new RegExp('^[a-f0-9]{'+n+'}$').test(s);
export function evaluate(rows) {
  const ids = new Set(), groups = new Map(), output = [];
  assert(Array.isArray(rows) && rows.length);
  for (const r of rows) {
    const {scenario:s,variant:v,protocol:p,runId:id}=r;
    assert(Object.hasOwn(variants,s) && variants[s].includes(v) && ['rest','graphql','grpc'].includes(p));
    assert(typeof id==='string' && /^[\w.-]+$/.test(id ?? '') && !ids.has(id),'duplicate or missing ID');
    ids.add(id);
    assert(r.evidence === 'backend' && r.approved === true && r.official === true && r.approvalRef?.trim());
    assert(hash(r.qaSha,40) && hash(r.backendSha,40) && hash(r.dataset,64) && hash(r.controls,64));
    assert(r.integrity === true && r.stable === true && r.equivalent === true);
    const count = s === 'monitoring' ? 5 : 3;
    assert(Number.isInteger(r.repeat) && r.repeat >= 1 && r.repeat <= count);
    const key = [s,r.qaSha,r.backendSha,r.dataset,r.controls].join('/');
    if (!groups.has(key)) groups.set(key,new Map());
    const group = groups.get(key), slot = [p,r.repeat,v].join('/');
    assert(!group.has(slot),'duplicate trial');
    group.set(slot,r);
    const fields = [...required[s]];
    if (['S6','S7','S11','S14','S15','S16'].includes(s)) {
      fields.push('p95Ms','successfulRps','errorRate');
      assert(r.errorRate<=1 && r.successfulRps>0);
    }
    if (s==='S7') fields.push(p==='grpc'?'protobufBytes':'httpBytes');
    for (const f of fields) assert(Number.isFinite(r[f]) && r[f]>=0,f);
    if (s==='S6') assert(r.stateVerified===true && (v==='cold'?r.cacheMisses>0:r.cacheHits>0));
    if (s==='S7') assert(r.rows>0 && r.limit===r.rows && hash(r.resultHash,64) && r.networkBytes>0 && r[fields.at(-1)]>0);
    if (s==='S11') assert(r.traceId && r.hops>0 && hash(r.resultHash,64));
    if (s==='S13') assert(r.isolated===true && r.samples>0 && hash(r.inputHash,64));
    if (s==='S14') assert(r.disposable===true && r.restored===true && r.rows>0);
    if (s==='S15') assert(r.isolated===true && Math.abs(r.observedMs-r.injectedMs)<=r.toleranceMs);
    if (s==='S16') assert(r.traceId && r.rows>0 && r.roundTrips>0 && hash(r.resultHash,64));
    if (s.startsWith('S8')) {
      assert(r.isolated===true && r.ready===true && r.before===r.dataset && r.after===r.dataset && r.resultVerified===true,'S8d integrity');
      if (s==='S8b') assert(r.errors>0 && r.outageSeconds===10 && r.reconnectSeconds<=60 && r.recoverySeconds<=180);
      else assert(r.cancelled>0 && r.releasedSeconds<=5 && r.leakedConnections===0 && r.serverCancelled===true);
    }
    if (s==='monitoring') assert(r.modeVerified===true && r.p95Ms>0 && r.successfulRps>0 && r.cpuSeconds>0 && r.peakMiB>0 && r.errors===0);
    output.push({label:s+' '+p+' '+v+' #'+r.repeat,...Object.fromEntries(fields.map(f=>[f,r[f]]))});
  }
  for (const group of groups.values()) {
    const first=group.values().next().value, s=first.scenario;
    const n=s==='monitoring'?5:3;
    assert.equal(group.size,3*n*variants[s].length,'incomplete evidence block');
    for (const v of variants[s]) {
      const block=[...group.values()].filter(r=>r.variant===v);
      for (const field of ['resultHash','rows','inputHash','injectedMs']) assert(new Set(block.map(r=>r[field])).size===1,field);
    }
    if(s==='S11'){
      for(const protocol of ['rest','graphql','grpc']){
        for(let repeat=1;repeat<=n;repeat++){
          const direct=group.get(protocol+'/'+repeat+'/direct'), bff=group.get(protocol+'/'+repeat+'/bff');
          assert(direct.traceId!==bff.traceId,'Same trace cannot be both paths');
          output.push({label:protocol+' pair '+repeat,bffMinusDirectP95Ms:bff.p95Ms-direct.p95Ms});
        }
      }
    }
    if(s==='S11') assert(new Set([...group.values()].map(r=>r.resultHash)).size===1);
    if(s==='S7'||s==='S15'){
      const sizes=variants[s].map(v=>group.get('rest/1/'+v)[s==='S7'?'rows':'injectedMs']);
      assert(sizes[0]<sizes[1] && sizes[1]<sizes[2]);
    }
    if(s!=='monitoring') continue;
    const intervals=[...group.values()].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
    assert(intervals.every((r,i)=>!i || Date.parse(intervals[i-1].end)<=Date.parse(r.start)), 'Overlapping monitoring trials');
    for (const p of ['rest','graphql','grpc']) {
      const deltas=[];
      for(let i=1;i<=5;i++){
        const on=group.get(p+'/'+i+'/ON'), off=group.get(p+'/'+i+'/OFF');
        assert(['ON','OFF'].includes(on.firstMode) && on.firstMode===off.firstMode);
        const [a,b]=on.firstMode==='ON'?[on,off]:[off,on];
        assert(Date.parse(a.start)<Date.parse(a.end) && Date.parse(a.end)<=Date.parse(b.start) && Date.parse(b.start)<Date.parse(b.end));
        const row={label:p+' pair '+i};
        for(const f of required.monitoring) row[f+'Pct']=100*(on[f]-off[f])/off[f];
        deltas.push(row.p95MsPct);
        output.push(row);
      }
      const medianDelta=median(deltas);
      output.push({label:p+' median '+(medianDelta<=3?'within proposal':'above proposal'),p95MsPct:medianDelta});
    }
  }
  return output;
}

export function charts(rows,dir){
  mkdirSync(dir,{recursive:true});
  const table=['|Run|Metric|Value|','|---|---|---:|'];
  const clean=s=>String(s).replace(/[^a-zA-Z0-9 #_.:/+-]/g,' ');
  for(const key of new Set(rows.flatMap(Object.keys))){
    if(!/^[a-zA-Z][a-zA-Z0-9]*$/.test(key)) continue;
    const title = ({
      cpuSecondsPerSuccess: 'Estimated CPU core-s / success',
      memoryMiBSecondsPerSuccess: 'Estimated RAM MiB-s / success',
      networkBytesPerSuccess: 'Estimated Docker RX+TX bytes / success (not payload)',
      successfulOpsPerCpuSecond: 'Estimated successes / CPU core-s',
    })[key] ?? key;
    const data=rows.filter(r=>Number.isFinite(r[key]));
    if(!data.length) continue;
    const scale=Math.max(...data.map(r=>Math.abs(r[key]))) || 1;
    const bars=data.map((r,i)=>{
      const x=520, w=230*Math.abs(r[key])/scale, y=36+i*24;
      table.push('|'+clean(r.label)+'|'+title+'|'+r[key]+'|');
      return '<text x="5" y="'+(y+13)+'">'+clean(r.label)+'</text><rect x="'+(r[key]<0?x-w:x)+'" y="'+y+'" width="'+w+'" height="15" fill="#197d89"/><text x="760" y="'+(y+13)+'">'+Number(r[key].toPrecision(6))+'</text>';
    });
    writeFileSync(join(dir,key+'.svg'),'<svg xmlns="http://www.w3.org/2000/svg" width="940" height="'+(50+24*data.length)+'" font-family="sans-serif" font-size="12"><rect width="100%" height="100%" fill="white"/><text x="5" y="20">'+title+'</text>'+bars.join('')+'</svg>');
  }
  writeFileSync(join(dir,'metrics.md'),table.join('\n')+'\n');
}
