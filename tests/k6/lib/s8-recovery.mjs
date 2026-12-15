export const S8_ACCEPTANCE = Object.freeze({
  targetRecoverySeconds: 60,
  maximumRecoverySeconds: 180,
  baselineP95Tolerance: 0.1,
  minimumSuccessfulThroughputRatio: 0.9,
  maximumRecoveryErrorRateExclusive: 0.01,
  maximumHikariPendingConnections: 0,
  maximumNewHikariConnectionTimeouts: 0,
  stabilityWindowSeconds: 30,
  stabilitySampleIntervalSeconds: 5,
  repetitionsPerProtocol: 3,
});

const finite = value => typeof value === 'number' && Number.isFinite(value);
const missing = reason => ({ status: 'not-verified', recoverySeconds: null, targetMet: false, reasons: [reason] });

export function getS8Phase(elapsedSeconds, settings) {
  const warmupEnd = settings.warmupSeconds;
  const baselineEnd = warmupEnd + settings.baselineSeconds;
  const saturationStart = baselineEnd + settings.rampUpSeconds;
  const saturationEnd = saturationStart + settings.saturationSeconds;
  const recoveryStart = saturationEnd + settings.rampDownSeconds;
  if (elapsedSeconds < warmupEnd) return { phase: 'warmup', recoveryWindow: null };
  if (elapsedSeconds < baselineEnd) return { phase: 'baseline', recoveryWindow: null };
  if (elapsedSeconds < saturationStart) return { phase: 'ramp-up', recoveryWindow: null };
  if (elapsedSeconds < saturationEnd) return { phase: 'saturation', recoveryWindow: null };
  if (elapsedSeconds < recoveryStart) return { phase: 'ramp-down', recoveryWindow: null };
  const recoveryElapsed = elapsedSeconds - recoveryStart;
  if (recoveryElapsed >= settings.recoverySeconds) return { phase: 'complete', recoveryWindow: null };
  return {
    phase: 'recovery',
    recoveryWindow: `w${Math.floor(recoveryElapsed / S8_ACCEPTANCE.stabilityWindowSeconds) + 1}`,
  };
}

function getTaggedValues(metrics, name, tags) {
  const expected = Object.entries(tags);
  const match = Object.entries(metrics ?? {}).find(([key]) => {
    if (!key.startsWith(`${name}{`) || !key.endsWith('}')) return false;
    const actual = Object.fromEntries(key.slice(name.length + 1, -1).split(',').map(part => {
      const [tag, ...value] = part.split(':');
      return [tag, value.join(':')];
    }));
    return Object.keys(actual).length===expected.length && expected.every(([tag, value]) => actual[tag] === String(value));
  });
  return match?.[1]?.values ?? null;
}

export function summarizeS8PhaseMetrics(metrics, settings) {
  const summarizePhase = (phase, durationSeconds, recoveryWindow = null) => {
    const tags = { phase, ...(recoveryWindow ? { recovery_window: recoveryWindow } : {}) };
    const operations = getTaggedValues(metrics, 'qa_operations', tags);
    const successes = getTaggedValues(metrics, 'qa_successes', tags);
    const failures = getTaggedValues(metrics, 'qa_failure_rate', tags);
    const dataIntegrity = getTaggedValues(metrics, 'qa_data_integrity_errors', tags);
    const latency = getTaggedValues(metrics, 'qa_operation_ms', tags);
    const bodyBytes = getTaggedValues(metrics, 'qa_http_response_body_bytes', tags);
    return {
      durationSeconds,
      operations: operations?.count ?? null,
      successfulOperations: successes?.count ?? null,
      totalRps: operations?.count == null ? null : operations.count / durationSeconds,
      successfulRps: successes?.count == null ? null : successes.count / durationSeconds,
      errorRate: failures?.rate ?? null,
      dataIntegrityErrors: dataIntegrity?.count ?? null,
      p90Ms: latency?.['p(90)'] ?? null,
      p95Ms: latency?.['p(95)'] ?? null,
      p99Ms: latency?.['p(99)'] ?? null,
      averageHttpResponseBodyBytes: bodyBytes?.avg ?? null,
    };
  };
  return {
    baseline: summarizePhase('baseline', settings.baselineSeconds),
    saturation: summarizePhase('saturation', settings.saturationSeconds),
    recoveryWindows: Array.from({ length: settings.recoverySeconds / S8_ACCEPTANCE.stabilityWindowSeconds }, (_, index) => ({
      id: `w${index + 1}`,
      ...summarizePhase('recovery', S8_ACCEPTANCE.stabilityWindowSeconds, `w${index + 1}`),
    })),
  };
}

