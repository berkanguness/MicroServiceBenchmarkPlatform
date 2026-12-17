import test from 'node:test';
import assert from 'node:assert/strict';
import {
  S8_ACCEPTANCE, getS8Phase, summarizeS8PhaseMetrics,
  evaluateS8Run, evaluateS8Campaign, evaluateS8Artifacts,
} from '../lib/s8-recovery.mjs';
import { config } from '../lib/config.mjs';

const settings = {
  warmupSeconds: 30, baselineSeconds: 60, rampUpSeconds: 10,
  saturationSeconds: 60, rampDownSeconds: 1, recoverySeconds: 180,
};

function phaseMetrics(overrides = {}) {
  const baseline = { p95Ms: 100, successfulRps: 100, operations: 6000, successfulOperations: 6000,
    errorRate: 0, dataIntegrityErrors: 0 };
  const saturation = { p95Ms: 900, successfulRps: 70, errorRate: 0.2, dataIntegrityErrors: 0 };
  const recoveryWindows = Array.from({ length: 6 }, (_, index) => ({
    id: `w${index + 1}`, durationSeconds: 30, p95Ms: 110, successfulRps: 90,
    errorRate: 0.009, dataIntegrityErrors: 0,
  }));
  return {
    baseline: { ...baseline, ...(overrides.baseline ?? {}) },
    saturation: { ...saturation, ...(overrides.saturation ?? {}) },
    recoveryWindows: recoveryWindows.map((window, index) => ({
      ...window, ...(overrides.windows?.[index] ?? {}),
    })),
  };
}

function telemetry(overrides = {}) {
  return Array.from({ length: 6 }, (_, index) => ({
    timestamp: new Date(Date.UTC(2026, 11, 14, 0, 0, index * 5)).toISOString(),
    readiness: 'UP', hikariPending: 0, hikariConnectionTimeouts: 4,
    containerEvidence: true, containerRestarted: false, oomKilled: false,
    ...(overrides[index] ?? {}),
  }));
}

function validRun(overrides = {}) {
  return {
    run: { runId: 'run-1', exitCode: 0, safetyStop: null },
    phaseMetrics: phaseMetrics(),
    resourceWindows: Object.fromEntries(Array.from({ length: 6 }, (_, index) => [
      `w${index + 1}`, telemetry(),
    ])),
    ...overrides,
  };
}

test('S8 phase boundaries separate warmup, baseline, saturation and recovery windows', () => {
  assert.equal(getS8Phase(29, settings).phase, 'warmup');
  assert.deepEqual(getS8Phase(30, settings), { phase: 'baseline', recoveryWindow: null });
  assert.equal(getS8Phase(90, settings).phase, 'ramp-up');
  assert.equal(getS8Phase(100, settings).phase, 'saturation');
  assert.equal(getS8Phase(160, settings).phase, 'ramp-down');
  assert.deepEqual(getS8Phase(161, settings), { phase: 'recovery', recoveryWindow: 'w1' });
  assert.deepEqual(getS8Phase(191, settings), { phase: 'recovery', recoveryWindow: 'w2' });
  assert.equal(getS8Phase(341, settings).phase, 'complete');
});

test('S8 config fixes a separate 5-VU baseline, 200-VU saturation and six recovery windows', () => {
  const env = {
    WORKLOAD: 'S8', PROFILE: 's8', PROTOCOL: 'rest', WARMUP_SECONDS: '30',
    S8_BASELINE_VUS: '5', S8_BASELINE_SECONDS: '60', S8_RAMP_UP_SECONDS: '10',
    S8_SATURATION_VUS: '200', S8_SATURATION_SECONDS: '60',
    S8_RAMP_DOWN_SECONDS: '1', S8_RECOVERY_SECONDS: '180',
    RUN_ID: 's8-test', GIT_SHA: 'a'.repeat(40), DATASET_CHECKSUM: 'b'.repeat(64),
    READY_FOR_MEASUREMENT: 'yes', EVIDENCE: 'backend',
  };
  const result = config(env);
  assert.equal(result.vus, 5);
  assert.equal(result.seconds, 300);
  assert.equal(result.s8.saturationVus, 200);
  assert.equal(result.stages.reduce((sum, stage) => sum + stage.seconds, 0), 311);
  assert.throws(() => config({ ...env, S8_SATURATION_VUS: '201' }));
  assert.throws(() => config({ ...env, S8_RECOVERY_SECONDS: '150' }));
  assert.throws(() => config({ ...env, PROFILE: 'capacity' }));
});

