import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));

test('report keeps run-level percentiles, variability, resource normalization and an SVG chart', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'ym491-report-'));
  const output = join(tmp, 'report');
  const dirs = ['rest-1', 'rest-2', 'graphql-1'].map(name => {
    const dir = join(tmp, name); mkdirSync(dir);
    const protocol = name.startsWith('rest') ? 'rest' : 'graphql';
    const runId = name;
    const p95 = name === 'rest-2' ? 12 : 10;
    const summary = {
      schemaVersion: 2, startedOperations: 100, totalRps: 10, runId, evidence: 'backend', status: 'completed', thresholdsPassed: true, incompleteOperations: 0,
      totalOperations: 100, successfulOperations: 100, successfulRps: 10,
      gitSha: 'a'.repeat(40), datasetChecksum: 'b'.repeat(64), environmentRecordSha256: 'c'.repeat(64),
      k6Version: 'k6 v2.3.0',
      config: { official: true, scenario: 'S1', profile: 'capacity', vus: 50, seconds: 10, warmup: 5,
        pause: 0, timeout: '30s', stages: null, mix: null, protocol },
      data: { metrics: {
        qa_operations:{values:{count:100}},qa_successes:{values:{count:100}},qa_http_response_body_bytes:{values:{avg:100}},
        qa_operation_ms: { values: { avg: 7, med: 6, 'p(90)': 9, 'p(95)': p95, 'p(99)': p95 + 2 } },
        qa_failure_rate: { values: { rate: 0 } },
      } },
    };
    const run = { runId, k6EndedAt: new Date(Date.UTC(2026,11,14,0,0,10)).toISOString(), k6StartedAt: new Date(Date.UTC(2026,11,13,23,59,55)).toISOString(), exitCode: 0, resultStatus: 'completed-review-required' };
    const resource = [0, 5, 10].map((second, index) => ({
      phase: 'load', timestamp: new Date(Date.UTC(2026, 11, 14, 0, 0, second)).toISOString(),
      availableMiB: 1200 - index * 10, hostCpuPercent: 25, pagesPerSec: 0, k6CpuPercentHost: 10,
      hikariMetrics: [{ metric: 'hikaricp_connections_active', value: index + 1 },
        { metric: 'hikaricp_connections_pending', value: index }],
      dockerStats: [{ Name: 'lab-result-service', ID: 'app1', CPUPerc: `${20 + index * 10}%`,
        MemUsage: `${100 + index * 10}MiB / 1024MiB`,
        NetIO: `${100 + index * 100}MB / ${200 + index * 100}MB` }],
    })).concat([{
      phase: 'recovery', timestamp: new Date(Date.UTC(2026, 11, 14, 0, 0, 20)).toISOString(),
      readiness: 'UP', hikariMetrics: [
        { metric: 'hikaricp_connections_active', value: 0 },
        { metric: 'hikaricp_connections_pending', value: 0 },
      ],
    }]);
    resource.push(...[25,30].map(second => ({
      phase: 'recovery',
      timestamp: new Date(Date.UTC(2026,11,14,0,0,second)).toISOString(),
      readiness: 'UP'
    })));
    writeFileSync(join(dir, 'summary.json'), JSON.stringify(summary));
    writeFileSync(join(dir, 'run.json'), JSON.stringify(run));
    writeFileSync(join(dir, 'resource-monitor.json'), JSON.stringify(resource));
    return dir;
  });
  const failedDir = join(tmp, 'failed-run');
  mkdirSync(failedDir);
  writeFileSync(join(failedDir, 'run.json'), JSON.stringify({ runId: 'failed-run', exitCode: 1 }));
  try {
    const script = join(root, 'tests/k6/report.mjs');
    const repeat = spawnSync(process.execPath, [script, '--output-dir', output, ...dirs, dirs[0]], { encoding: 'utf8' });
    assert.match(repeat.stderr, /Duplicate runId/);
    const mockDir = join(tmp, 'mock');
    mkdirSync(mockDir);
    const mock = JSON.parse(readFileSync(join(dirs[0], 'summary.json'), 'utf8'));
    writeFileSync(join(mockDir, 'summary.json'), JSON.stringify({ ...mock, runId: 'mock', evidence: 'mock-only' }));
    writeFileSync(join(mockDir, 'run.json'), JSON.stringify({ runId: 'mock', exitCode: 0 }));

    const baseSummary = JSON.parse(readFileSync(join(dirs[0],'summary.json'),'utf8'));
    const baseRun = JSON.parse(readFileSync(join(dirs[0],'run.json'),'utf8'));
    const outcomeDirs = [
      ['threshold-failure',99,false,false],
      ['safety-failure',99,true,false],
      ['technical-failure',1,false,false],
      ['pilot-run',0,false,true]
    ].map(([id,exitCode,safety,pilot])=>{
      const dir=join(tmp,id);
      mkdirSync(dir);
      writeFileSync(join(dir,'summary.json'),JSON.stringify({
        ...baseSummary,runId:id,
        status:pilot?'completed':'failed-or-incomplete',
        thresholdsPassed:pilot,
        config:{...baseSummary.config,official:!pilot,pilot}
      }));
      writeFileSync(join(dir,'run.json'),JSON.stringify({
        ...baseRun,runId:id,exitCode,
        safetyStop:safety?{code:'host-saturation'}:null
      }));
      writeFileSync(join(dir,'resource-monitor.json'),
        readFileSync(join(dirs[0],'resource-monitor.json')));
      return dir;
    });
    const wrong=join(tmp,'wrong-rate');
    mkdirSync(wrong);
    writeFileSync(join(wrong,'summary.json'),JSON.stringify({...mock,runId:'wrong-rate',totalRps:999}));
    writeFileSync(join(wrong,'run.json'),JSON.stringify({runId:'wrong-rate',exitCode:0}));
    const result = spawnSync(process.execPath, [script, '--output-dir', output, ...dirs, failedDir, mockDir,wrong,...outcomeDirs], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const markdown = readFileSync(join(output, 'report.md'), 'utf8');
    assert.match(markdown,/wrong-rate: invalid/);
    assert.match(markdown,/threshold-failure:.*outcome=threshold-failure-review-required/);
    assert.match(markdown,/safety-failure:.*outcome=technical-invalid/);
    assert.match(markdown,/technical-failure:.*outcome=technical-invalid/);
    assert.match(markdown,/pilot-run:.*outcome=non-official/);

    assert.match(markdown, /mock: invalid\/incomplete/);
    assert.match(markdown, /p90 \/ p95 \/ p99/);
    assert.match(markdown, /p95 SD \/ CV/);
    assert.match(markdown, /Hikari active \/ pending max/);
    assert.match(markdown, /Recovery Hikari active \/ pending max/);
    assert.match(markdown, /10 \(3 samples; readiness only\)/);
    assert.match(markdown, /Estimated RAM MiB-s \/ success/);
    assert.match(markdown, /not protocol payload/);
    const csv = readFileSync(join(output,'estimated-resources.csv'),'utf8');
    assert.match(csv, /estimated Docker RX\+TX bytes, not protocol payload/);
    assert.match(csv, /"0.03","11","4000000"/);
    assert.doesNotMatch(csv, /mock|pilot-run|technical-failure/);
    assert.match(readFileSync(join(output,'group-1','metrics.md'),'utf8'), /Estimated CPU core-s/);
    assert.match(readFileSync(join(output,'group-1','networkBytesPerSuccess.svg'),'utf8'), /not payload/);
    assert.match(markdown, /failed-run: invalid\/incomplete/);

    const restRow = markdown.split('\n').find(line =>
      line.startsWith('| rest | rest-1 |'));
    assert.ok(restRow);
    assert.match(restRow, /\| 0\.03 \| 11 \| 4000000 \|$/);

    const resourcePath = join(dirs[0], 'resource-monitor.json');
    const partial = JSON.parse(readFileSync(resourcePath,'utf8'));
    partial[0].timestamp = new Date(Date.UTC(2026,11,14,0,0,1)).toISOString();
    writeFileSync(resourcePath, JSON.stringify(partial));

    const partialOutput = join(tmp,'partial-report');
    const partialResult = spawnSync(process.execPath,
      [script,'--output-dir',partialOutput,...dirs],{encoding:'utf8'});
    assert.equal(partialResult.status,0,partialResult.stderr);

    const partialRow = readFileSync(join(partialOutput,'report.md'),'utf8')
      .split('\n').find(line=>line.startsWith('| rest | rest-1 |'));
    assert.ok(partialRow);
    assert.match(partialRow,/\| \u2014 \| \u2014 \| \u2014 \|$/);
    assert.ok(existsSync(join(output, 'latency-1.svg')));
    assert.match(readFileSync(join(output, 'latency-1.svg'), 'utf8'), /S1 \/ capacity \/ 50 VU/);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('S8 report uses phase percentiles and includes recovery telemetry instead of whole-run percentiles', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'ym491-s8-report-'));
  const runDir = join(tmp, 's8-run');
  const output = join(tmp, 'report');
  mkdirSync(runDir);
  const phase = (p95Ms, errorRate = 0) => ({
    durationSeconds: 30, operations: 300, successfulOperations: 300, totalRps: 10,
    successfulRps: 10, errorRate, dataIntegrityErrors: 0,
    p90Ms: p95Ms - 10, p95Ms, p99Ms: p95Ms + 20,
  });
  const recoveryWindows = Array.from({ length: 6 }, (_, index) => ({
    id: `w${index + 1}`, ...phase(100),
  }));
  const summary = {
    schemaVersion: 2, startedOperations:1800,totalRps:6,runId: 's8-rest-1', status: 'completed', thresholdsPassed: true, incompleteOperations: 0,
    totalOperations: 1800, successfulOperations: 1800, successfulRps: 6,
    gitSha: 'a'.repeat(40), datasetChecksum: 'b'.repeat(64), environmentRecordSha256: 'c'.repeat(64),
    k6Version: 'k6 v2.3.0', evidence: 'backend',
    config: { scenario: 'S8', profile: 's8', official: true, protocol: 'rest', vus: 5, seconds: 300,
      warmup: 30, pause: 0, timeout: '30s', stages:[{seconds:60,target:5},{seconds:10,target:200},{seconds:60,target:200},{seconds:1,target:5},{seconds:180,target:5}],
      s8:{baselineVus:5,baselineSeconds:60,rampUpSeconds:10,saturationVus:200,saturationSeconds:60,rampDownSeconds:1,recoverySeconds:180}, mix: null },
    data: { metrics: {
      qa_operations:{values:{count:1800}},qa_successes:{values:{count:1800}},qa_http_response_body_bytes:{values:{avg:100}},
      qa_operation_ms: { values: { avg: 500, med: 400, 'p(90)': 800, 'p(95)': 999, 'p(99)': 1200 } },
      qa_failure_rate: { values: { rate: 0 } },
    } },
    phaseMetrics: {
      baseline: phase(100), saturation: phase(900, 0.2), recoveryWindows,
    },
    s8Evaluation: {
      evaluation: {
        status: 'passed', recoverySeconds: 30,
        windowResults: recoveryWindows.map(window => ({ id: window.id, verified: true, passed: true, reasons: [] })),
      },
    },
  };
  const run = { runId: summary.runId, k6StartedAt: new Date(Date.UTC(2026,11,13,23,59,30)).toISOString(), exitCode: 0, resultStatus: 'completed-review-required' };
  const resources = [{
    phase: 'preflight',
    containers: [{ name: 'lab-result-service', restartCount: 0 }],
  }];
  const appendSamples = (phaseName, firstSecond, recoveryWindow = null) => {
    for (let index = 0; index < (recoveryWindow ? 6 : 12); index++) {
      resources.push({
        phase: phaseName, recoveryWindow,
        timestamp: new Date(Date.UTC(2026, 11, 14, 0, 0, firstSecond + index * 5)).toISOString(),
        availableMiB: 1400 - index * 10, hostCpuPercent: 35, pagesPerSec: 0,
        readiness: phaseName === 's8_recovery' ? 'UP' : 'not-polled-during-load',
        containers: [{ name: 'lab-result-service', status: 'running', health: 'healthy', restartCount: 0, oomKilled: false }],
        dockerStats: [{ Name: 'lab-result-service', ID: 'app1', CPUPerc: '20%', MemUsage: '100MiB / 1024MiB',
          NetIO: `${100 + index * 10}MB / ${200 + index * 10}MB` }],
        hikariMetrics: [
          { metric: 'hikaricp_connections_active', value: phaseName === 's8_saturation' ? 20 : 2 },
          { metric: 'hikaricp_connections_pending', value: 0 },
          { metric: 'hikaricp_connections_timeout_total', value: 4 },
        ],
      });
    }
  };
  appendSamples('s8_baseline', 0);
  appendSamples('s8_saturation', 70);
  recoveryWindows.forEach((window, index) => appendSamples('s8_recovery', 131 + index * 30, window.id));
  resources.push(...[315,320,325].map(second => ({
    phase: 'recovery',
    timestamp: new Date(Date.UTC(2026,11,14,0,0,second)).toISOString(),
    readiness: 'UP'
  })));
  writeFileSync(join(runDir, 'summary.json'), JSON.stringify(summary));
  writeFileSync(join(runDir, 'run.json'), JSON.stringify(run));
  writeFileSync(join(runDir, 'resource-monitor.json'), JSON.stringify(resources));
  try {
    const script = join(root, 'tests/k6/report.mjs');
    const result = spawnSync(process.execPath, [script, '--output-dir', output, runDir], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const markdown = readFileSync(join(output, 'report.md'), 'utf8');
    assert.match(markdown, /S8 uses phase-tagged percentiles/);
    assert.match(markdown, /\| rest \| s8-rest-1 \| completed; review approval\/metadata \| 1800 \/ 1800 \| 0% \| — \/ — \/ —/);
    assert.match(markdown, /\| rest \| s8-rest-1 \| baseline \| 90 \/ 100 \/ 120 \|/);
    assert.match(markdown, /\| rest \| s8-rest-1 \| w1 \| 90 \/ 100 \/ 120 \|/);
    assert.match(markdown, /2 \/ 0 \| 0 \(6\/6 samples\)/);
    assert.match(markdown, /Window result/);
    assert.match(markdown, /S8 faz bazlı tekrar değişkenliği/);
    assert.ok(existsSync(join(output, 'latency-1-s8-baseline.svg')));
    assert.ok(existsSync(join(output, 'latency-1-s8-w6.svg')));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