function metricPasses(window, baseline, telemetry) {
  const errors = [];
  if (!finite(window?.p95Ms)) return { verified: false, errors: ['Recovery p95 telemetry is missing.'] };
  if (!finite(window?.successfulRps)) return { verified: false, errors: ['Recovery successful-throughput metric is missing.'] };
  if (!finite(window?.errorRate)) return { verified: false, errors: ['Recovery QA error-rate metric is missing.'] };
  if (!Number.isInteger(window?.dataIntegrityErrors)) return { verified: false, errors: ['Recovery data-integrity metric is missing.'] };
  if (!Array.isArray(telemetry) || telemetry.length < 5) {
    return { verified: false, errors: ['Recovery resource telemetry needs at least five samples in the 30-second window.'] };
  }
  const ordered = [...telemetry].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const times = ordered.map(sample => Date.parse(sample.timestamp));
  if (times.some(time => !Number.isFinite(time)) || (times.at(-1) - times[0]) / 1000 < 25) {
    return { verified: false, errors: ['Recovery resource samples do not cover the 30-second stability window.'] };
  }
  if (times.slice(1).some((time, index) => time <= times[index] || time - times[index] > 10000)) {
    return { verified: false, errors: ['Recovery telemetry has a sampling gap greater than 10 seconds.'] };
  }
  const timeoutValues = ordered.map(sample => sample.hikariConnectionTimeouts).filter(finite);
  if (timeoutValues.length !== ordered.length) {
    return { verified: false, errors: ['Hikari connection-timeout counter is unavailable in the recovery window.'] };
  }
  const pendingValues = ordered.map(sample => sample.hikariPending).filter(finite);
  if (pendingValues.length !== ordered.length) {
    return { verified: false, errors: ['Hikari pending-connection gauge is unavailable in the recovery window.'] };
  }
  if (ordered.some(sample => sample.monitorError)) {
    return { verified: false, errors: ['Host/container/Prometheus/readiness sampling reported an error.'] };
  }
  if (ordered.some(sample => sample.containerEvidence !== true)) {
    return { verified: false, errors: ['Container health/restart/OOM evidence is incomplete.'] };
  }
  if (ordered.some(sample => typeof sample.readiness !== 'string')) {
    return { verified: false, errors: ['Backend readiness samples are unavailable.'] };
  }
  if (ordered.some(sample => sample.readiness !== 'UP')) {
    errors.push('Backend readiness was not UP for every recovery sample.');
  }
  if (ordered.some(sample => sample.oomKilled === true)) errors.push('A container OOM was observed.');
  if (ordered.some(sample => sample.containerRestarted === true)) errors.push('A container restart was observed.');
  if (pendingValues.some(value => value > S8_ACCEPTANCE.maximumHikariPendingConnections)) {
    errors.push('Hikari pending connections were non-zero.');
  }
  if (timeoutValues.at(-1) < timeoutValues[0]) {
    return { verified: false, errors: ['Hikari timeout counter reset or decreased; its delta is unverifiable.'] };
  }
  if (timeoutValues.some((value,i)=>i>0 && value<timeoutValues[i-1])) {
    return { verified:false, errors:['Hikari timeout counter reset during recovery.'] };
  }
  if (timeoutValues.at(-1) - timeoutValues[0] > S8_ACCEPTANCE.maximumNewHikariConnectionTimeouts) {
    errors.push('A new Hikari connection timeout occurred during recovery validation.');
  }
  if (window.p95Ms > baseline.p95Ms * (1 + S8_ACCEPTANCE.baselineP95Tolerance)) {
    errors.push('Recovery p95 exceeded the same-protocol baseline by more than 10%.');
  }
  if (window.successfulRps < baseline.successfulRps * S8_ACCEPTANCE.minimumSuccessfulThroughputRatio) {
    errors.push('Recovery successful throughput was below 90% of baseline.');
  }
  if (window.errorRate >= S8_ACCEPTANCE.maximumRecoveryErrorRateExclusive) {
    errors.push('Recovery QA error rate was not below 1%.');
  }
  if (window.dataIntegrityErrors !== 0) errors.push('A data-integrity error occurred during recovery.');
  return { verified: true, errors };
}

