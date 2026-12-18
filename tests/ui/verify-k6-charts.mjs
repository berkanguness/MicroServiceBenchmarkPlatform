// Read-only UI replay of a real, validated pilot. This never starts another load.
import { chromium } from '@playwright/test';
import http from 'node:http';import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join,extname,sep} from 'node:path';import {fileURLToPath} from 'node:url';
import {pilotResult} from '../k6/web-runner.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const id=process.argv[2];if(!/^[a-f0-9]{32}$/.test(id??''))throw Error('Exact real pilot ID required');
const selfCheck=process.argv.includes('--synthetic-self-check');
const sourceRun=JSON.parse(readFileSync(join(root,'tests/k6/results',id+'-load-rest','run.json'),'utf8').replace(/^\uFEFF/,''));
if(Boolean(sourceRun.synthetic)!==selfCheck)throw Error('Synthetic fixture and live acceptance modes must stay separate');
const row=pilotResult(join(root,'tests/k6'),id,'rest',1,30);
if(!Number.isFinite(row.p95Ms)||!Number.isFinite(row.rps))throw Error('Real pilot chart metrics unavailable');
const dist=resolve(root,'frontend/dist'),out=resolve(root,'tests/k6/results','k6-chart-'+id);mkdirSync(out,{recursive:true});
const job={id,state:'completed',mode:'pilot',runs:[row],message:'Read-only replay of validated pilot'};
const server=http.createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:5180'){res.writeHead(403);return res.end();}
 if(req.method==='GET'&&req.url==='/api/qa-runner/status'){
  res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
  return res.end(JSON.stringify({token:'read-only-replay',official:false,labels:[],job}));
 }
 if(req.method!=='GET'||req.url.startsWith('/api/')){res.writeHead(403);return res.end();}
 const path=new URL(req.url,'http://127.0.0.1:5180').pathname;
 const file=resolve(dist,path==='/'?'index.html':'.'+path);
 if(!file.startsWith(dist+sep)){res.writeHead(403);return res.end();}
 try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(file)]??'application/octet-stream');res.end(readFileSync(file));}
 catch{res.writeHead(404);res.end();}
});
await new Promise((ok,no)=>{server.once('error',no);server.listen(5180,'127.0.0.1',ok);});
let browser;
try{
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||[
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
 ].find(existsSync);
 if(!executablePath)throw Error('Installed Chrome/Edge required for chart acceptance');
 browser=await chromium.launch({executablePath,headless:true});
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:5180');
 await page.locator('aside li').filter({hasText:'Performans Testi'}).first().click();
 for(const [name,value] of [['k6 p95 Yanıt Süresi (ms)',row.p95Ms],['k6 Saniyede Başarılı İstek Sayısı',row.rps]]){
  const chart=page.getByRole('img',{name,exact:true});await chart.waitFor({state:'visible'});
  if(!(await chart.innerText()).includes(value.toFixed(2)))throw Error('Chart differs from real pilot summary: '+name);
 }
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  const fits=await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth);
  if(!fits)throw Error('K6 result charts overflow at '+viewport.width);
  await page.getByRole('heading',{name:'Gerçek k6 deneyleri'}).scrollIntoViewIfNeeded();
  await page.screenshot({path:join(out,'charts-'+viewport.width+'.png'),fullPage:true});
 }
 if(errors.length)throw Error('Unexpected browser errors: '+errors.join(';'));
 writeFileSync(join(out,'acceptance.json'),JSON.stringify({passed:true,kind:selfCheck?'synthetic-chart-self-check':'read-only-replay-of-real-pilot',runId:id,p95Ms:row.p95Ms,rps:row.rps,viewports:[1440,390],loadStarted:false},null,2));
 console.log(selfCheck?'SYNTHETIC CHART SELF-CHECK PASSED; no real pilot claimed.':'K6 chart acceptance passed: actual pilot p95/RPS, desktop/mobile, read-only replay.');
}finally{await browser?.close();server.closeAllConnections();await new Promise(ok=>server.close(ok));}
