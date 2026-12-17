import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { checkPreparation } from './lib/readiness.mjs';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('./results/', import.meta.url));
const [destination, backendSha, dataset, ...ids] = process.argv.slice(2);
assert(/^[a-f0-9]{40}$/.test(backendSha) && /^[a-f0-9]{64}$/.test(dataset));
const fingerprint = checkPreparation(root, ids, {backendSha, dataset});
const rows = ['all','rest','graphql','grpc'].map((protocol, i) => {
  const dir = join(root, ids[i] + (i ? '-load-' : '-smoke-') + protocol);
  const read = name => JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'));
  const summary = read('summary');
  if (!i) {
    const {passes, fails} = summary.data.metrics.checks.values;
    return ['Smoke','kontrol',passes,passes + fails];
  }
  const {config, successfulOperations, totalOperations} = summary;
  assert(config.warmup === 2 && config.seconds === 10 && (summary.droppedIterations == null || summary.droppedIterations === 0));
  const samples = read('resource-monitor');
  assert(samples.some(s => s.phase === 'load') && samples.length >= 4);
  return [protocol,'işlem',successfulOperations,totalOperations];
});
mkdirSync(destination,{recursive:true});
const save = (name, body) => writeFileSync(join(destination,name),body,{flag:'wx'});
save('hazirlik.csv', '\uFEFFad;birim;basarili;toplam;resmi\r\n'+rows.map(r=>r.join(';')+';false').join('\r\n'));
save('hazirlik.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="258" font-family="Arial" fill="#173854"><rect width="100%" height="100%" fill="white"/><text x="20" y="30" font-size="18">Yerel hazırlık • başarı oranı</text>'+
  rows.map(([name,unit,ok,n],i)=>'<g transform="translate(20 '+(56+i*40)+')"><text y="15">'+name+'</text><rect x="95" width="'+(285*ok/n)+'" height="18" fill="#00786c"/><text x="400" y="15">'+ok+'/'+n+' '+unit+'</text></g>').join('')+
  '<text x="20" y="238" font-size="14">1 VU • 2 sn ısınma • 10 sn ölçüm • Resmî benchmark değildir.</text></svg>');
save('hazirlik.md', ['# Yerel doğrulama', '', 'Backend '+backendSha, 'Veri '+dataset, 'Kanıt '+fingerprint,'',
  '|Ad|Birim|Başarılı|Toplam|','|---|---|---:|---:|',...rows.map(r=>'|'+r.join('|')+'|'),'',
  'Smoke satırı sözleşme kontrollerini sayar. Diğer satırlar bir kullanıcıyla S1 için 2 saniye ısınma sonrası 10 saniyelik tek gözlemdir. İşlem adetleri bağımsız tekrar değildir. Örnekler protokol üstünlüğü, kapasite veya anlamlı fark göstermez. Resmî karşılaştırma için eş koşullarda en az üç tekrar gerekir.'].join('\n'));
console.log(JSON.stringify(rows));
