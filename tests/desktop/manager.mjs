import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,appendFileSync,readdirSync,mkdirSync,renameSync,statSync} from 'node:fs';
import {join,dirname,basename} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {homedir} from 'node:os';
const home=dirname(fileURLToPath(import.meta.url)), local=(...p)=>join(home,...p);
const read=p=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const save=(p,v)=>{const t=p+'.'+randomUUID();writeFileSync(t,JSON.stringify(v,null,2));renameSync(t,p)};
const cfg=read(local('config/local.json')), repo=cfg.repo, root=join(repo,'tests/k6'), results=join(root,'results');
const stamp=()=>new Date().toISOString().replace(/[:.]/g,'-');
const logName='logs/'+stamp()+'.txt', state=local('state/status.json');
const status=existsSync(state)?read(state):{};
const log=s=>{console.log(s);appendFileSync(local(logName),new Date().toISOString()+' '+s+'\r\n')};
function ensure(ok,msg){if(!ok)throw new Error(msg)}
function run(label,exe,args,allowed=[0],cwd=repo,env={},timeout=90000){
 const t=Date.now();log('Başladı • '+label);
 const p=spawnSync(exe,args,{cwd,encoding:'utf8',windowsHide:true,timeout,maxBuffer:12*1024*1024,env:{...process.env,GIT_TERMINAL_PROMPT:'0',...env}});
 if(label.startsWith('Derleme ')&&p.status!==0)log((p.stderr||'').split('\n').filter(l=>/ERROR|failed to solve/.test(l)).slice(-2).join(' ').replace(/https?:\S+/g,'[URL]').replace(/[\w-]{32,}/g,'[id]').slice(0,300));
 const code=p.status??p.error?.code??'kesildi';
 log(label+' • çıkış '+code+' • '+((Date.now()-t)/1000).toFixed(1)+' sn');
 if(!allowed.includes(code)){
   const reason=['no-stable-window','Recovery failed','not ready','Dirty checkout','Missing experiment controls','Approval or QA SHA missing','Shakedown approval missing','Explicit selection required','EADDRINUSE','ECONNREFUSED','Could not resolve host','permission denied','out of memory','port is already allocated','Connection refused','EEXIST'].find(x=>((p.stderr||'')+(p.stdout||'')).includes(x));
   throw Error(label+' başarısız ('+code+') '+(reason||''));
 }
 return p.stdout.trim();
}
const git=(...args)=>run('Git '+args[0],'git',args);
const docker=(...args)=>run('Docker '+args[0],'docker',args);
const node=(name,args,allowed=[0],timeout=90000)=>run(name,process.execPath,args,allowed,root,{QA_K6:k6},timeout);
const ps=(name,cmd)=>run(name,'powershell.exe',['-NoProfile','-NonInteractive','-Command',cmd]);
const approval=join(results,'approval.json');
const action=Number(process.argv[2]), confirm=process.argv[3], label=process.argv[4];
let main,qa,remote,k6,health,ram,services,plan,stable;
function identity(){
 ensure(git('branch','--show-current')===cfg.branch && cfg.branch==='azra/qa-final-acceptance','Yanlış QA dalı');
 ensure(/github\.com[:/]berkanguness\/MicroServiceBenchmarkPlatform(?:\.git)?$/i.test(git('remote','get-url','origin')),'GitHub kaynağı uyuşmuyor');
 qa=git('rev-parse','HEAD');main=git('rev-parse','origin/main');remote=git('rev-parse','origin/'+cfg.branch);
 log('QA '+qa+' • main '+main+' • uzak QA '+remote);
}
function clean(){ensure(qa===remote && !git('status','--porcelain'),'QA değişikliği veya sürüm farkı var. Önce inceleyin.')}
function sync(){
 git('fetch','origin','main',cfg.branch);identity();clean();
 status.sync=new Date().toISOString();
}
function tools(){
 const base=join(homedir(),'.copilot/tools/k6');
 k6=existsSync(base)?readdirSync(base).sort().reverse().map(v=>join(base,v,'k6.exe')).find(existsSync):null;
 k6 ||= 'k6.exe';
 log('Node '+process.version+' • '+run('k6',k6,['version']).split('\n')[0].slice(0,60));
 run('npm','where.exe',['npm.cmd']);run('PowerShell 7','pwsh',['-NoProfile','-Version']);
 for(const file of ['campaign.mjs','evidence.mjs','report.mjs','run.ps1','run-final-suite.ps1','resource-guard.psm1','verify-deployment.mjs'])ensure(existsSync(join(root,file)),file+' eksik');
}
function resources(){
 const x=JSON.parse(ps('RAM, CPU, paging ve mevcut koruma',String.raw`
 $ErrorActionPreference='Stop'
 Import-Module ./tests/k6/resource-guard.psm1
 $s=@(1..3|ForEach-Object{
 $m=Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory
 $c=Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'"
 [pscustomobject]@{availableMiB=$m.AvailableMBytes;outPages=$m.PagesOutputPersec;commit=$m.PercentCommittedBytesInUse;pagesPerSec=$m.PagesPersec;hostCpuPercent=$c.PercentProcessorTime}
 if($_ -lt 3){Start-Sleep 1}})
 @{stable=(Test-ResourceStabilityWindow -Samples $s);samples=$s}|ConvertTo-Json -Depth 4`));
 stable=x.stable;ram=x.samples.map(s=>s.availableMiB+' MiB / %'+s.hostCpuPercent+' / '+s.pagesPerSec).join(' • ');
 log('RAM / CPU / sayfa/sn '+ram);return x.samples;
}
function context(){
 ensure(!process.env.DOCKER_HOST && !process.env.DOCKER_CONTEXT && docker('context','inspect','--format','{{.Endpoints.docker.Host}}').startsWith('npipe://'),'Yerel Docker Desktop bağlamı gerekli');
 docker('compose','version');
 services=docker('ps','-a','--filter','label=com.docker.compose.project=ym491local','--format','{{.Names}} {{.Status}}');
 log(services||'Yerel servis yok');
}
function verify(bff=false){
 health=JSON.parse(node('Yerel SHA, veri, servis ve telemetri',['verify-deployment.mjs',...(bff?['--bff']:[])],[0,2]));
 status.deployment={at:health.checkedAt,sha:health.actual,issues:health.issues};
 log('Çalışan '+(health.actual||'bilinmiyor')+' • '+(health.issues.join(', ')||'geçti'));
 ensure(health.readyForSmoke && (!bff||health.bffVerified),'Yerel doğrulama • '+health.issues.join(', '));
}
function dry(){
 plan={};
 for(const [tier,count] of [['core',48],['recommended',156],['full',156]]){
 const p=JSON.parse(node(tier+' plan',['campaign.mjs',tier,'all']));
 ensure(p.direct===count,'Manifest değişti. Sayıları inceleyin.');plan[tier]=p.direct;
 }
 log('Doğrudan satırlar '+JSON.stringify(plan));
}
function tests(){
 const files=readdirSync(join(root,'unit')).filter(f=>f.endsWith('.test.mjs')).map(f=>'unit/'+f);
 const out=node('Seri regresyon',['--test','--test-concurrency=1',...files],[0],240000);
 const count=out.match(/pass\s+(\d+)/)?.[1];ensure(+count>0,'Test sayısı okunamadı');
 log(count+' test geçti');
 for(const shell of ['powershell.exe','pwsh'])run(shell+' plan',shell,['-NoProfile','-File','tests/k6/run-final-suite.ps1','-AsJson']);
 for(const f of ['campaign.mjs','report.mjs','verify-deployment.mjs','evidence.mjs'])node(f,['--check',f]);
 git('diff','--check');dry();status.tests={qa,count,at:new Date().toISOString()};
}

