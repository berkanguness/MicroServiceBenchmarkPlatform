// Display-only observer of existing k6 JSON output. Official verdicts remain with report.mjs.
export function percentile(values,p) {
    if(!values.length)return null;
    const a=[...values].sort((x,y)=>x-y),pos=(a.length-1)*p,lo=Math.floor(pos),hi=Math.ceil(pos);
    return a[lo]+(a[hi]-a[lo])*(pos-lo);
}
export function state(id,protocol){return {id,protocol,scenario:null,profile:null,latencies:[],successes:0,operations:0,first:null,last:null,invalid:false,phase:'all'};}
export function accept(s,row) {
    if(row?.type!=='Point'||!row.data||!['qa_operation_ms','qa_successes','qa_operations'].includes(row.metric))return;
    const {value,time,tags}=row.data;
    if(tags?.run_id!==s.id||tags?.protocol!==s.protocol||!Number.isFinite(value)||value<0||!Number.isFinite(Date.parse(time))){s.invalid=true;return;}
    if(s.scenario&&s.scenario!==tags.workload){s.invalid=true;return;}
    s.scenario=tags.workload;s.profile=tags.profile;
    // S8 is phase-based: a whole-run p95 is deliberately not emitted.
    if(s.scenario==='S8')return;
    if(!['S1','S2','S2b','S3','S5','S9','S10'].includes(s.scenario)){s.invalid=true;return;}
    if(row.metric==='qa_operation_ms'){
        if(s.latencies.length>=2000000){s.invalid=true;return;}
        s.latencies.push(value);
    }
    if(['qa_successes','qa_operations'].includes(row.metric)&&!Number.isSafeInteger(value)){s.invalid=true;return;}
    if(row.metric==='qa_successes')s.successes+=value;
    if(row.metric==='qa_operations')s.operations+=value;
    const t=Date.parse(time);s.first=s.first===null?t:Math.min(s.first,t);s.last=s.last===null?t:Math.max(s.last,t);
}
export function metrics(states,now=Date.now()) {
    const lines=['# HELP ym491_k6_live_quantile_ms Cumulative in-progress QA latency quantiles; not a benchmark verdict.',
        '# TYPE ym491_k6_live_quantile_ms gauge',
        '# TYPE ym491_k6_live_successes gauge','# TYPE ym491_k6_live_operations gauge',
        '# TYPE ym491_k6_live_last_sample_seconds gauge','# TYPE ym491_k6_live_complete gauge'];
    for(const s of states){
        if(s.invalid||s.scenario==='S8'||!s.latencies.length||s.last===null||now-s.last>3600000)continue;
        const escape=v=>String(v).replaceAll('\\','\\\\').replaceAll('"','\\"').replaceAll('\n','\\n');
        const labels='run_id="'+escape(s.id)+'",protocol="'+s.protocol+'",scenario="'+escape(s.scenario)+'",profile="'+escape(s.profile)+'"';
        for(const q of [0.95,0.99])lines.push('ym491_k6_live_quantile_ms{'+labels+',quantile="'+q+'"} '+percentile(s.latencies,q));
        lines.push('ym491_k6_live_successes{'+labels+'} '+s.successes,'ym491_k6_live_operations{'+labels+'} '+s.operations,
            'ym491_k6_live_last_sample_seconds{'+labels+'} '+s.last/1000,'ym491_k6_live_complete{'+labels+'} '+(s.complete?1:0));
    }
    return lines.join('\n')+'\n';
}
