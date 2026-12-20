import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd=fileURLToPath(new URL('../',import.meta.url));
const shell=process.env.YM491_PWSH || 'pwsh';
const runner=readFileSync(join(cwd,'run.ps1'),'utf8');
function invoke(cmd, env={}) {
  return spawnSync(shell,['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(cmd,'utf16le').toString('base64')],
    {cwd,encoding:'utf8',env:{...process.env,...env},timeout:20000});
}

test('SSH encoded worker wrapper preserves the k6 threshold exit code',t=>{
  const dir=mkdtempSync(join(tmpdir(),'ym491-exit-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const worker=join(dir,'worker.ps1');
  writeFileSync(worker,'param($RequestBase64)\nexit [int]$RequestBase64');
  const launch=runner.split('\n').find(x=>x.trim().startsWith('$launchScript ='));
  assert.ok(launch);
  const cmd=[
    "$workerPath='$env:TEST_WORKER'",
    '$workerHash=(Get-FileHash $env:TEST_WORKER).Hash.ToLowerInvariant()',
    '$requestBase64=99',launch,
    '& pwsh -NoProfile -EncodedCommand ([Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($launchScript)))',
    'exit $LASTEXITCODE'
  ].join('\n');
  const r=invoke(cmd,{TEST_WORKER:worker});
  assert.equal(r.status,99,r.stderr);
});

test('remote command keeps the worker exit code through a PowerShell -Command DefaultShell',t=>{
  const dir=mkdtempSync(join(tmpdir(),'ym491-shell-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const worker=join(dir,'worker.ps1');
  writeFileSync(worker,'param($RequestBase64)\nexit [int]$RequestBase64');
  const line=(start)=>runner.split('\n').find(x=>x.trim().startsWith(start));
  const prefix=line('$remoteCommandPrefix ='), launch=line('$launchScript ='), remote=line('$remoteCommand =');
  assert.ok(prefix && launch && remote);
  assert.match(remote,/; exit \$LASTEXITCODE'\s*$/);
  for (const code of [0,1,3,99]) {
    const cmd=[
      'function ConvertTo-EncodedPowerShell([string]$s){[Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($s))}',
      prefix,"$workerPath='$env:TEST_WORKER'",
      '$workerHash=(Get-FileHash $env:TEST_WORKER).Hash.ToLowerInvariant()',
      `$requestBase64=${code}`,launch,remote,
      // sshd DefaultShell=powershell.exe runs the client command as: <shell> -c "<command>"
      '& powershell.exe -NoProfile -NonInteractive -Command $remoteCommand',
      'exit $LASTEXITCODE'
    ].join('\n');
    const r=invoke(cmd,{TEST_WORKER:worker});
    assert.equal(r.status,code,r.stderr);
  }
});

test('duplicate worker ID cannot overwrite the original evidence',t=>{
  const root=mkdtempSync(join(tmpdir(),'ym491-duplicate-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const runId='a'.repeat(32);
  const folder=join(root,'YM491','Remote-Runs',runId);
  mkdirSync(folder,{recursive:true});
  mkdirSync(join(root,'YM491','Remote-Generator-fa1416f'));
  writeFileSync(join(folder,'run.json'),'original');
  const data=Buffer.from(JSON.stringify({runId,mode:'smoke',protocol:'all',arguments:['run']})).toString('base64');
  const r=invoke('./remote-k6.ps1 -RequestBase64 '+data+'; exit $LASTEXITCODE',{LOCALAPPDATA:root});
  assert.equal(r.status,1);
  assert.match(r.stderr,/already exists/);
  assert.deepEqual(readdirSync(folder),['run.json']);
  assert.equal(readFileSync(join(folder,'run.json'),'utf8'),'original');
});

test('shared S8 clock assigns both transitions and all six recovery windows',()=>{
  const r=invoke(`
    $ErrorActionPreference='Stop'
    . ./s8-phase.ps1
    $env:WARMUP_SECONDS=30
    $env:S8_BASELINE_SECONDS=60
    $env:S8_RAMP_UP_SECONDS=5
    $env:S8_SATURATION_SECONDS=60
    $env:S8_RAMP_DOWN_SECONDS=6
    $env:S8_RECOVERY_SECONDS=180
    @(29.9,30,90,95,155,161,191,221,251,281,311,340.99,341) | ForEach-Object {
      $x=Get-S8ResourcePhase $_
      if ($x.recoveryWindow) { $x.recoveryWindow } else { $x.phase }
    }
  `);
  assert.equal(r.status,0,r.stderr);
  assert.deepEqual(r.stdout.trim().split(/\s+/),['load','s8_baseline','s8_ramp-up','s8_saturation','s8_ramp-down','w1','w2','w3','w4','w5','w6','w6','s8_complete']);
});

test('an unreachable gRPC endpoint cannot pass with zero smoke checks',t=>{
  const dir=mkdtempSync(join(tmpdir(),'ym491-grpc-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const out=join(dir,'smoke.json');
  const r=spawnSync(process.env.K6_BIN || 'k6',['run','--no-usage-report','-q',
    '-e','EVIDENCE=mock-only','-e','PROTOCOL=grpc','-e','GRPC_URL=127.0.0.1:1',
    '-e','REQUEST_TIMEOUT=500ms','-e','SUMMARY_PATH='+out,'smoke.js'],{cwd,encoding:'utf8',timeout:15000});
  if (r.error?.code==='ENOENT') return t.skip('k6 not installed');
  assert.equal(r.status,99,r.stderr);
  const {data}=JSON.parse(readFileSync(out,'utf8'));
  assert.equal(data.metrics.qa_smoke_completed.values.count,0);
  assert.equal(data.metrics.checks.values.passes,0);
});