function settle(stage,build=false){
 for(let i=0;i<18;i++){
  const points=resources();
  const guest=Number(run('WSL MiB','wsl.exe',['-d','docker-desktop','-e','free','-m']).match(/Mem:.*?(\d+)\s*$/m)?.[1]);
  const target=build&&guest>=2048?512:768;
  const noWritePressure=build&&guest>2048&&points.every(p=>p.outPages===0&&p.commit>0&&p.commit<70&&p.availableMiB>=640&&p.pagesPerSec<8000);
  if(noWritePressure)log('Yalnız derleme • üç örnekte sayfa çıkışı yok, commit < %70');
  const safe=p=>p.availableMiB>=target&&(p.pagesPerSec<1000||noWritePressure)&&p.hostCpuPercent<90;
  log(stage+' • WSL '+guest+' MiB • Windows hedef '+target+' MiB');
  if(guest>=(build?1400:900) && safe(points.at(-1)) && points.filter(safe).length>=2 && points.every(p=>p.availableMiB>=384))return;
  if(i===0||i===4)log(run('Kaynaklar önce/sonra','powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',local('build-resources.ps1'),'-Target','900']));
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,4000);
 }
 throw Error('Kalıcı kaynak baskısı '+stage);
}
function setup(apply){
 clean();ensure(cfg.project==='ym491local','Proje adı uyuşmuyor');
 const dot=join(cfg.source,'.env');
 ensure(existsSync(dot)&&!process.env.LAB_DB_PASSWORD&&!process.env.GRAFANA_ADMIN_PASSWORD,'Yerel .env dosyasını ve çakışan ortam değişkenlerini kontrol edin');
 const prev=docker('inspect','--format','{{index .Config.Labels "com.docker.compose.project.config_files"}}','lab-result-service').split(',');
 ensure(prev.every(f=>existsSync(f)),'Önceki Compose dosyası bulunamadı');
 ensure(docker('inspect','--format','{{range .Mounts}}{{.Name}}{{end}}','lab-postgres')==='ym491local_lab-pgdata','PostgreSQL volume farklı');
 const folder=join(process.env.LOCALAPPDATA,'YM491',main+'-'+(apply?randomUUID().slice(0,8):'preview'));mkdirSync(folder,{recursive:true});
 const archive=join(folder,'build.tar');
 if(!existsSync(archive))git('archive','-o',archive,main,'docker-compose.yml','services','pom.xml','monitoring','.dockerignore','frontend','tests/k6');
 run('Yalıtılmış derleme girdileri','tar.exe',['-xf',archive,'-C',folder]);
 const override=join(folder,'local.yml');
 const base=readFileSync(join(cfg.source,'docker-compose.override.yml'),'utf8');
 ensure(/GIT_SHA: *"[a-f0-9]{40}"/.test(base)&&base.includes('APP_DATASET_VERIFY_MODE: full'),'Önceki limitler veya tam veri kontrolü bulunamadı');
 const updated=base.replace(/GIT_SHA: *"[a-f0-9]{40}"/,'GIT_SHA: "'+main+'"');
 const patientBlock='\n  patient-service:\n    cpus: 1\n    mem_limit: 512m\n    environment:\n      JAVA_TOOL_OPTIONS: "-XX:+UseG1GC -Xmx256m"\n';
 writeFileSync(override, /^  patient-service:\s*$/m.test(updated) ? updated : updated+patientBlock);
 const args=['compose','--project-name',cfg.project,'--env-file',dot,'-f',join(folder,'docker-compose.yml'),'-f',override];
 const ownership=join(cfg.source,'ownership.yml');
 if(existsSync(ownership))args.push('-f',ownership);
 const model=JSON.parse(docker(...args,'config','--format','json'));
 const names=['postgres','grafana','prometheus','cadvisor','patient-service','lab-result-service','frontend'];
 ensure(Object.keys(model.services).length===names.length&&names.every(n=>model.services[n]?.ports?.every(p=>p.host_ip==='127.0.0.1'))&&model.services['lab-result-service'].build.args.GIT_SHA===main,'Compose servis, port veya SHA uyuşmazlığı');
 const profile=JSON.parse(docker(...args,'--profile','k6','config','--format','json'));
 ensure(profile.services.k6?.profiles?.includes('k6')&&!model.services.k6,'k6 yalnız isteğe bağlı profil olmalı');
 log('Yedi servis ve localhost port planı geçerli. PostgreSQL olduğu gibi kalacak.');
 if(!apply)return;
 if(services.includes('patient-service Up')){
  const current=JSON.parse(node('Mevcut çekirdek servisler',['verify-deployment.mjs','--bff'],[0,2]));
  if(current.readyForSmoke&&current.bffVerified&&services.includes("lab-frontend Up")&&docker("inspect","--format","{{.State.Health.Status}}","lab-frontend")==="healthy"){status.deployment={at:current.checkedAt,sha:current.actual,issues:[]};log('Kurulum zaten güncel');return}
 }
 ensure(!status.active,'Önce etkin deney kaydını inceleyin');
 ps('Çalışan k6 denetimi',"if(Get-Process k6 -ErrorAction SilentlyContinue){exit 2}else{exit 0}");

 ensure(!existsSync(join(results,'campaign.lock')),'Kampanya kilidi var');
 const snap=local('state','rollback-'+stamp()+'.txt');
 const old=docker('ps','-a','--filter','label=com.docker.compose.project=ym491local','--format','{{.Names}} {{.Image}} {{.ID}}');
 const tags=[];
 for(const service of ['prometheus','grafana','cadvisor']){
 const oldId=docker('inspect','--format','{{.Image}}','lab-'+service);
 ensure(oldId===docker('image','inspect','--format','{{.Id}}',model.services[service].image),'İzleme imajı değişti. Geri dönüş için önce sürümleri inceleyin.');
 }
 for(const name of ['lab-result-service','patient-service']){
 if(!old.split('\n').some(l=>l.startsWith(name+' ')))continue;
 const id=docker('inspect','--format','{{.Image}}',name);
 const image=docker('inspect','--format','{{.Config.Image}}',name);
 ensure(image==='ym491local-'+name,'Özel imaj etiketi için elle inceleme gerekli');
 tags.push('docker tag '+id+' '+image);
 }
 writeFileSync(snap,old+'\r\n'+services+'\r\nÖnce aktif deney olmadığını kontrol edin. Önceki etiketleri geri yükleyin.\r\n'+tags.join('\r\n')+
 (tags.length===1?'\r\ndocker stop patient-service':'')+'\r\ndocker compose -p ym491local --env-file "'+dot+'" '+prev.map(f=>'-f "'+f+'"').join(' ')+' up -d --no-build --no-deps lab-result-service prometheus grafana cadvisor'+(tags.length===2?' patient-service':'')+'\r\n');
 log('Geri dönüş • state/'+basename(snap));
 for(const service of ['lab-result-service','patient-service','frontend']){
 const cache=local('state/build-images.json'), built=existsSync(cache)?read(cache):{};
 const imageId=()=>docker('image','ls','--no-trunc','--format','{{.ID}}','ym491local-'+service+':latest');
 if(built[service]?.sha===main&&built[service].id&&built[service].id===imageId()){log(service+' doğrulanmış yerel derleme korundu');continue}
 settle(service,true);
 if(service==='frontend'){
 run('Derleme frontend','docker',[...args,'build',service],[0],folder,{COMPOSE_PARALLEL_LIMIT:'1'},1800000);
 built[service]={sha:main,id:imageId()};save(cache,built);continue;
 }
 const df=join(folder,model.services[service].build.dockerfile);
 const limited=df+'.qa';
 writeFileSync(limited,readFileSync(df,'utf8').replace('RUN chmod','ENV MAVEN_OPTS="-Xmx384m -XX:ActiveProcessorCount=1"\nRUN chmod'));
 const limits=join(folder,service+'.yml');
 writeFileSync(limits,'services:\n  '+service+':\n    build:\n      dockerfile: '+model.services[service].build.dockerfile+'.qa\n');
 run('Derleme '+service,'docker',[...args,'-f',limits,'build',service],[0],folder,{COMPOSE_PARALLEL_LIMIT:'1'},1800000);
 built[service]={sha:main,id:imageId()};save(cache,built);
 }
 settle('Başlatma',true);
 docker('start','lab-postgres');
 ensure(docker('inspect','--format','{{range .Mounts}}{{.Name}}{{end}}','lab-postgres')==='ym491local_lab-pgdata','Volume uyuşmuyor');
 for(let i=0;i<40&&docker('inspect','--format','{{.State.Health.Status}}','lab-postgres')!=='healthy';i++)Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);
 ensure(docker('inspect','--format','{{.State.Health.Status}}','lab-postgres')==='healthy','PostgreSQL hazır değil');
 run('Yerel güncelleme','docker',[...args,'up','-d','--no-build','--no-deps','--pull','never','--wait','--wait-timeout','180','lab-result-service','patient-service','prometheus','grafana','cadvisor','frontend'],[0],folder,{},300000);
 context();
 for(let i=0;i<10;i++){
  try{verify(true);return}catch(e){if(i===9)throw e}
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,5000);
 }
}
const fingerprint=()=>createHash('sha256').update(readFileSync(approval)).digest('hex');
function noParallel(){
 ensure(!status.active&&!existsSync(join(results,'campaign.lock')),'Bekleyen kampanya var');
 ps('Deney ayrımı',"if(Get-Process k6 -ErrorAction SilentlyContinue){exit 2}");
}
function guardedWindow(){
 for(let i=0;i<8;i++){
  resources();if(stable)return;
  if(i===0||i===4)log(run('Kaynaklar önce/sonra','powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',local('build-resources.ps1'),'-Target','900']));
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,4000);
 }
 throw Error('Kaynak koruması kararlı pencere bulamadı');
}
function localCheck(){
 ensure(!docker('ps','-q','--filter','name=^/ym491-ui-readonly$'),'Önce açık UI oturumunu kontrol edin');
 noParallel();verify(true);
 const key=JSON.stringify([main,health.dataset,health.inventory,qa]);
 const old=status.localCheck;
 if(old&&old.key!==key&&Object.keys(old.ids).length===4){
  const [backend,dataset,inventory,previous]=JSON.parse(old.key);
  if(main===backend&&dataset===health.dataset&&JSON.stringify(inventory)===JSON.stringify(health.inventory)&&/^[a-f0-9]{40}$/.test(previous)&&
     !git('diff','--name-only',previous,'--','tests/k6','services/CommonProto',':(exclude)tests/k6/local-readiness-report.mjs')){
    log('Aynı k6 araçları ve ortam ile tamamlanan yerel seri korundu. Önceki QA SHA raporda kalır.');
    return;
  }
 }
 const progress=old?.key===key?old:{key,ids:{}};
 status.localCheck=progress;
 for(const protocol of ['all','rest','graphql','grpc']){
  const mode=protocol==='all'?'smoke':'load';
  const valid=id=>{
   const folder=join(results,id+'-'+mode+'-'+protocol);
   const run=read(join(folder,'run.json')),summary=read(join(folder,'summary.json'));
   if(run.runId!==id||run.exitCode!==0||run.safetyStop||run.recoveryAlert||summary.evidence!=='backend')return false;
   if(mode==='smoke'){
    const checks=summary.data.metrics.checks.values;
    return checks.passes>=44&&checks.fails===0&&checks.rate===1;
   }
   return summary.config.official===false&&summary.config.vus===1&&summary.gitSha===main&&summary.datasetChecksum===health.dataset&&summary.status==='completed'&&summary.thresholdsPassed===true&&summary.successfulOperations>0&&summary.successfulOperations===summary.totalOperations&&summary.incompleteOperations===0;
  };
  if(progress.ids[protocol]&&valid(progress.ids[protocol])){log(protocol+' önceki doğrulama korundu');continue}
  let id;
  for(let attempt=0;attempt<2;attempt++){
  guardedWindow();
  id=randomUUID().replaceAll('-','');
  try{run('Yerel '+protocol,'pwsh',['-NoProfile','-File','run.ps1','-Mode',mode,'-Protocol',protocol,'-TrialId',id,'-K6',k6],[0],root,{PROFILE:'shakedown',WORKLOAD:'S1',WARMUP_SECONDS:'2',DURATION_SECONDS:'10',THINK_TIME_SECONDS:'0.25',VUS:'1',REQUEST_TIMEOUT:'5s'},0);
   break;
  }catch(error){
   const meta=join(results,id+'-'+mode+'-'+protocol,'run.json');
   if(!existsSync(meta))throw error;
   const m=read(meta), reason=m.recoveryAlert?.code||m.safetyStop?.code;
   if(attempt||!['sustained-paging','host-memory-low','no-stable-window','unstable-recovery'].includes(reason))throw error;
   log('Geçersiz yerel deneme '+id+' • '+reason+' • yalnız bu adım tekrar edilecek');
   verify(false);ensure(key===JSON.stringify([main,health.dataset,health.inventory,qa]),'Ortam değişti');
  }
  }
  ensure(valid(id),'Eksik yerel kanıt '+protocol);
  verify(false);ensure(key===JSON.stringify([main,health.dataset,health.inventory,qa]),'Ortam değişti');
  progress.ids[protocol]=id;save(state,status);
 }
}
function withUiService(work){
 const name='ym491-ui-readonly';
 const files=docker('inspect','--format','{{index .Config.Labels "com.docker.compose.project.config_files"}}','lab-result-service').split(',');
 const args=['compose','-p','ym491local','--env-file',join(cfg.source,'.env'),...files.flatMap(file=>['-f',file])];
 const image=docker('inspect','--format','{{.Image}}','lab-result-service');
 ensure(image===docker('image','inspect','--format','{{.Id}}','ym491local-lab-result-service:latest'),'UI imajı farklı');
 const marker=local('state/ui-service.json');
 if(existsSync(marker)){
  const prior=read(marker);
  const stale=docker('ps','-aq','--no-trunc','--filter','name=^/'+name+'$');
  if(stale&&prior.id===stale)docker('stop',stale);
 }
 const id=docker(...args,'run','--no-deps','--rm','-d','--name',name,'--pull','never',
  '-p','127.0.0.1:18080:8080','-e','SPRING_PROFILES_ACTIVE=default','-e','SPRING_FLYWAY_ENABLED=false',
  '-e','APP_SEED_ENABLED=false','-e','SPRING_DATASOURCE_URL=jdbc:postgresql://postgres:5432/labdb?options=-c%20default_transaction_read_only%3Don',
  '-e','APP_CORS_ALLOWED_ORIGINS=http://127.0.0.1:4173','-e','JAVA_TOOL_OPTIONS=-Xmx384m -XX:ActiveProcessorCount=2','lab-result-service');
 ensure(/^[a-f0-9]{64}$/.test(id),'Geçici servis kimliği okunamadı');
 try{
  save(marker,{id});
  for(let i=0;i<36;i++){
   if(docker('inspect','--format','{{.State.Health.Status}}',id)==='healthy'){
    const headers=run('UI CORS','curl.exe',['--noproxy','*','--max-time','6','-fsS','-D','-','-o','NUL','-H','Origin: http://127.0.0.1:4173','http://127.0.0.1:18080/api/v1/patients/1/summary']);
    ensure(/^Access-Control-Allow-Origin: http:\/\/127\.0\.0\.1:4173\s*$/im.test(headers),'UI CORS eksik');
    return work();
   }
   Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,2500);
  }
  throw Error('UI servisi hazır değil');
 }finally{
  if(docker('ps','-q','--no-trunc','--filter','id='+id)===id)docker('stop',id);
  save(marker,{});
 }
}
function uiReview(){
 noParallel();
 const id=stamp(),dir=join(results,'ui-review-'+id),ui=join(repo,'tests/ui');
 const uiTree=git('status','--porcelain','--','tests/ui','frontend')?'working-tree':'clean';
 status.ui={id,qa,uiTree,status:'başlatılıyor'};save(state,status);
 try{
  const readiness=JSON.parse(node('UI backend',['verify-deployment.mjs'],[0,2]));
  ensure(!readiness.issues.some(i=>['backend-sha','lab-readiness','dataset'].includes(i)),'UI için güncel backend ve veri gerekli');
  guardedWindow();
  withUiService(()=>run('Playwright','node',['node_modules/@playwright/test/cli.js','test'],[0,1],ui,{UI_REVIEW_RUN_ID:id,UI_LOCAL_PROFILE:'1'},0));
  ensure(existsSync(join(dir,'result.json')),'Playwright raporu oluşmadı');
  const summary=JSON.parse(run('UI rapor','node',['report.mjs',id],[0,1],ui));
  status.ui={id,qa,uiTree,profile:'default-readonly',backend:readiness.actual,status:summary.passed+' geçti • açık '+summary.failed.join(',')+' • belirsiz '+summary.unverified.join(','),complete:summary.complete};
  log(status.ui.status);
  ensure(summary.complete&&summary.passed===11,'UI bulguları var');
 }finally{if(status.ui.status==='başlatılıyor')status.ui.status='Eksik';save(state,status)}
}
function campaign(n){
 if(n!==10)ensure(!docker('ps','-q','--filter','name=^/ym491-ui-readonly$'),'Önce UI oturumunu kontrol edin');
 clean();ensure(existsSync(approval),'approval.json eksik. Kılavuzdaki yerel izin kaydını tamamlayın.');
 const a=read(approval);ensure(a.qaSha===qa&&a.backendSha===main,'Onay sürümü eski');
 const id=fingerprint(), journal=join(results,id+'.jsonl');
 if(n===10){
 ensure(confirm==='KURTAR'&&status.active?.id===id,'Eşleşen yarım kampanya ve KURTAR gerekli');
 node('Kayıt uzlaştırma',['campaign.mjs',status.active.tier,'all',approval,'--recover']);log('Yük başlatılmadı. Yeniden seçin • '+status.active.tier+' '+status.active.label);return;
 }
 resources();ensure(stable,'Üç kararlı kaynak örneği gerekli');
 ensure(a.approved===true&&a.shakedownApproved===true,'Hazırlık izni eksik');
 verify(true);
 if(n===6){
 ensure(!status.active||status.active.label==='hazırlık','Önce aktif seçimi bitirin');
 ensure(confirm==='HAZIRLA'&&!existsSync(journal+'.ready'),'Hazırlık onayı eksik veya kayıt zaten var');
 status.active={tier:'core',label:'hazırlık',id};save(state,status);
 node('Smoke ve 3 × 1 VU',['campaign.mjs','core','all',approval,'--prepare'],[0],0);delete status.active;return;
 }
 const tier=['core','recommended','full'][n-7];
 ensure(confirm==='OLC'&&/^S(?:[1-9]|10|2b)$|^spike$|^soak$/.test(label)&&a.allowed.includes(label)&&existsSync(journal+'.ready'),'Hazırlık veya izinli etiket eksik');
 if(status.active)ensure(status.active.id===id&&status.active.tier===tier&&status.active.label===label,'Önce yarım kalan seçimi tamamlayın');
 status.active={tier,label,id};save(state,status);
 node('Resmî '+tier+' '+label,['campaign.mjs',tier,label,approval,'--execute'],[0],0);
 delete status.active;
}
function preparationReport(){
 const record=status.localCheck;
 if(!record||Object.keys(record.ids).length!==4)return;
 const [backend,dataset,,testedQa]=JSON.parse(record.key);
 const dir=local('reports','hazirlik-'+stamp());
 log(node('Hazırlık raporu',['local-readiness-report.mjs',dir,backend,dataset,...['all','rest','graphql','grpc'].map(p=>record.ids[p])]));
 status.localReport={folder:'reports/'+basename(dir),testedQa};
}
async function analysis(){
 preparationReport();
 const out=local('reports',stamp());mkdirSync(out);
 const external=local('config/evidence.json');
 if(existsSync(external))node('Harici kayıtlar',['evidence.mjs',external,join(out,'external')]);
 const dirs=readdirSync(results).filter(f=>/^[a-f0-9]{32}-load-(rest|graphql|grpc)$/.test(f)&&existsSync(join(results,f,'summary.json'))).map(f=>join(results,f));
 const rows=[],counts={},seen=new Set();
 if(existsSync(approval)){
 const id=fingerprint(), journal=join(results,id+'.jsonl');
 if(existsSync(journal)){
 const {checkPreparation,checkApproval}=await import(pathToFileURL(join(root,'lib/readiness.mjs')));
 const a0=read(approval);checkApproval(a0,qa);
 const ready=read(journal+'.ready');ensure(ready.campaign===id&&ready.fingerprint===checkPreparation(results,ready.ids,a0),'Hazırlık kanıtı tutarsız');
 const manifestRows=JSON.parse(node('Tam plan',['campaign.mjs','full','all'])).rows;
 const keys=new Set(manifestRows.map(row=>createHash('sha256').update(JSON.stringify(row)).digest('hex')));
 const {verify:trial}=await import(pathToFileURL(join(root,'lib/trial.mjs')));
 const a=read(approval);ensure(a.qaSha===qa&&a.backendSha===main&&a.approved===true,'Kayıt SHA veya onayı değişti');
 for(const line of readFileSync(journal,'utf8').split('\n').filter(Boolean)){
 const r=JSON.parse(line);if(r.status!=='verified')continue;
 ensure(r.campaign===id&&r.qaSha===qa&&r.fingerprint?.length===64,'Kampanya kanıtı eksik');
 ensure(keys.has(r.key)&&r.key===createHash('sha256').update(JSON.stringify(r.row)).digest('hex')&&!seen.has(r.key),'Satır tekrarı veya plan uyuşmazlığı');seen.add(r.key);
 const folder=trial(r,r.row,results,a,read(join(root,'final-suite.json'))).folder;
 ensure(dirs.includes(folder)&&!rows.includes(folder),'Tekrarlı veya eksik koşu');rows.push(folder);for(const key of [r.row.labels].flat())counts[key]=(counts[key]||0)+1;
 }
 }}
 if(rows.length){
 node('Rapor ve grafik',['report.mjs','--output-dir',join(out,'verified'),...rows],[0],0);
 }else log('Doğrulanmış resmî koşu yok. Sadece pilot envanteri üretiliyor.');
 const csv=rows.length?read(join(out,'verified/run-audit.json')):readdirSync(results).filter(f=>/-load-(rest|grpc|graphql)$/.test(f)&&existsSync(join(results,f,'summary.json'))).map(f=>({validity:'unverified',protocol:f.split('-').pop(),scenario:read(join(results,f,'summary.json')).config?.scenario}));
 const keys=['validity','protocol','scenario','attempts','successes','p90Ms','p95Ms','p99Ms','successfulRps','errorRate','dropped'];
 writeFileSync(join(out,rows.length?'audit.csv':'resmi-olmayan.csv'),'\uFEFF'+[keys.join(';'),...csv.map(r=>keys.map(k=>String(r[k]??'').replace(/[^A-Za-z0-9._-]/g,'').replace(/^-/,"'-")).join(';'))].join('\r\n'));
 status.analysis={at:new Date().toISOString(),verified:rows.length,counts};
 log('reports/'+basename(out)+' • '+rows.length+' doğrulanmış kayıt');
}

