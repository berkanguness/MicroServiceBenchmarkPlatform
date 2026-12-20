import { sleep } from 'k6';
import exec from 'k6/execution';
import { Counter, Rate, Trend } from 'k6/metrics';
import { config, k6Scenario } from './lib/config.mjs';
import { getS8Phase, summarizeS8PhaseMetrics, phaseThresholds } from './lib/s8-recovery.mjs';
import { patientId, validate } from './lib/contract.mjs';
import { createGrpcInspector } from './lib/grpc-inspection.mjs';
import { connectGrpc, disconnectGrpc, loadGrpcSchema, requestGrpc } from './lib/grpc-client.js';
import { operationScenario } from './lib/workload.mjs';

loadGrpcSchema();
const c = config({ ...__ENV, PROTOCOL: 'grpc' });
const inspectGrpc = createGrpcInspector();
const started = new Counter('qa_started');
const operations = new Counter('qa_operations');
const successes = new Counter('qa_successes');
const timeouts = new Rate('qa_timeout_rate');
const failures = new Rate('qa_failure_rate');
const dataIntegrityErrors = new Counter('qa_data_integrity_errors');
const reasons = new Counter('qa_failure_reasons');
const latency = new Trend('qa_operation_ms', true);
const connectionSetup = new Trend('qa_connection_setup_ms', true);
const queryTypeTags = c.scenario === 'S5' ? workload => ({ query_type: workload }) : () => ({});

export const options = {
  scenarios: { benchmark: k6Scenario(c) },
  thresholds: c.s8 ? phaseThresholds(c.protocol) : c.profile === 'high' || c.profile === 'spike' || c.profile === 'arrival-rate'
    ? { qa_operations: ['count>0'] }
    : { qa_operations: ['count>0'], qa_failure_rate: ['rate==0'] },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  discardResponseBodies: false,
  tags: { protocol: 'grpc', workload: c.scenario, profile: c.profile, run_id: __ENV.RUN_ID || 'local-shakedown' },
};

export default function () {
  const sinceStart = (Date.now() - exec.scenario.startTime) / 1000;
  const workload = c.scenario === 'S8' || c.scenario === 'S10' ? 'S1'
    : c.scenario === 'S9' ? c.operation : operationScenario(c.scenario, exec.scenario.iterationInTest, c.mix);
  const s8Phase = c.s8 ? getS8Phase(sinceStart, { ...c.s8, warmupSeconds: c.warmup }) : null;
  const measured = c.s8
    ? ['baseline', 'saturation', 'recovery'].includes(s8Phase.phase)
    : sinceStart >= c.warmup && sinceStart < c.warmup + c.seconds;
  const tags = { ...queryTypeTags(workload),
    ...(c.scenario === 'S10' ? { connection_mode: c.connectionMode } : {}),
    ...(c.s8 && measured ? { phase: s8Phase.phase, ...(s8Phase.recoveryWindow ? { recovery_window: s8Phase.recoveryWindow } : {}) } : {}) };
  if (measured) started.add(1, { ...queryTypeTags(workload), ...tags });
  let connectionStartedAt = null;
  const start = Date.now();
  if (c.scenario === 'S10' && c.connectionMode === 'fresh') {
    disconnectGrpc();
    connectionStartedAt = Date.now();
    connectGrpc(c.grpcUrl, c.timeout);
  } else {
    if (__ITER === 0) {
      connectionStartedAt = Date.now();
      connectGrpc(c.grpcUrl, c.timeout);
      if (measured && c.scenario === 'S10') {
        connectionSetup.add(Date.now() - connectionStartedAt, { connection_mode: c.connectionMode, phase: measured ? 'measurement' : 'warmup' });
      }
    }
  }
  if (c.scenario === 'S10' && c.connectionMode === 'fresh' && measured) {
    connectionSetup.add(Date.now() - connectionStartedAt, { connection_mode: c.connectionMode, phase: 'measurement' });
  }
  const response = requestGrpc(workload, patientId(workload), c.timeout);
  const elapsed = Date.now() - start;
  if (c.scenario === 'S10' && c.connectionMode === 'fresh') disconnectGrpc();
  // Open-model S9: also inspect during warmup (results discarded) so the per-VU validation is already warm
  // at the measurement boundary. Without this, the first measured responses stalled k6 for ~2 s and dropped iterations.
  if (!measured && c.profile === 'arrival-rate') inspectGrpc(response, workload);
  if (measured) {
    const { result, contentValid } = inspectGrpc(response, workload);
    timeouts.add(result.reason === 'grpc_status_4', tags);
    const ok = contentValid;
    const workloadTags = { ...queryTypeTags(workload), ...tags };
    operations.add(1, workloadTags);
    successes.add(ok ? 1 : 0, workloadTags);
    failures.add(!ok, workloadTags);
    latency.add(elapsed, workloadTags);
    const invalidData = result.ok && !contentValid;
    if (c.s8) dataIntegrityErrors.add(invalidData ? 1 : 0, workloadTags);
    if (!ok) reasons.add(1, { ...workloadTags, reason: result.ok ? 'invalid_content' : result.reason });
  }
  if (c.pause) sleep(c.pause);
}