export function evaluateS8Run(input) {
  if (!input?.run) {
    return missing('Run record or k6 exit code is unavailable.');
  }
  if (input.run.recoveryAlert) return {status:'invalid-experiment',recoverySeconds:null,targetMet:false,reasons:['Host recovery alarm']};
  const hostStop = input?.run?.safetyStop && [
    'host-memory-low', 'sustained-paging', 'host-cpu-saturated', 'load-generator-saturated',
    'no-stable-window', 'monitor-unavailable', 'resource-monitor-error',
  ].includes(input.run.safetyStop.code);
  if (hostStop) {
    return { status: 'invalid-experiment', recoverySeconds: null, targetMet: false,
      reasons: [`Host/resource safety stop: ${input.run.safetyStop.code}.`] };
  }
  if (['container-failure', 'backend-not-ready'].includes(input?.run?.safetyStop?.code)) {
    return { status: 'failed', recoverySeconds: null, targetMet: false,
      reasons: [`Backend readiness or container stability criterion failed: ${input.run.safetyStop.reason ?? input.run.safetyStop.code}.`] };
  }
  if (!Number.isInteger(input.run.exitCode)) {
    return missing('k6 exit code is unavailable.');
  }
  if (input.run.exitCode !== 0) {
    return { status: 'failed', recoverySeconds: null, targetMet: false,
      reasons: [`k6 exited with code ${input.run.exitCode}.`] };
  }
  const phases = input?.phaseMetrics;
  const baseline = phases?.baseline;
  const saturation = phases?.saturation;
  if (!baseline || !saturation || !finite(baseline.p95Ms) || !finite(baseline.successfulRps)
      || baseline.successfulRps <= 0 || !finite(saturation.p95Ms) || !finite(saturation.successfulRps)) {
    return missing('Baseline or saturation phase metrics are incomplete.');
  }
  const windows = phases.recoveryWindows;
  if (!Array.isArray(windows) || windows.length !== 6) {
    return missing('All six 30-second recovery metric windows (up to 180 seconds) are required.');
  }
  let firstPassingEnd = null;
  const windowResults = [];
  for (let index = 0; index < windows.length; index++) {
    const window = windows[index];
    if (window.id !== `w${index + 1}`) {
      return missing('Recovery metric windows are missing, duplicated, or out of order.');
    }
    const telemetry = input.resourceWindows?.[window.id];
    const result = metricPasses(window, baseline, telemetry);
    windowResults.push({ id: window.id, verified: result.verified, passed: result.verified && result.errors.length === 0, reasons: result.errors });
    if (result.verified && result.errors.length === 0 && firstPassingEnd === null) {
      firstPassingEnd = (index + 1) * S8_ACCEPTANCE.stabilityWindowSeconds;
    }
  }
  if (firstPassingEnd === null) {
    const unverified = windowResults.filter(window => !window.verified);
    if (unverified.length) {
      return { status: 'not-verified', recoverySeconds: null, targetMet: false, windowResults,
        reasons: unverified.flatMap(window => [`${window.id}: ${window.reasons.join(' ')}`]) };
    }
    return { status: 'failed', recoverySeconds: null, targetMet: false, windowResults,
      reasons: windowResults.flatMap(window => window.reasons.map(reason => `${window.id}: ${reason}`)) };
  }
  return {
    status: 'passed',
    recoverySeconds: firstPassingEnd,
    targetMet: firstPassingEnd <= S8_ACCEPTANCE.targetRecoverySeconds,
    targetRecoverySeconds: S8_ACCEPTANCE.targetRecoverySeconds,
    maximumRecoverySeconds: S8_ACCEPTANCE.maximumRecoverySeconds,
    windowResults,
    reasons: firstPassingEnd <= S8_ACCEPTANCE.targetRecoverySeconds
      ? ['The full 30-second recovery window met every acceptance criterion by the 60-second target.']
      : ['Acceptance recovered within 180 seconds, but the 60-second target was missed.'],
  };
}