const begun=Date.now(),errors=[],done=[];
async function task(name,fn){
 const t=Date.now();log('▶ '+name);
 try{await fn();done.push(name);log('✓ '+name+' • 0 • '+((Date.now()-t)/1000).toFixed(1)+' sn');return true}
 catch(e){
 const msg=e.code||e.name==='SyntaxError'||e.name==='AssertionError'?'Dosya, yapılandırma veya kanıt denetimi başarısız '+(e.code||e.name):e.message;
 const safe=e.name!=='Error'?'Kontrol başarısız • '+e.name:msg.includes('\\')||msg.includes('/')?'Yerel dosya veya araç okunamadı':msg.slice(0,180);
 errors.push(name+' • '+safe);log('✗ '+errors.at(-1)+' • 1 • '+((Date.now()-t)/1000).toFixed(1)+' sn');return false;
 }}
function delivery(){
 const docs=['qa/DENEY-PLANI','qa/DEVIR-TESLIM','qa/GEREKSINIM-IZLENEBILIRLIK-MATRISI','qa/DOGRULAMA','qa/FINAL-RAPOR-VE-DEMO','YM491-Kritik-Teslim-Plani'];
 for(const d of docs)ensure(existsSync(join(repo,'docs',d+'.md')),'Belge eksik '+basename(d));
 if(!existsSync(local('config/blank-evidence.json')))node('Harici kayıt şablonu',['evidence.mjs','--template',local('config/blank-evidence.json')]);
 log('6 belge mevcut. Resmî sonuç, vital kapsamı, izleme etkisi ve teslim tarihini ayrıca doğrulayın.');
}
function desktopReady(){try{context();return true}catch{return false}}
async function mainFlow(){
 const ok=await task('QA konumu',identity);if(!ok)return;
 if(action===2){await task('GitHub',sync);return}
 const ready=await task('Araçlar',tools);
 if(action===11){await task('Analiz',analysis);return}
 if(action===12){await task('Teslim',delivery);await task('Plan',dry);return}
 if(action===10){if(ready)await task('Kurtarma',()=>campaign(10));return}
 const sampled=await task('Kaynaklar',resources);
 if(action===5){if(ready&&sampled)await task('Testler',tests);return}
 if(action===13){log('20%');const synced=await task('GitHub',sync);if(synced&&sampled&&desktopReady())await task('Yerel kurulum önizleme',()=>setup(false));log('35%');if(ready&&sampled&&status.tests?.qa!==qa)await task('Regresyon',tests);else if(status.tests?.qa===qa)log('Aynı SHA için son regresyon mevcut. Tekrar için 5.');log('65%');await task('Teslim',delivery);await task('Analiz',analysis)}
 const desktop=await task('Docker Desktop',context);
 if(!desktop||!sampled||!ready)return;
 if(action===14){await task('UI',uiReview);await task('UI sonrası ortam',()=>verify(true));return}
 if(action===6&&confirm==='YEREL'){if(await task('Yerel hazırlık',localCheck))await task('Hazırlık raporu',preparationReport);return}
 if([1,4,13].includes(action)){
 log('80%');await task('Ortam',()=>verify(action!==1));
 if(action===4&&health?.readyForSmoke&&!existsSync(approval)){
 const draft=JSON.parse(node('Yerel izin taslağı',['verify-deployment.mjs','--template']));
 log('Onaysız taslak • tests/k6/results/'+draft.draft);
 }
 }else if(action===3){
 if(await task('Güncel kod',sync))await task('Compose',()=>setup(confirm==='KUR'));
 }else if(action>=6&&action<=9){
 if(action>6&&confirm!=='OLC')await task('Yüksüz plan',dry);
 else if(await task('Sürüm',sync))await task('Kampanya',()=>campaign(action));
 }else ensure(false,'Geçersiz menü');
}
await task('Yönetim',async()=>{await mainFlow();if(errors.length)throw Error('Alt işlem başarısız')});
const failed=errors.length>0;
status.last={action,failed,logName,at:new Date().toISOString()};
if(services!==undefined){status.services=services;status.serviceTime=new Date().toISOString()}
if(ram)status.ram=new Date().toISOString()+' '+ram;
save(state,status);
const dep=status.deployment;
const next=status.active?'10 ile uzlaştır ve aynı seçimi tekrarla.':dep?.issues?.length?'3 ile kurulum planını incele. Kaynaklar ve onay uygunsa yerel güncelleme yap, ardından 4.':status.localReport?'UI bulgularını ve resmî ölçüm ön koşullarını incele.':'6 → YEREL ile hazırlığı doğrula.';
const table=readFileSync(join(home,'config','scenarios.txt'),'utf8');
const report=['YM491 • '+status.last.at+' • seçenek '+action,'main (yerel origin/main) '+main,'QA '+qa,'Uzak QA '+remote,'Son başarılı GitHub kontrolü '+(status.sync||'yok'),
'Son Docker gözlemi '+(status.serviceTime||''),status.services||'bilinmiyor','Son RAM / CPU / sayfa/sn '+(status.ram||'yok'),
'Son ortam kontrolü '+(dep?.at||'yok')+' • '+(dep?.sha||'bilinmiyor')+' • '+(dep?dep.issues.join(', ')||'geçti':'bekliyor'),
'Hazırlık raporu '+JSON.stringify(status.localReport||{}),'UI '+JSON.stringify(status.ui||{}),'Yerel hazırlık '+JSON.stringify(status.localCheck?.ids||{}),'Son regresyon '+JSON.stringify(status.tests||{}),'Tamamlanan • '+done.filter(x=>x!=='Yönetim').join(', '),'Hatalar • '+(errors.join(' | ')||'yok'),
'Yarım seçim • '+(status.active?.tier||'yok')+' '+(status.active?.label||''),'Sonraki adım • '+next,'Son doğrulanmış satırlar (kabul sayılmaz, etiketler örtüşebilir) '+JSON.stringify(status.analysis||{}),'Log • '+logName,'Kalan • yerel kabul, izinli koşular, rapor ve demo',table].join('\r\n');
writeFileSync(local('SON-DURUM.txt'),'\uFEFF'+report);writeFileSync(local('reports',stamp()+'.txt'),'\uFEFF'+report);
log('100% • '+(failed?'Eksik adım var':'Tamamlandı')+' • '+((Date.now()-begun)/1000).toFixed(1)+' sn • '+next);
process.exitCode=failed?1:0;
