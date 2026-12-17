import {readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const base=fileURLToPath(new URL('../k6/results/',import.meta.url));
const id=process.argv[2] || readdirSync(base).filter(f=>f.startsWith('ui-review-') && existsSync(join(base,f,'result.json'))).sort().at(-1)?.slice(10);
if(!/^[A-Za-z0-9_-]+$/.test(id||''))throw Error('UI run ID missing');
const dir=join(base,'ui-review-'+id);
const read=name=>JSON.parse(readFileSync(join(dir,name),'utf8'));
const data=read('result.json');
const walk=s=>[...(s.specs||[]),...(s.suites||[]).flatMap(walk)];
const ids=Array.from({length:10},(_,i)=>'T'+String(i+1).padStart(2,'0')).concat('negative');
const rows=data.suites.flatMap(walk).map(spec=>{
  const key=spec.title.match(/^T\d+/)?.[0] || (spec.title.startsWith('Negatif kontrol')?'negative':'unknown');
  const file=key+'.diagnostics.json';
  const events=existsSync(join(dir,file))?read(file):null;
  const test=spec.tests[0], run=test?.results?.at(-1);
  const valid=events?.id===key && events.errors?.length===0 && Array.isArray(events.console) && Array.isArray(events.network);
  const status=run?.status==='passed' && test.expectedStatus==='passed' && valid?'passed':
    run?.status==='failed'||run?.status==='timedOut'?'failed':'unverified';
  return {key,status,ms:run?.duration,console:events?.console?.length,network:events?.network?.length,errors:events?.errors?.length};
});
const complete=rows.length===ids.length && ids.every(k=>rows.filter(r=>r.key===k).length===1) && !data.errors?.length;
const summary={id,complete,passed:rows.filter(r=>r.status==='passed').length,failed:rows.filter(r=>r.status==='failed').map(r=>r.key),unverified:rows.filter(r=>r.status==='unverified').map(r=>r.key),rows};
writeFileSync(join(dir,'ui-summary.json'),JSON.stringify(summary,null,2));
writeFileSync(join(dir,'ui.csv'),['test,status,ms,console,network,errors',...rows.map(r=>Object.values(r).join(','))].join('\r\n'));
writeFileSync(join(dir,'ui.md'),['# UI kabulü • '+id,'','Bu süreler tarayıcı testine aittir. Protokol karşılaştırmasında kullanılmaz.','','|Test|Durum|ms|Konsol|Ağ|Hata|','|---|---|---|---|---|---|',...rows.map(r=>'|'+Object.values(r).join('|')+'|')].join('\n'));
console.log(JSON.stringify(summary));
if(!complete||summary.passed!==ids.length)process.exitCode=1;
