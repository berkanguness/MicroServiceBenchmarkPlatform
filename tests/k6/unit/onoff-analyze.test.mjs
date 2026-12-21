// monitoring-overhead/analyze.mjs must only decide on the pre-registered plan: 5 complete ON/OFF pairs per protocol.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { analyze, REGISTERED } from '../monitoring-overhead/analyze.mjs';

const PROTOCOLS = ['rest', 'graphql', 'grpc'];
const T0 = Date.parse('2026-12-20T20:00:00Z');

// Builds an output folder like run-pairs.ps1 writes. opts.p95(protocol, pair, mode) and opts.cpu(...) set the metrics;
// opts.started(...) overrides started operations; opts.skip(...) omits a trial.
function fixture({ pairs = 5, rate = REGISTERED.rate, p95 = () => 10, cpu = () => 60, started, skip } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'onoff-'));
  const rows = [];
  for (let pair = 1; pair <= pairs; pair++) for (const protocol of PROTOCOLS) for (const mode of ['ON', 'OFF']) rows.push({ pair, protocol, mode, firstMode: 'ON' });
  writeFileSync(join(root, 'schedule.json'), JSON.stringify({ qaSha: 'a'.repeat(40), backendSha: 'b'.repeat(40), dataset: 'c'.repeat(64),
    rate, preAllocatedVUs: REGISTERED.preAllocatedVUs, maxVUs: REGISTERED.maxVUs, warmupSeconds: REGISTERED.warmupSeconds, seconds: REGISTERED.seconds, rows }));
  let n = 0;
  for (const r of rows) {
    if (skip?.(r.protocol, r.pair, r.mode)) continue;
    const dir = join(root, `p${r.pair}-${r.protocol}-${r.mode}-a1-${n++}`);
    mkdirSync(dir);
    const start = T0 + n * 600000, expected = rate * REGISTERED.seconds;
    const s = started?.(r.protocol, r.pair, r.mode) ?? expected;
    writeFileSync(join(dir, 'trial.json'), JSON.stringify({ id: String(n), pair: r.pair, protocol: r.protocol, mode: r.mode, firstMode: 'ON', attempt: 1, valid: true }));
    writeFileSync(join(dir, 'verdict.json'), JSON.stringify({ k6StartedAt: new Date(start).toISOString() }));
    writeFileSync(join(dir, 'summary.json'), JSON.stringify({ metrics: {
      qa_operation_ms: { med: 5, 'p(95)': p95(r.protocol, r.pair, r.mode), 'p(99)': 20 }, qa_successes: { count: s }, qa_started: { count: s },
      qa_failure_rate: { value: 0 }, qa_data_integrity_errors: { count: 0 } } }));
    // CPU-seconds over the 120 s window = cpu(); samples every 5 s from k6 start to the end.
    const total = cpu(r.protocol, r.pair, r.mode), samples = [];
    for (let t = 0; t <= 160; t += 5) {
      const inWindow = Math.min(Math.max(t - REGISTERED.warmupSeconds, 0), REGISTERED.seconds);
      samples.push({ timestamp: new Date(start + t * 1000).toISOString(), usageUsec: Math.round(1e6 * total * inWindow / REGISTERED.seconds), memoryBytes: 400 * 1048576 });
    }
    writeFileSync(join(dir, 'backend-samples.json'), JSON.stringify(samples));
  }
  return root;
}

const passed = (a) => a.overall.startsWith('gereksinim sağlandı');

test('five complete pairs with ~1% overhead pass (control)', () => {
  const a = analyze(fixture({ p95: (p, n, m) => (m === 'ON' ? 10.1 : 10), cpu: (p, n, m) => (m === 'ON' ? 60.6 : 60) }));
  assert.equal(a.planProblems.length, 0);
  assert.ok(passed(a), a.overall);
  for (const p of PROTOCOLS) assert.equal(a.verdicts[p].validPairs, 5);
});

test('a one-pair pilot never yields a decision, even with zero overhead', () => {
  const a = analyze(fixture({ pairs: 1 }));
  assert.ok(a.planProblems.length > 0);
  assert.ok(!passed(a) && a.overall.startsWith('karar verilemedi'), a.overall);
  for (const p of PROTOCOLS) assert.match(a.verdicts[p].result, /karar verilmedi/);
});

test('a plan with other load settings never yields a decision', () => {
  const a = analyze(fixture({ rate: 100 }));
  assert.ok(a.planProblems.some((x) => x.startsWith('rate=100')));
  assert.ok(!passed(a));
});

test('a missing trial leaves its protocol undecided and blocks the overall verdict', () => {
  const a = analyze(fixture({ skip: (p, n, m) => p === 'grpc' && n === 3 && m === 'OFF' }));
  assert.equal(a.verdicts.grpc.validPairs, 4);
  assert.match(a.verdicts.grpc.result, /^eksik \(4\/5/);
  assert.match(a.verdicts.rest.result, /^≤/);
  assert.equal(a.overall, 'karar verilemedi (eksik çift var)');
});

test('incomplete operations (23999 of 24000) invalidate the trial and block the verdict', () => {
  const a = analyze(fixture({ started: (p, n, m) => (p === 'graphql' && n === 2 && m === 'ON' ? 23999 : undefined) }));
  const t = a.trials.find((x) => x.protocol === 'graphql' && x.pair === 2 && x.mode === 'ON');
  assert.equal(t.valid, false);
  assert.match(a.verdicts.graphql.result, /^eksik \(4\/5/);
  assert.ok(!passed(a));
});

test('median overhead above 3% fails for that protocol and the requirement', () => {
  const a = analyze(fixture({ p95: (p, n, m) => (p === 'rest' && m === 'ON' ? 10.5 : 10) }));
  assert.equal(a.verdicts.rest.p95Pct.median, 5);
  assert.match(a.verdicts.rest.result, /^> %3/);
  assert.match(a.verdicts.grpc.result, /^≤ %3/);
  assert.ok(a.overall.startsWith('gereksinim sağlanmadı'), a.overall);
});

test('CPU overhead above 3% fails even when p95 is equal', () => {
  const a = analyze(fixture({ cpu: (p, n, m) => (p === 'grpc' && m === 'ON' ? 63 : 60) }));
  assert.match(a.verdicts.grpc.result, /^> %3/);
  assert.ok(a.overall.startsWith('gereksinim sağlanmadı'));
});
