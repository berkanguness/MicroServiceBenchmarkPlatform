// Read-only UI replay of a real, validated pilot. This never starts another load.
import { chromium } from '@playwright/test';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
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
let browser;
try{
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||[
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
 ].find(existsSync);
 if(!executablePath)throw Error('Installed Chrome/Edge required for chart acceptance');
 browser=await chromium.launch({executablePath,headless:true});
 const page=await browser.newPage(),errors=[];
 // Fulfill a local origin inside this isolated page. No real port or running runner is taken over.
 await page.route('http://127.0.0.1:5180/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(req.method()==='GET'&&path==='/api/qa-runner/status')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({token:'read-only-replay',official:false,labels:[],job})});
  if(req.method()!=='GET'||path.startsWith('/api/'))return route.fulfill({status:403,body:'Read-only replay'});
  const file=resolve(dist,path==='/'?'index.html':'.'+path);
  if(!file.startsWith(dist+sep))return route.fulfill({status:403,body:''});
  try{return await route.fulfill({status:200,contentType:({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(file)]??'application/octet-stream',body:readFileSync(file)});}
  catch{return route.fulfill({status:404,body:''});}
 });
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
}finally{await browser?.close();}
