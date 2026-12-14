import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('CSV accepts complete runs and rejects incomplete/failed/mock runs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ym491-export-'));
  const file = join(dir, 'summary.json');
  const secondFile = join(dir, 'summary-second.json');
  const differentTimeoutFile = join(dir, 'summary-different-timeout.json');
  const script = fileURLToPath(new URL('../summarize.mjs', import.meta.url));
  const sha = 'a'.repeat(40), checksum = 'b'.repeat(64), environmentHash = 'c'.repeat(64);
  const valid = { schemaVersion: 2, evidence: 'backend', config: { official: true, protocol: 'rest', scenario: 'S1', profile: 'low', seconds: 10, vus: 50, warmup: 15, pause: 0, timeout: '10s' },
    runId: '20261120-120000', gitSha: sha, datasetChecksum: checksum, startedOperations: 10,
    environmentRecordSha256: environmentHash, k6Version: 'k6 v2.3.0',
    status: 'completed', thresholdsPassed: true, incompleteOperations: 0, totalOperations: 10, successfulOperations: 10, totalRps: 1, successfulRps: 1,
    cpu: null, ramMiB: null, networkBytes: null, data: { metrics: {
      qa_operations: { values: { count: 10 } }, qa_successes: { values: { count: 10 } },
      qa_failure_rate: { values: { rate: 0 } }, qa_operation_ms: { values: { 'p(90)': 10, 'p(95)': 12, 'p(99)': 14 } },
      qa_http_response_body_bytes: { values: { avg: 100 } } } } };
  writeFileSync(file, JSON.stringify(valid));
  const validateResult = spawnSync(process.execPath, [script, '--validate', file], { encoding: 'utf8' });
  assert.equal(validateResult.status, 0);
  const second = { ...valid, runId: '20261120-121000', totalOperations: 20, successfulOperations: 20,
    startedOperations: 20, totalRps: 2, successfulRps: 2,
    data: { metrics: { qa_operations: { values: { count: 20 } }, qa_successes: { values: { count: 20 } },
      qa_failure_rate: { values: { rate: 0 } }, qa_operation_ms: { values: { 'p(90)': 20, 'p(95)': 20, 'p(99)': 24 } },
      qa_http_response_body_bytes: { values: { avg: 200 } } } } };
  writeFileSync(secondFile, JSON.stringify(second));
  const compare = spawnSync(process.execPath, [script, '--compare', file, secondFile], { encoding: 'utf8' });
  assert.equal(compare.status, 0, compare.stderr);
  assert.match(compare.stdout, /"rest","2","16","12","20","19","14","24"/);
  assert.match(compare.stdout, /"2","16","12","20","19","14","24","1\.5","1","2","0","0","0","150"/);
  assert.match(compare.stdout, /p90MedianMs,p90MinMs,p90MaxMs,p95StdDevMs,p95CvPercent/);
  assert.match(compare.stdout, /"15","10","20","5\.656854249492381","35\.3553390593273\d"/);
  writeFileSync(differentTimeoutFile, JSON.stringify({ ...second, runId: valid.runId }));
  const duplicateRuns = spawnSync(process.execPath, [script, '--compare', file, differentTimeoutFile], { encoding: 'utf8' });
  assert.equal(duplicateRuns.status, 1);
  const missingVus = { ...valid, config: { ...valid.config } };
  delete missingVus.config.vus;
  writeFileSync(differentTimeoutFile, JSON.stringify(missingVus));
  assert.equal(spawnSync(process.execPath, [script, '--validate', differentTimeoutFile], { encoding: 'utf8' }).status, 1);
  const invalidS1Profile = { ...valid, config: { ...valid.config, profile: 's1-200', vus: 200 } };
  writeFileSync(differentTimeoutFile, JSON.stringify(invalidS1Profile));
  assert.equal(spawnSync(process.execPath, [script, '--validate', differentTimeoutFile], { encoding: 'utf8' }).status, 1);
  const capacityProfile = { ...valid, totalRps: 10 / 120, successfulRps: 10 / 120,
    config: { ...valid.config, profile: 'capacity', vus: 200, seconds: 120 } };
  writeFileSync(differentTimeoutFile, JSON.stringify(capacityProfile));
  assert.equal(spawnSync(process.execPath, [script, '--validate', differentTimeoutFile], { encoding: 'utf8' }).status, 0);
  writeFileSync(differentTimeoutFile, JSON.stringify({ ...capacityProfile, config: { ...capacityProfile.config, vus: 201 } }));
  assert.equal(spawnSync(process.execPath, [script, '--validate', differentTimeoutFile], { encoding: 'utf8' }).status, 1);
  for (const config of [
    { ...valid.config, profile: 'low', vus: 51 },
    { ...valid.config, profile: 'high', vus: 50 },
    { ...valid.config, profile: 'spike', vus: 1, stages: [{ seconds: 5, target: 10 }] }
  ]) {
    writeFileSync(differentTimeoutFile, JSON.stringify({ ...valid, config }));
    assert.equal(spawnSync(process.execPath, [script, '--validate', differentTimeoutFile], { encoding: 'utf8' }).status, 1);
  }
  const badBodyBytes = { ...valid, data: { metrics: { ...valid.data.metrics,
    qa_http_response_body_bytes: { values: { avg: 'unknown' } } } } };
  writeFileSync(differentTimeoutFile, JSON.stringify(badBodyBytes));
  assert.equal(spawnSync(process.execPath, [script, '--validate', differentTimeoutFile], { encoding: 'utf8' }).status, 1);
  const grpcRun = { ...valid, config: { ...valid.config, protocol: 'grpc' },
    data: { metrics: { ...valid.data.metrics } } };
  delete grpcRun.data.metrics.qa_http_response_body_bytes;
  writeFileSync(differentTimeoutFile, JSON.stringify(grpcRun));
  assert.equal(spawnSync(process.execPath, [script, '--validate', differentTimeoutFile], { encoding: 'utf8' }).status, 0);
  const grpcWithHttpMetric = { ...grpcRun, data: { metrics: { ...grpcRun.data.metrics,
    qa_http_response_body_bytes: {} } } };
  writeFileSync(differentTimeoutFile, JSON.stringify(grpcWithHttpMetric));
  assert.equal(spawnSync(process.execPath, [script, '--validate', differentTimeoutFile], { encoding: 'utf8' }).status, 1);
  const malformedHttpMetric = { ...valid, data: { metrics: { ...valid.data.metrics,
    qa_http_response_body_bytes: {} } } };
  writeFileSync(differentTimeoutFile, JSON.stringify(malformedHttpMetric));
  assert.equal(spawnSync(process.execPath, [script, '--validate', differentTimeoutFile], { encoding: 'utf8' }).status, 1);
  writeFileSync(differentTimeoutFile, JSON.stringify({ ...valid, runId: '20261120-122000',
    config: { ...valid.config, timeout: '20s' } }));
  const separateConditions = spawnSync(process.execPath, [script, '--compare', file, secondFile, differentTimeoutFile], { encoding: 'utf8' });
  assert.equal(separateConditions.status, 0, separateConditions.stderr);
  assert.equal(separateConditions.stdout.trim().split(/\r?\n/).length, 3);
  assert.match(separateConditions.stdout, /"10s"/);
  assert.match(separateConditions.stdout, /"20s"/);
  const mixedS1 = { ...valid, config: { ...valid.config, scenario: 'S5', profile: 'capacity', vus: 20,
    seconds: 10, mix: [{ scenario: 'S1', percent: 80 }, { scenario: 'S2', percent: 20 }] } };
  const mixedS2 = { ...second, config: { ...second.config, scenario: 'S5', profile: 'capacity', vus: 20,
    mix: [{ scenario: 'S1', percent: 50 }, { scenario: 'S2', percent: 50 }] } };
  writeFileSync(file, JSON.stringify(mixedS1));
  writeFileSync(secondFile, JSON.stringify(mixedS2));
  const separateMixes = spawnSync(process.execPath, [script, '--compare', file, secondFile], { encoding: 'utf8' });
  assert.equal(separateMixes.status, 0, separateMixes.stderr);
  assert.equal(separateMixes.stdout.trim().split(/\r?\n/).length, 3);
  assert.match(separateMixes.stdout, /workloadMix/);
  writeFileSync(file, JSON.stringify({ ...mixedS1, config: { ...mixedS1.config, mix: undefined } }));
  assert.equal(spawnSync(process.execPath, [script, '--validate', file], { encoding: 'utf8' }).status, 1);
  try {
    writeFileSync(file, JSON.stringify({ ...valid, config: { ...valid.config, scenario: 'S3', profile: 'low', vus: 50 } }));
    assert.equal(spawnSync(process.execPath, [script, '--validate', file], { encoding: 'utf8' }).status, 0);
    const legacy = { ...valid, schemaVersion: 1 };
    delete legacy.environmentRecordSha256;
    delete legacy.k6Version;
    writeFileSync(file, JSON.stringify(legacy));
    assert.equal(spawnSync(process.execPath, [script, file], { encoding: 'utf8' }).status, 0);
    assert.equal(spawnSync(process.execPath, [script, '--compare', file], { encoding: 'utf8' }).status, 1);
    writeFileSync(file, JSON.stringify(grpcRun));
    assert.equal(spawnSync(process.execPath, [script, '--validate', file], { encoding: 'utf8' }).status, 0);
    writeFileSync(file, JSON.stringify({ ...valid, config: { ...valid.config, protocol: 'grpc', scenario: 'S2b' } }));
    assert.equal(spawnSync(process.execPath, [script, '--validate', file], { encoding: 'utf8' }).status, 1);
    writeFileSync(file, JSON.stringify({ ...valid, config: { ...valid.config, protocol: 'rest', scenario: 'S2b' } }));
    assert.equal(spawnSync(process.execPath, [script, '--validate', file], { encoding: 'utf8' }).status, 1);
    writeFileSync(file, JSON.stringify({ ...valid, config: { ...valid.config, protocol: 'graphql', scenario: 'S2b' } }));
    assert.equal(spawnSync(process.execPath, [script, '--validate', file], { encoding: 'utf8' }).status, 0);
    for (const change of [{},
      { evidence: 'mock-only' },
      { kind: 'http-smoke' },
      { status: 'failed-or-incomplete' },
      { incompleteOperations: 1 },
      { thresholdsPassed: false },
      { totalOperations: 0 },
      { successfulOperations: 9 },
      { startedOperations: 9 },
      { totalRps: 99 },
      { successfulRps: 99 },
      { data: { metrics: {
        qa_operations: { values: { count: 10 } }, qa_successes: { values: { count: 10 } },
        qa_failure_rate: { values: { rate: 0.5 } }, qa_operation_ms: { values: { 'p(95)': 12, 'p(99)': 14 } } } } },
      { schemaVersion: 99 },
      { data: { metrics: { qa_failure_rate: { values: { rate: 'bad' } }, qa_operation_ms: { values: {} } } } },
      { gitSha: 'not-a-sha' },
      { datasetChecksum: 'short' }]) {
      writeFileSync(file, JSON.stringify({ ...valid, ...change }));
      const result = spawnSync(process.execPath, [script, file], { encoding: 'utf8' });
      assert.equal(result.status, Object.keys(change).length ? 1 : 0);
      if (!Object.keys(change).length) assert.match(result.stdout, /,,,\s*$/); // telemetry stays empty
    }
  } finally { rmSync(file); rmSync(secondFile); rmSync(differentTimeoutFile); rmdirSync(dir); }
});
