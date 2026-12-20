// s8b-outage/analyze-s8b.mjs: pre-registered S8b rules on synthetic trials.
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateTrial, parsePoints, RULES } from '../s8b-outage/analyze-s8b.mjs';

const DS = 'a'.repeat(64);
const plan = { rate: 200, warmupSeconds: 30, seconds: 300, dataset: DS };
const K6 = Date.parse('2026-12-21T01:00:00Z');
const M0 = K6 + 30000, STOP = M0 + 60000;

// failUntil: ms after the DB start command (t0) until which operations fail; gap: seconds with no successes at all.
function trial({ outage = 10, failUntil = 3000, rate = 200, datasetAfter = DS, noErrors = false, guard = null } = {}) {
  const t0 = STOP + outage * 1000, ops = [];
  for (let t = M0; t < M0 + 300000; t += 1000 / rate) {
    const down = !noErrors && t >= STOP + 500 && t < t0 + failUntil;
    ops.push({ t, ok: !down });
  }
  const events = { id: 'x', protocol: 'rest', repetition: 1, attempt: 1, k6StartedAt: new Date(K6).toISOString(),
    stoppedAt: new Date(STOP).toISOString(), startCommandAt: new Date(t0).toISOString(), postgresHealthyAt: new Date(t0 + 2000).toISOString(),
    datasetBefore: DS, datasetAfter, serviceHealthyAfter: true, serviceRestarts: 0 };
  return evaluateTrial({ events, verdict: { k6StartedAt: events.k6StartedAt, k6Exit: 0, guardStop: guard }, summary: {}, points: { ops, dropped: [], statuses: {} }, plan });
}

test('a 10 s outage with quick reconnect and recovery passes', () => {
  const r = trial();
  assert.equal(r.valid, true); assert.equal(r.pass, true, JSON.stringify(r.reasons));
  assert.ok(r.errors > 0); assert.ok(r.reconnectSeconds <= 3.01); assert.ok(r.recoverySeconds <= 3);
});

test('no errors during the outage fails (fault not effective)', () => {
  const r = trial({ noErrors: true });
  assert.equal(r.pass, false); assert.ok(r.reasons.some((x) => x.startsWith('no errors')));
});

test('recovery later than 180 s fails', () => {
  const r = trial({ failUntil: 200000 });
  assert.equal(r.valid, true); assert.equal(r.pass, false);
});

test('reconnect later than 60 s fails', () => {
  const r = trial({ failUntil: 70000 });
  assert.ok(r.reconnectSeconds > RULES.reconnectMaxSeconds); assert.equal(r.pass, false);
});

test('an outage not close to 10 s makes the trial invalid, not passed', () => {
  const r = trial({ outage: 13 });
  assert.equal(r.valid, false); assert.equal(r.pass, undefined);
});

test('a changed dataset checksum fails', () => {
  const r = trial({ datasetAfter: 'b'.repeat(64) });
  assert.equal(r.pass, false); assert.ok(r.reasons.includes('dataset checksum changed'));
});

test('a guard stop makes the trial invalid', () => {
  assert.equal(trial({ guard: { code: 'sustained-paging' } }).valid, false);
});

test('CSV parsing reads failures, drops and failed statuses', () => {
  const csv = 'metric_name,timestamp,metric_value,status\nqa_failure_rate,1000,1,\nqa_failure_rate,1001,0,\ndropped_iterations,1002,2,\nhttp_reqs,1003,1,503\nhttp_reqs,1004,1,200\n';
  const p = parsePoints(csv);
  assert.deepEqual(p.ops, [{ t: 1000, ok: false }, { t: 1001, ok: true }]);
  assert.deepEqual(p.dropped, [1002, 1002]); assert.deepEqual(p.statuses, { 503: 1 });
});
