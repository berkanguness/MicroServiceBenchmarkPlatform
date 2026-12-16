import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSummary } from '../summarize.mjs';

function arrivalSummary() {
  return {
    schemaVersion: 2,
    evidence: 'backend',
    config: {
      official: true,
      protocol: 'rest',
      scenario: 'S9',
      profile: 'arrival-rate',
      operation: 'S1',
      arrivalRate: 2,
      preAllocatedVUs: 8,
      maxVUs: 12,
      vus: 8,
      seconds: 120,
      warmup: 30,
      pause: 0,
      timeout: '30s',
    },
    runId: 's9-arrival-rate-1',
    gitSha: 'a'.repeat(40),
    datasetChecksum: 'b'.repeat(64),
    environmentRecordSha256: 'c'.repeat(64),
    k6Version: 'k6 v2.3.0',
    status: 'completed',
    thresholdsPassed: true,
    incompleteOperations: 0,
    startedOperations: 120,
    totalOperations: 120,
    successfulOperations: 118,
    totalRps: 1,
    successfulRps: 118 / 120,
    targetIterationsPerSecond: 2,
    scheduledMeasurementIterations: 240,
    actualMeasurementIterationRate: 1,
    arrivalRateAttainmentPercent: 50,
    droppedIterations: 4,
    data: {
      metrics: {
        qa_operations: { values: { count: 120 } },
        qa_successes: { values: { count: 118 } },
        qa_failure_rate: { values: { rate: 2 / 120 } },
        qa_operation_ms: { values: { 'p(90)': 20, 'p(95)': 30, 'p(99)': 50 } },
        qa_http_response_body_bytes: { values: { avg: 100 } },
        dropped_iterations: { values: { count: 4 } },
      },
    },
  };
}

test('S9 summary preserves target, achieved rate, drops and successful throughput distinctly', () => {
  const summary = arrivalSummary();
  assert.equal(validateSummary(summary), summary);
  assert.equal(summary.totalRps, 1);
  assert.equal(summary.successfulRps, 118 / 120);
  summary.arrivalRateAttainmentPercent = 99;
  assert.throws(() => validateSummary(summary), /arrival-rate outputs/);
});

test('S9 rejects unbounded allocation and does not infer a target from the measured throughput', () => {
  const summary = arrivalSummary();
  summary.config.maxVUs = 201;
  assert.throws(() => validateSummary(summary), /arrival-rate settings/);
  const missingTarget = arrivalSummary();
  missingTarget.targetIterationsPerSecond = null;
  assert.throws(() => validateSummary(missingTarget), /arrival-rate outputs/);
});

test('S10 summaries must identify the connection mode and retain the standard run evidence', () => {
  const summary = {
    ...arrivalSummary(),
    runId: 's10-connection-1',
    config: {
      official: true,
      protocol: 'grpc',
      scenario: 'S10',
      profile: 'connection',
      connectionMode: 'reuse',
      vus: 50,
      seconds: 120,
      warmup: 30,
      pause: 0,
      timeout: '30s',
    },
    startedOperations: 120,
    totalOperations: 120,
    successfulOperations: 120,
    totalRps: 1,
    successfulRps: 1,
    data: {
      metrics: {
        qa_operations: { values: { count: 120 } },
        qa_successes: { values: { count: 120 } },
        qa_failure_rate: { values: { rate: 0 } },
        qa_operation_ms: { values: { 'p(90)': 20, 'p(95)': 30, 'p(99)': 50 } },
      },
    },
  };
  assert.equal(validateSummary(summary), summary);
  summary.config.connectionMode = 'unknown';
  assert.throws(() => validateSummary(summary), /connection settings/);
});

test('invalid timeout, drop counters and inverted latency quantiles fail validation',()=>{
  for(const metric of [{qa_timeout_rate:{values:{rate:0.8}}},{dropped_iterations:{values:{count:3}}},
    {qa_operation_ms:{values:{'p(90)':40,'p(95)':30,'p(99)':55}}}]){
    const s=arrivalSummary();
    Object.assign(s.data.metrics,metric);
    assert.throws(()=>validateSummary(s));
  }
});

test('S9 separates whole-run drops from measurement start deficit',()=>{
  const s=arrivalSummary();
  s.droppedIterationsScope='whole-run';
  s.measurementDroppedIterations=null;
  s.measurementStartDeficit=120;
  assert.equal(validateSummary(s),s);
  s.measurementDroppedIterations=4;
  assert.throws(()=>validateSummary(s),/measurement scope/);
  s.measurementDroppedIterations=null;
  s.measurementStartDeficit=4;
  assert.throws(()=>validateSummary(s),/measurement scope/);
});