export function evaluateS8Artifacts(summary, run, resourceSamples) {
  if (!summary || summary.config?.scenario !== 'S8' || summary.config?.profile !== 's8'
      || summary.config?.official !== true || summary.evidence !== 'backend') {
    return missing('Official S8 backend summary metadata is incomplete or invalid.');
  }
  if (typeof summary.status !== 'string' || typeof summary.thresholdsPassed !== 'boolean'
      || !Number.isInteger(summary.incompleteOperations) || !Number.isInteger(summary.totalOperations)) {
    return missing('The k6 summary is missing run status, threshold, or operation-count evidence.');
  }
  if (summary.status !== 'completed' || summary.thresholdsPassed !== true
      || summary.incompleteOperations !== 0 || summary.totalOperations <= 0) {
    return {
      status: 'failed', recoverySeconds: null, targetMet: false,
      reasons: ['The k6 summary is failed, incomplete, or has no measured operations.'],
    };
  }
  if (!run || run.runId !== summary.runId) {
    return missing('Run record is missing or does not match the summary run ID.');
  }
  const baselineContainers = new Map();
  for (const sample of resourceSamples.filter(entry => entry.phase === 'preflight')) {
    for (const container of sample.containers ?? []) {
      if (!baselineContainers.has(container.name)) baselineContainers.set(container.name, container.restartCount);
    }
  }
  const recoverySamples = resourceSamples.filter(sample => sample.phase === 's8_recovery');
  const resourceWindows = {};
  for (let index = 1; index <= 6; index++) {
    const id = `w${index}`;
    resourceWindows[id] = recoverySamples.filter(sample => sample.recoveryWindow === id).map(sample => {
      const metricValue = name => {
        const matching=(sample.hikariMetrics ?? []).filter(item=>item.metric===name);
        if(matching.length!==1 || matching[0].value==null || matching[0].value==='') return null;
        const metric=matching[0];
        const value = Number(metric?.value);
        return Number.isFinite(value) ? value : null;
      };
      return {
        timestamp: sample.timestamp,
        readiness: sample.readiness,
        containerEvidence: (sample.containers ?? []).length > 0
          && new Set(sample.containers.map(c=>c.name)).size===baselineContainers.size
          && (sample.containers ?? []).length === baselineContainers.size,
        hikariPending: metricValue('hikaricp_connections_pending'),
        hikariConnectionTimeouts: metricValue('hikaricp_connections_timeout_total'),
        monitorError: sample.monitorError ?? sample.prometheusError ?? sample.readinessFailure ?? null,
        oomKilled: (sample.containers ?? []).some(container => container.oomKilled === true),
        containerRestarted: (sample.containers ?? []).some(container =>
          container.status !== 'running' || container.health === 'unhealthy'
          || !baselineContainers.has(container.name)
          || container.restartCount > baselineContainers.get(container.name)),
      };
    });
  }
  return evaluateS8Run({
    run,
    phaseMetrics: summary.phaseMetrics,
    resourceWindows,
  });
}

export function evaluateS8Campaign(runs) {
  const protocols = ['rest', 'graphql', 'grpc'];
  return Object.fromEntries(protocols.map(protocol => {
    const protocolRuns = runs.filter(run => run.protocol === protocol);
    const uniqueIds = new Set(protocolRuns.map(run => run.runId).filter(Boolean));
    if (protocolRuns.length !== S8_ACCEPTANCE.repetitionsPerProtocol || uniqueIds.size !== protocolRuns.length) {
      return [protocol, { status: 'not-verified', repetitions: protocolRuns.length,
        reasons: [`Exactly three distinct run IDs are required for ${protocol}.`] }];
    }
    const results = protocolRuns.map(run => ({ runId: run.runId, ...evaluateS8Run(run) }));
    return [protocol, {
      status: results.every(result => result.status === 'passed') ? 'passed'
        : results.some(result => result.status === 'failed') ? 'failed'
          : results.some(result => result.status === 'invalid-experiment') ? 'invalid-experiment' : 'not-verified',
      repetitions: results.length,
      targetMet: results.every(result => result.status === 'passed' && result.targetMet),
      results,
    }];
  }));
}

// Request explicit submetrics from k6. Tags alone are not summary entries.
export function phaseThresholds(protocol) {
  const metrics = {
    qa_operations:'count>0', qa_successes:'count>=0', qa_failure_rate:'rate>=0',
    qa_data_integrity_errors:'count>=0', qa_operation_ms:'p(95)>=0',
  };
  if(protocol!=='grpc') metrics.qa_http_response_body_bytes='avg>=0';
  const filters=['phase:baseline','phase:saturation',
    ...Array.from({length:6},(_,i)=>'phase:recovery,recovery_window:w'+(i+1))];
  const thresholds={qa_operations:['count>0']};
  for(const filter of filters){
    for(const [key,condition] of Object.entries(metrics)){
      thresholds[key+'{'+filter+'}']=[condition];
    }
  }
  return thresholds;
}
