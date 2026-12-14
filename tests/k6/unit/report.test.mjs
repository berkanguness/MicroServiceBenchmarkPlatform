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
      runId, status: 'completed', thresholdsPassed: true, incompleteOperations: 0,
      totalOperations: 100, successfulOperations: 100, successfulRps: 10,
      gitSha: 'a'.repeat(40), datasetChecksum: 'b'.repeat(64), environmentRecordSha256: 'c'.repeat(64),
      k6Version: 'k6 v2.3.0',
      config: { scenario: 'S1', profile: 'capacity', vus: 50, seconds: 10, warmup: 5,
        pause: 0, timeout: '30s', stages: null, mix: null, protocol },
      data: { metrics: {
        qa_operation_ms: { values: { avg: 7, med: 6, 'p(90)': 9, 'p(95)': p95, 'p(99)': p95 + 2 } },
        qa_failure_rate: { values: { rate: 0 } },
      } },
    };
    const run = { runId, exitCode: 0, resultStatus: 'completed-review-required' };
    const resource = [0, 5, 10].map((second, index) => ({
      phase: 'load', timestamp: new Date(Date.UTC(2026, 11, 14, 0, 0, second)).toISOString(),
      availableMiB: 1200 - index * 10, hostCpuPercent: 25, pagesPerSec: 0, k6CpuPercentHost: 10,
      hikariMetrics: [{ metric: 'hikaricp_connections_active', value: index + 1 },
        { metric: 'hikaricp_connections_pending', value: index }],
      dockerStats: [{ Name: 'lab-result-service', CPUPerc: `${20 + index * 10}%`,
        MemUsage: `${100 + index * 10}MiB / 1024MiB`,
        NetIO: `${100 + index * 100}MB / ${200 + index * 100}MB` }],
    })).concat([{
      phase: 'recovery', timestamp: new Date(Date.UTC(2026, 11, 14, 0, 0, 20)).toISOString(),
      readiness: 'UP', hikariMetrics: [
        { metric: 'hikaricp_connections_active', value: 0 },
        { metric: 'hikaricp_connections_pending', value: 0 },
      ],
    }]);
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
    const result = spawnSync(process.execPath, [script, '--output-dir', output, ...dirs, failedDir], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const markdown = readFileSync(join(output, 'report.md'), 'utf8');
    assert.match(markdown, /p90 \/ p95 \/ p99/);
    assert.match(markdown, /p95 SD \/ CV/);
    assert.match(markdown, /Hikari load active \/ pending max/);
    assert.match(markdown, /Recovery Hikari active \/ pending max/);
    assert.match(markdown, /10 \(1 samples; readiness only\)/);
    assert.match(markdown, /Working-set MiB·sec \/ success/);
    assert.match(markdown, /failed-run: invalid\/incomplete/);
    assert.ok(existsSync(join(output, 'latency-1.svg')));
    assert.match(readFileSync(join(output, 'latency-1.svg'), 'utf8'), /S1 \/ capacity \/ 50 VU/);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