test('k6 phase metric tags keep baseline, saturation and recovery windows distinct', () => {
  const metrics = {
    'qa_operations{phase:baseline}': { values: { count: 6000 } },
    'qa_successes{phase:baseline}': { values: { count: 5900 } },
    'qa_failure_rate{phase:baseline}': { values: { rate: 1 / 60 } },
    'qa_data_integrity_errors{phase:baseline}': { values: { count: 0 } },
    'qa_operation_ms{phase:baseline}': { values: { 'p(90)': 90, 'p(95)': 100, 'p(99)': 120 } },
    'qa_operations{phase:saturation}': { values: { count: 1000 } },
    'qa_successes{phase:saturation}': { values: { count: 800 } },
    'qa_failure_rate{phase:saturation}': { values: { rate: 0.2 } },
    'qa_data_integrity_errors{phase:saturation}': { values: { count: 0 } },
    'qa_operation_ms{phase:saturation}': { values: { 'p(95)': 900 } },
    'qa_operations{phase:recovery,recovery_window:w1}': { values: { count: 3000 } },
    'qa_successes{phase:recovery,recovery_window:w1}': { values: { count: 2700 } },
    'qa_failure_rate{phase:recovery,recovery_window:w1}': { values: { rate: 0.1 } },
    'qa_data_integrity_errors{phase:recovery,recovery_window:w1}': { values: { count: 0 } },
    'qa_operation_ms{phase:recovery,recovery_window:w1}': { values: { 'p(95)': 109 } },
  };
  const summary = summarizeS8PhaseMetrics(metrics, settings);
  assert.equal(summary.baseline.p95Ms, 100);
  assert.equal(summary.baseline.p90Ms, 90);
  assert.equal(summary.baseline.p99Ms, 120);
  assert.equal(summary.baseline.totalRps, 100);
  assert.equal(summary.baseline.successfulRps, 5900 / 60);
  assert.equal(summary.saturation.errorRate, 0.2);
  assert.equal(summary.recoveryWindows[0].p95Ms, 109);
  assert.equal(summary.recoveryWindows[0].successfulRps, 90);
  assert.equal(summary.recoveryWindows[0].errorRate, 0.1);
  assert.equal(summary.recoveryWindows[1].p95Ms, null);
});

test('S8 accepts the specified boundary values after one stable 30-second recovery window', () => {
  const result = evaluateS8Run(validRun());
  assert.equal(result.status, 'passed');
  assert.equal(result.recoverySeconds, 30);
  assert.equal(result.targetMet, true);
  assert.equal(S8_ACCEPTANCE.maximumRecoverySeconds, 180);
});

test('S8 uses only recovery-phase errors; saturation errors do not contaminate recovery', () => {
  const result = evaluateS8Run(validRun({
    phaseMetrics: phaseMetrics({ saturation: { errorRate: 0.75 } }),
  }));
  assert.equal(result.status, 'passed');
  assert.equal(result.recoverySeconds, 30);
});

test('S8 recovery time is the end of the first stable 30-second window from baseline load restoration', () => {
  const result = evaluateS8Run(validRun({
    phaseMetrics: phaseMetrics({ windows: [
      { p95Ms: 111 },
      { p95Ms: 111 },
      { errorRate: 0.01 },
      {},
      {},
      {},
    ] }),
  }));
  assert.equal(result.status, 'passed');
  assert.equal(result.recoverySeconds, 120);
  assert.equal(result.targetMet, false);
  assert.match(result.reasons[0], /60-second target was missed/);
});

