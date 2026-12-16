import { readFileSync,writeFileSync,existsSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { charts,variants } from './lib/evidence.mjs';
import { verifyExternalEvidence } from './lib/external-evidence.mjs';
const [input,dir]=process.argv.slice(2);
if (!dir || existsSync(dir)) throw Error('Use a new output folder');
if(input==='--template'){
  const rows=[];
  for(const [scenario,modes] of Object.entries(variants)){
    for(const protocol of ['rest','graphql','grpc']){
      for(let repeat=1;repeat<=(scenario==='monitoring'?5:3);repeat++){
        const order=scenario==='monitoring' && randomInt(2) ? [...modes].reverse() : modes;
        for(const variant of order) rows.push({scenario,protocol,repeat,variant,approved:false,official:false,artifacts:[],
          ...(scenario==='monitoring'?{firstMode:order[0]}:{})});
      }
    }
  }
  writeFileSync(dir,JSON.stringify(rows,null,2),{flag:'wx'});
}else{
  const rows=JSON.parse(readFileSync(input,'utf8'));
  if(new Set(rows.map(r=>JSON.stringify([r.scenario,r.controls,r.qaSha,r.backendSha,r.dataset]))).size!==1) throw Error('One scenario per report');
  const results=verifyExternalEvidence(rows,dirname(resolve(input)));
  charts(results,dir);
  writeFileSync(join(dir,'source.json'),JSON.stringify(rows,null,2));
}
