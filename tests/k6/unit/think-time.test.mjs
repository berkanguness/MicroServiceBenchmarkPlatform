import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { verify } from '../lib/trial.mjs';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const shell = process.env.YM491_PWSH || 'pwsh';

test('plan gives S1 and the S4 ladder an equal 0.5 s think time and keeps zero elsewhere', () => {
  const r = spawnSync(shell, ['-NoProfile', '-File', 'run-final-suite.ps1', '-AsJson'], { cwd, encoding: 'utf8', timeout: 60000 });
  assert.equal(r.status, 0, r.stderr);
  const plan = JSON.parse(r.stdout);
  const s1 = plan.filter(x => x.profile === 's1-200' || (x.workload === 'S1' && x.profile === 'capacity'));
  assert.ok(s1.length >= 9);
  for (const row of s1) assert.equal(row.thinkTimeSeconds, 0.5, `${row.profile} ${row.vus} ${row.protocol}`);
  for (const protocol of ['rest', 'graphql', 'grpc']) {
    assert.ok(s1.some(x => x.protocol === protocol && x.profile === 's1-200'), protocol);
  }
  // 500 VU and spike use the same S1 operation, so they carry the same equal think time.
  const high = plan.filter(x => x.profile === 'high' || x.profile === 'spike');
  assert.equal(high.length, 18);
  for (const row of high) assert.equal(row.thinkTimeSeconds, 0.5, `${row.profile} ${row.protocol}`);
  for (const row of plan.filter(x => ['S2', 'S2b', 'S9'].includes(x.workload))) {
    assert.equal(row.thinkTimeSeconds ?? 0, 0, `${row.workload} ${row.protocol}`);
  }
  // S9 arrival-rate requires zero think time in the k6 config; the plan must not change that.
  const manifest = JSON.parse(readFileSync(join(cwd, 'final-suite.json'), 'utf8'));
  assert.equal(manifest.thinkTimeSeconds, 0);
});

test('campaign passes the row think time to the runner', () => {
  const src = readFileSync(join(cwd, 'campaign.mjs'), 'utf8');
  assert.match(src, /THINK_TIME_SECONDS:String\(r\.thinkTimeSeconds \?\? manifest\.thinkTimeSeconds\)/);
  assert.doesNotMatch(src, /THINK_TIME_SECONDS:'0',REQUEST_TIMEOUT:'30s'/);
});

test('trial verification rejects a run whose think time differs from the plan row', () => {
  const dir = mkdtempSync(join(tmpdir(), 'think-'));
  try {
    const id = 'fixture', folder = join(dir, id + '-load-grpc');
    mkdirSync(folder);
    const save = (name, value) => writeFileSync(join(folder, name + '.json'), JSON.stringify(value));
    const a = { qaSha: 'a'.repeat(40), backendSha: 'b'.repeat(40), dataset: 'c'.repeat(64) };
    const manifest = { warmupSeconds: 30, thinkTimeSeconds: 0 };
    const row = { protocol: 'grpc', workload: 'S1', profile: 's1-200', vus: 200, seconds: 120, thinkTimeSeconds: 0.5 };
    const summary = pause => ({ runId: id, status: 'completed', thresholdsPassed: true, incompleteOperations: 0, evidence: 'backend',
      config: { official: true, protocol: 'grpc', scenario: 'S1', profile: 's1-200', vus: 200, warmup: 30, seconds: 120, pause },
      gitSha: a.backendSha, datasetChecksum: a.dataset,
      environmentRecordSha256: createHash('sha256').update(JSON.stringify(a)).digest('hex') });
    const samples = Array.from({ length: 12 }, (_, i) => ({ phase: 'load', timestamp: new Date(35000 + 10000 * i).toISOString(),
      dockerStats: [{ Name: 'lab-result-service' }], hikariMetrics: [{}] }));
    for (let i = 0; i < 3; i++) samples.push({ phase: 'recovery', readiness: 'UP' });
    save('resource-monitor', samples);
    save('run', { runId: id, exitCode: 0, k6StartedAt: new Date(0).toISOString() });
    save('environment', a);
    save('raw', { test: true });
    const check = r => verify({ id }, r, dir, a, manifest);
    save('summary', summary(0.5));
    assert.ok(check(row).fingerprint);
    save('summary', summary(0));
    assert.throws(() => check(row), /Think time differs from the plan/);
    save('summary', summary(undefined));
    assert.throws(() => check(row), /Think time differs from the plan/);
    // A row without its own think time falls back to the manifest default (0).
    save('summary', summary(0.5));
    assert.throws(() => check({ ...row, thinkTimeSeconds: undefined }), /Think time differs from the plan/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