test('S8 fails verified recovery threshold breaches and does not treat them as missing evidence', () => {
  for (const change of [
    { windows: [{ p95Ms: 111 }] },
    { windows: [{ successfulRps: 89.99 }] },
    { windows: [{ errorRate: 0.01 }] },
    { windows: [{ dataIntegrityErrors: 1 }] },
  ]) {
    const failingWindow = change.windows[0];
    const result = evaluateS8Run(validRun({
      phaseMetrics: phaseMetrics({
        windows: Array.from({ length: 6 }, () => failingWindow),
      }),
      resourceWindows: Object.fromEntries(Array.from({ length: 6 }, (_, index) => [
        `w${index + 1}`, telemetry(),
      ])),
    }));
    assert.equal(result.status, 'failed');
  }
  const pending = telemetry({ 2: { hikariPending: 1 } });
  assert.equal(evaluateS8Run(validRun({
    resourceWindows: Object.fromEntries(Array.from({ length: 6 }, (_, index) => [
      `w${index + 1}`, pending,
    ])),
  })).status, 'failed');
  const newTimeout = telemetry({ 5: { hikariConnectionTimeouts: 5 } });
  assert.equal(evaluateS8Run(validRun({
    resourceWindows: Object.fromEntries(Array.from({ length: 6 }, (_, index) => [
      `w${index + 1}`, newTimeout,
    ])),
  })).status, 'failed');
});

test('S8 reports missing monitoring, data, or window coverage as not verified', () => {
  const missingMetrics = phaseMetrics({ windows: [{ p95Ms: null }] });
  const missingEveryWindow = phaseMetrics({
    windows: Array.from({ length: 6 }, () => ({ p95Ms: null })),
  });
  assert.equal(evaluateS8Run(validRun({
    phaseMetrics: missingEveryWindow,
  })).status, 'not-verified');
  assert.equal(evaluateS8Run(validRun({
    run: { runId: 'run-1' },
  })).status, 'not-verified');
  assert.equal(evaluateS8Run(validRun({
    phaseMetrics: missingMetrics,
  })).status, 'passed');
  assert.equal(evaluateS8Run(validRun({
    phaseMetrics: phaseMetrics({
      windows: Array.from({ length: 6 }, () => ({ p95Ms: 111 })),
    }),
  })).status, 'failed');
  const missingFirstWindow = evaluateS8Run(validRun({
    resourceWindows: Object.fromEntries(Array.from({ length: 6 }, (_, index) => [
      `w${index + 1}`, index === 0 ? telemetry().slice(0, 2) : telemetry(),
    ])),
  }));
  assert.equal(missingFirstWindow.status, 'passed');
  assert.equal(missingFirstWindow.recoverySeconds, 60);
  assert.equal(evaluateS8Run(validRun({
    resourceWindows: Object.fromEntries(Array.from({ length: 6 }, (_, index) => [
      `w${index + 1}`, [],
    ])),
  })).status, 'not-verified');
  const samplingGap = telemetry({ 3: { timestamp: new Date(Date.UTC(2026, 11, 14, 0, 1, 0)).toISOString() } });
  assert.equal(evaluateS8Run(validRun({
    resourceWindows: Object.fromEntries(Array.from({ length: 6 }, (_, index) => [
      `w${index + 1}`, samplingGap,
    ])),
  })).status, 'not-verified');
});