export function handleSummary(data) {
  const count = name => data.metrics[name]?.values?.count ?? null;
  const phaseMetrics = c.s8 ? summarizeS8PhaseMetrics(data.metrics, c.s8) : null;
  const incompleteOperations = count('qa_started') === null ? null : count('qa_started') - (count('qa_operations') || 0);
  const thresholdsPassed = Object.values(data.metrics).every(m => Object.values(m.thresholds || {}).every(t => t.ok === true));
  const summary = {
    schemaVersion: 2, evidence: __ENV.EVIDENCE || 'backend',
    status: incompleteOperations === 0 && thresholdsPassed ? 'completed' : 'failed-or-incomplete',
    thresholdsPassed, startedOperations: count('qa_started'), incompleteOperations,
    runId: __ENV.RUN_ID || null, gitSha: __ENV.GIT_SHA || null, datasetChecksum: __ENV.DATASET_CHECKSUM || null,
    environmentRecordSha256: __ENV.ENVIRONMENT_SHA256 || null,
    k6Version: __ENV.K6_VERSION || null,
    config: c, measurementBoundary: 'Requests started inside measurement window; completion may extend into graceful stop. Interrupted iterations must be reviewed. Use qa_* for measurement.',
    totalOperations: count('qa_operations'), successfulOperations: count('qa_successes'),
    totalRps: count('qa_operations') === null ? null : count('qa_operations') / c.seconds,
    successfulRps: count('qa_successes') === null ? null : count('qa_successes') / c.seconds,
    targetIterationsPerSecond: c.profile === 'arrival-rate' ? c.arrivalRate : null,
    scheduledMeasurementIterations: c.profile === 'arrival-rate' ? c.arrivalRate * c.seconds : null,
    actualMeasurementIterationRate: count('qa_started') === null ? null : count('qa_started') / c.seconds,
    arrivalRateAttainmentPercent: c.profile === 'arrival-rate' && c.arrivalRate > 0
      ? count('qa_started') / (c.arrivalRate * c.seconds) * 100 : null,
    droppedIterations: data.metrics.dropped_iterations?.values?.count ?? null,
    droppedIterationsScope: 'whole-run',
    measurementStartDeficit: c.profile === 'arrival-rate' && count('qa_started') !== null
      ? Math.max(0, c.arrivalRate * c.seconds - count('qa_started')) : null,
    measurementDroppedIterations: null,
    cpu: null, ramMiB: null, networkBytes: null, serializationMs: null, protobufSerializedBytes: null,
    phaseMetrics,
    data,
  };
  return { [__ENV.SUMMARY_PATH || 'load-summary.json']: JSON.stringify(summary, null, 2),
    stdout: `QA grpc/${c.scenario}/${c.profile}: total=${summary.totalOperations}, success=${summary.successfulOperations}. Protobuf size and CPU/RAM/network require separate measurements.\n` };
}