test('S8 distinguishes host-safety invalidation from backend recovery failure', () => {
  const hostStopped = evaluateS8Run(validRun({
    run: { safetyStop: { code: 'sustained-paging' } },
  }));
  assert.equal(hostStopped.status, 'invalid-experiment');
  const backendRestart = evaluateS8Run(validRun({
    run: { safetyStop: { code: 'container-failure', reason: 'backend restarted' } },
  }));
  assert.equal(backendRestart.status, 'failed');
  const backendNotReady = evaluateS8Run(validRun({
    run: { safetyStop: { code: 'backend-not-ready', reason: 'readiness was DOWN' } },
  }));
  assert.equal(backendNotReady.status, 'failed');
  const missingReadiness = telemetry({ 0: { readiness: null } });
  const readiness = evaluateS8Run(validRun({
    resourceWindows: Object.fromEntries(Array.from({ length: 6 }, (_, index) => [
      `w${index + 1}`, missingReadiness,
    ])),
  }));
  assert.equal(readiness.status, 'not-verified');
});

test('S8 campaign requires three distinct runs per protocol and reports each protocol separately', () => {
  const runs = ['rest', 'graphql', 'grpc'].flatMap(protocol => [1, 2, 3].map(repetition => ({
    ...validRun(),
    protocol,
    runId: `${protocol}-${repetition}`,
  })));
  const campaign = evaluateS8Campaign(runs);
  assert.deepEqual(Object.keys(campaign), ['rest', 'graphql', 'grpc']);
  assert.ok(Object.values(campaign).every(result => result.status === 'passed' && result.repetitions === 3));
  assert.equal(evaluateS8Campaign(runs.slice(0, -1)).grpc.status, 'not-verified');
  runs[2].runId = runs[1].runId;
  assert.equal(evaluateS8Campaign(runs).rest.status, 'not-verified');
});

test('S8 artifact adapter requires observed Prometheus and container telemetry', () => {
  const resources = [{
    phase: 'preflight',
    containers: [{ name: 'backend', restartCount: 0 }],
  }];
  for (let index = 0; index < 6; index++) {
    resources.push({
      phase: 's8_recovery', recoveryWindow: 'w1',
      timestamp: new Date(Date.UTC(2026, 11, 14, 0, 0, index * 5)).toISOString(),
      readiness: 'UP',
      containers: [{ name: 'backend', status: 'running', health: 'healthy', restartCount: 0, oomKilled: false }],
      hikariMetrics: [
        { metric: 'hikaricp_connections_pending', value: 0 },
        { metric: 'hikaricp_connections_timeout_total', value: 3 },
      ],
    });
  }
  const summary = {
    runId: 'artifact-test', evidence: 'backend', status: 'completed', thresholdsPassed: true,
    incompleteOperations: 0, totalOperations: 1,
    config: { scenario: 'S8', profile: 's8', official: true }, phaseMetrics: phaseMetrics(),
  };
  const result = evaluateS8Artifacts(summary, { runId: 'artifact-test', exitCode: 0 }, resources);
  assert.equal(result.status, 'passed');
  assert.equal(result.recoverySeconds, 30);
  const missingCounter = resources.map(sample => ({
    ...sample, hikariMetrics: sample.hikariMetrics?.filter(metric => metric.metric !== 'hikaricp_connections_timeout_total'),
  }));
  assert.equal(evaluateS8Artifacts(summary, { runId: 'artifact-test', exitCode: 0 }, missingCounter).status, 'not-verified');
  assert.equal(evaluateS8Artifacts({ ...summary, status: 'failed-or-incomplete' },
    { runId: 'artifact-test', exitCode: 1 }, resources).status, 'failed');
  assert.equal(evaluateS8Artifacts({ ...summary, thresholdsPassed: undefined },
    { runId: 'artifact-test', exitCode: 0 }, resources).status, 'not-verified');
});

test('S8 rejects repeated timestamps and a reset timeout counter',()=>{
  assert.throws(()=>config({WORKLOAD:'S8',PROFILE:'shakedown',WARMUP_SECONDS:'1',DURATION_SECONDS:'2'}));
  for(const changes of [{2:{timestamp:telemetry()[1].timestamp}},{2:{hikariConnectionTimeouts:3}}]){
    const run=validRun();
    run.resourceWindows.w1=telemetry(changes);
    assert.equal(evaluateS8Run(run).windowResults[0].verified,false);
  }
});
