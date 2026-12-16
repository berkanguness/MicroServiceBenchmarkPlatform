// Run: node tests/k6/summarize.mjs path/to/summary.json [more summaries]
// Missing telemetry stays empty; mock/results cannot enter a project comparison.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);
export function validateSummary(r, path = 'summary') {
  if (!isObject(r)) throw new Error(`${path}: summary JSON object required`);
  if (![1, 2].includes(r.schemaVersion)) throw new Error(`${path}: unsupported schemaVersion`);
  if (r.kind === 'http-smoke') throw new Error(`${path}: smoke runs cannot enter benchmark CSV`);
  if (r.evidence !== 'backend') throw new Error(`${path}: mock results cannot enter benchmark CSV`);
  if (!isObject(r.config) || r.config.official !== true || r.config.pilot === true) throw new Error(`${path}: only official measurement summaries allowed`);
  if (['smoke', 'shakedown'].includes(r.config.profile)) throw new Error(`${path}: smoke/shakedown runs cannot enter benchmark CSV`);
  if (!['rest', 'graphql', 'grpc'].includes(r.config.protocol) || !['S1', 'S2', 'S2b', 'S3', 'S5', 'S8', 'S9', 'S10'].includes(r.config.scenario)
      || (r.config.protocol !== 'graphql' && r.config.scenario === 'S2b')) throw new Error(`${path}: malformed protocol/scenario`);
  if ((r.config.scenario === 'S8') !== (r.config.profile === 's8')) throw new Error(`${path}: S8 workload and profile must be selected together`);
  if ((r.config.scenario === 'S9') !== (r.config.profile === 'arrival-rate')) throw new Error(`${path}: S9 workload and arrival-rate profile must be selected together`);
  if ((r.config.scenario === 'S10') !== (r.config.profile === 'connection')) throw new Error(`${path}: S10 workload and connection profile must be selected together`);
  if (r.config.scenario === 'S9' && (!['S1', 'S2'].includes(r.config.operation)
      || !Number.isInteger(r.config.arrivalRate) || r.config.arrivalRate <= 0
      || !Number.isInteger(r.config.preAllocatedVUs) || r.config.preAllocatedVUs <= 0
      || !Number.isInteger(r.config.maxVUs) || r.config.preAllocatedVUs > r.config.maxVUs || r.config.maxVUs > 200
      || r.config.pause !== 0)) throw new Error(`${path}: malformed S9 arrival-rate settings`);
  if (r.config.scenario === 'S10' && (!['reuse', 'fresh'].includes(r.config.connectionMode)
      || !Number.isInteger(r.config.vus) || r.config.vus <= 0 || r.config.vus > 200 || r.config.pause !== 0)) {
    throw new Error(`${path}: malformed S10 connection settings`);
  }
  if (r.config.profile === 's8') {
    const phases = r.phaseMetrics;
    if (r.s8Evaluation?.evaluation?.status !== 'passed') {
      throw new Error(`${path}: S8 requires a passing, evidence-based evaluation before export`);
    }
    if (!isObject(phases?.baseline) || !isObject(phases?.saturation)
        || !Array.isArray(phases.recoveryWindows) || phases.recoveryWindows.length !== 6
        || phases.recoveryWindows.some((window, index) => window.id !== `w${index + 1}`)) {
      throw new Error(`${path}: S8 phase metrics must include baseline, saturation, and six ordered recovery windows`);
    }
  }
  if (r.config.scenario === 'S5') {
    const mix = r.config.mix;
    if (!Array.isArray(mix) || mix.length !== 2
        || mix[0]?.scenario !== 'S1' || mix[1]?.scenario !== 'S2'
        || !Number.isInteger(mix[0]?.percent) || mix[0].percent <= 0
        || !Number.isInteger(mix[1]?.percent) || mix[1].percent <= 0
        || mix[0].percent + mix[1].percent !== 100) throw new Error(`${path}: malformed S5 mix`);
  }
  if (!r.runId || typeof r.runId !== 'string' || !r.gitSha || !r.datasetChecksum) throw new Error(`${path}: runId/gitSha/datasetChecksum required`);
  if (!/^[0-9a-f]{7,40}$/i.test(r.gitSha)) throw new Error(`${path}: malformed gitSha`);
  if (!/^[0-9a-f]{64}$/i.test(r.datasetChecksum)) throw new Error(`${path}: malformed datasetChecksum`);
  if (r.schemaVersion === 2) {
    if (!/^[0-9a-f]{64}$/i.test(r.environmentRecordSha256)) throw new Error(`${path}: malformed environment record SHA-256`);
    if (typeof r.k6Version !== 'string' || !r.k6Version.trim()) throw new Error(`${path}: k6Version required`);
    const { profile, vus, warmup, pause, timeout, seconds, stages, scenario } = r.config;
    if (!['s1-200', 'low', 'high', 'spike', 'capacity', 's8', 'arrival-rate', 'connection'].includes(profile)) throw new Error(`${path}: malformed official profile`);
    if (!Number.isInteger(vus) || vus <= 0 || !Number.isInteger(warmup) || warmup <= 0
        || typeof pause !== 'number' || !Number.isFinite(pause) || pause < 0
        || typeof timeout !== 'string' || !timeout.trim()) throw new Error(`${path}: malformed load parameters`);
    if ((profile === 's1-200' && (scenario !== 'S1' || vus !== 200 || seconds !== 120))
        || (profile === 'low' && vus !== 50) || (profile === 'high' && vus !== 500)) {
      throw new Error(`${path}: profile VUs/duration do not match the defined profile`);
    }
    if (profile === 'arrival-rate' && (!Number.isInteger(r.config.arrivalRate) || r.config.arrivalRate <= 0
        || !Number.isInteger(r.config.preAllocatedVUs) || r.config.preAllocatedVUs !== vus
        || !Number.isInteger(r.config.maxVUs) || r.config.preAllocatedVUs > r.config.maxVUs || r.config.maxVUs > 200
        || !['S1', 'S2'].includes(r.config.operation) || pause !== 0)) {
      throw new Error(`${path}: malformed arrival-rate executor settings`);
    }
    if (profile === 'connection' && (!['reuse', 'fresh'].includes(r.config.connectionMode) || vus > 200 || pause !== 0)) {
      throw new Error(`${path}: malformed connection-reuse experiment settings`);
    }
    if (profile === 'capacity' && vus > 200) throw new Error(`${path}: capacity profile is limited to 200 VUs`);
    if (profile === 's8') {
      const s8 = r.config.s8;
      if (scenario !== 'S8' || !s8 || s8.baselineVus !== vus
          || !Number.isInteger(s8.saturationVus) || s8.saturationVus <= vus || s8.saturationVus > 200
          || !Number.isInteger(s8.baselineSeconds) || s8.baselineSeconds <= 0
          || !Number.isInteger(s8.rampUpSeconds) || s8.rampUpSeconds <= 0
          || !Number.isInteger(s8.saturationSeconds) || s8.saturationSeconds <= 0
          || !Number.isInteger(s8.rampDownSeconds) || s8.rampDownSeconds <= 0
          || s8.recoverySeconds !== 180 || seconds !== s8.baselineSeconds + s8.saturationSeconds + s8.recoverySeconds
          || !Array.isArray(stages) || stages.reduce((total, stage) => total + stage.seconds, 0)
            !== s8.baselineSeconds + s8.rampUpSeconds + s8.saturationSeconds + s8.rampDownSeconds + s8.recoverySeconds) {
        throw new Error(`${path}: malformed S8 phase configuration`);
      }
    }
    if (profile === 'spike' && (!Array.isArray(stages) || !stages.length
        || stages.some(s => !Number.isInteger(s.seconds) || s.seconds <= 0
          || !Number.isInteger(s.target) || s.target < 0)
        || stages.reduce((total, stage) => total + stage.seconds, 0) !== seconds)) {
      throw new Error(`${path}: malformed spike stages or duration`);
    }
  }
  if (r.status !== 'completed' || r.thresholdsPassed !== true || r.incompleteOperations !== 0 || !(r.totalOperations > 0)) {
    throw new Error(`${path}: failed/incomplete run cannot enter comparison CSV; review raw output separately`);
  }
  for (const key of ['startedOperations', 'successfulOperations', 'totalOperations']) {
    if (!Number.isInteger(r[key]) || r[key] < 0) throw new Error(`${path}: malformed ${key}`);
  }
  if (r.successfulOperations > r.totalOperations || r.startedOperations !== r.totalOperations || r.incompleteOperations !== 0) throw new Error(`${path}: inconsistent operation counts`);
  if (!isObject(r.data) || !isObject(r.data.metrics)) throw new Error(`${path}: malformed metrics`);
  const metrics = r.data.metrics;
  const totalMetric = metrics.qa_operations?.values?.count;
  const successfulMetric = metrics.qa_successes?.values?.count;
  const failure = metrics.qa_failure_rate?.values?.rate;
  const operation = r.data.metrics.qa_operation_ms?.values;
  const bodyBytesMetric = metrics.qa_http_response_body_bytes;
  const bodyBytes = bodyBytesMetric?.values?.avg;
  if (r.config.protocol === 'grpc' && bodyBytesMetric !== undefined) throw new Error(`${path}: gRPC summary cannot contain HTTP response body bytes`);
  if (bodyBytesMetric !== undefined && (!isObject(bodyBytesMetric.values)
      || typeof bodyBytes !== 'number' || !Number.isFinite(bodyBytes) || bodyBytes < 0)) {
    throw new Error(`${path}: malformed qa_http_response_body_bytes`);
  }
  if (r.config.protocol !== 'grpc' && r.successfulOperations > 0 && bodyBytesMetric === undefined) {
    throw new Error(`${path}: successful HTTP run missing response body byte metric`);
  }
  if (typeof failure !== 'number' || !Number.isFinite(failure) || failure < 0 || failure > 1) throw new Error(`${path}: malformed qa_failure_rate`);
  if (typeof totalMetric !== 'number' || totalMetric !== r.totalOperations) throw new Error(`${path}: qa_operations count inconsistent with totalOperations`);
  if (typeof successfulMetric !== 'number' || successfulMetric !== r.successfulOperations) throw new Error(`${path}: qa_successes count inconsistent with successfulOperations`);
  if (!isObject(operation) || typeof operation['p(95)'] !== 'number' || typeof operation['p(99)'] !== 'number'
      || !Number.isFinite(operation['p(95)']) || !Number.isFinite(operation['p(99)'])
      || operation['p(95)'] < 0 || operation['p(99)'] < operation['p(95)']) throw new Error(`${path}: malformed qa_operation_ms`);
  for (const key of ['totalRps', 'successfulRps']) {
    if (typeof r[key] !== 'number' || !Number.isFinite(r[key]) || r[key] < 0) throw new Error(`${path}: malformed ${key}`);
  }
  if (r.config.scenario === 'S9') {
    const targetCount = r.config.arrivalRate * r.config.seconds;
    const expectedAttainment = r.startedOperations / targetCount * 100;
    const close = (actual, expected) => typeof actual === 'number' && Number.isFinite(actual)
      && Math.abs(actual - expected) <= 1e-6 * Math.max(1, Math.abs(expected));
    if (!close(r.targetIterationsPerSecond, r.config.arrivalRate)
        || !close(r.scheduledMeasurementIterations, targetCount)
        || !close(r.actualMeasurementIterationRate, r.startedOperations / r.config.seconds)
        || !close(r.arrivalRateAttainmentPercent, expectedAttainment)
        || (r.droppedIterations !== null && r.droppedIterations !== undefined
          && (!Number.isInteger(r.droppedIterations) || r.droppedIterations < 0))) {
      throw new Error(`${path}: malformed measured arrival-rate outputs`);
    }
  }
  const close = (actual, expected) => Math.abs(actual - expected) <= 1e-6 * Math.max(1, Math.abs(expected));
  const expectedFailure = (r.totalOperations - r.successfulOperations) / r.totalOperations;
  if (!close(failure, expectedFailure)) throw new Error(`${path}: qa_failure_rate inconsistent with successfulOperations`);
  const timeout = metrics.qa_timeout_rate?.values?.rate;
  if (timeout !== undefined && (!finite(timeout) || timeout < 0 || timeout > failure + 1e-8)) throw new Error(path + ': timeout rate exceeds failures');
  const trend = [operation.med, operation['p(90)'], operation['p(95)'], operation['p(99)']].filter(x => x !== undefined);
  if (trend.some((x,i) => !finite(x) || x < 0 || (i && x < trend[i-1]))) throw new Error(path + ': invalid latency quantiles');
  if (operation.avg !== undefined && (!finite(operation.avg) || operation.avg < 0)) throw new Error(path + ': invalid latency mean');
  if (metrics.qa_started && metrics.qa_started.values?.count !== r.startedOperations) throw new Error(path + ': start count mismatch');
  if (r.config.scenario === 'S9' && metrics.dropped_iterations && metrics.dropped_iterations.values?.count !== r.droppedIterations) throw new Error(path + ': dropped counter mismatch');
  if (r.config.scenario === 'S9' && r.droppedIterationsScope !== undefined) {
    if (r.droppedIterationsScope !== 'whole-run'
      || r.measurementDroppedIterations !== null
      || r.measurementStartDeficit !== Math.max(0, r.scheduledMeasurementIterations - r.startedOperations)) {
      throw new Error(path + ': inconsistent arrival-rate measurement scope');
    }
  }
  const duration = r.config.seconds;
  if (!Number.isInteger(duration) || duration <= 0) throw new Error(`${path}: malformed measurement duration`);
  if (!close(r.totalRps, r.totalOperations / duration)) throw new Error(`${path}: totalRps inconsistent with measurement duration`);
  if (!close(r.successfulRps, r.successfulOperations / duration)) throw new Error(`${path}: successfulRps inconsistent with measurement duration`);
  return r;
}

const paths = process.argv.slice(2);
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const validateOnly = paths[0] === '--validate';
  const compareRuns = paths[0] === '--compare';
  const summaryPaths = validateOnly || compareRuns ? paths.slice(1) : paths;
  if (!summaryPaths.length) throw new Error(validateOnly ? 'summary JSON path required' : 'load summary JSON paths required');
  if (compareRuns) {
    const median = values => {
      const sorted = values.slice().sort((a, b) => a - b);
      const middle = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    };
    const range = values => [Math.min(...values), Math.max(...values)];
    const sampleStdDev = values => {
      if (values.length < 2) return null;
      const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
      return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1));
    };
    const cvPercent = values => {
      const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
      const stdDev = sampleStdDev(values);
      return stdDev === null || mean === 0 ? null : stdDev / Math.abs(mean) * 100;
    };
    const summaries = summaryPaths.map(path => {
      let value;
      try { value = JSON.parse(readFileSync(path, 'utf8')); }
      catch (error) { if (error instanceof SyntaxError) throw new Error(`${path}: malformed summary JSON`); throw error; }
      const summary = validateSummary(value, path);
      if (summary.schemaVersion !== 2) throw new Error(`${path}: comparison requires schemaVersion 2 environment and k6 metadata`);
      return summary;
    });
    const runIds = new Set();
    for (const summary of summaries) {
      if (runIds.has(summary.runId)) throw new Error(`duplicate runId in comparison input: ${summary.runId}`);
      runIds.add(summary.runId);
    }
    const groups = new Map();
    for (const summary of summaries) {
      const config = summary.config;
      const key = JSON.stringify([config.scenario, config.profile, config.vus, config.seconds, config.warmup,
        config.pause, config.timeout, config.stages ?? null, config.mix ?? null, config.arrivalRate ?? null,
        config.preAllocatedVUs ?? null, config.maxVUs ?? null, config.operation ?? null, config.connectionMode ?? null,
        summary.gitSha, summary.datasetChecksum,
        summary.environmentRecordSha256, summary.k6Version]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(summary);
    }
    const columns = ['workload', 'profile', 'vus', 'seconds', 'warmupSeconds', 'thinkTimeSeconds', 'requestTimeout',
      'spikeStages', 'workloadMix', 'gitSha', 'datasetChecksum', 'environmentRecordSha256', 'k6Version', 'protocol', 'phase', 'runCount', 'phaseRunCount',
      'p95MedianMs', 'p95MinMs', 'p95MaxMs',
      'p99MedianMs', 'p99MinMs', 'p99MaxMs', 'successfulRpsMedian', 'successfulRpsMin', 'successfulRpsMax',
      'errorPercentMedian', 'errorPercentMin', 'errorPercentMax', 'averageHttpResponseBodyBytesMedian'];
    columns.push('p90MedianMs', 'p90MinMs', 'p90MaxMs', 'p95StdDevMs', 'p95CvPercent',
      'p99StdDevMs', 'p99CvPercent', 'successfulRpsStdDev', 'successfulRpsCvPercent',
      'targetArrivalRate', 'preAllocatedVUs', 'maxVUs', 'arrivalRateAttainmentPercent', 'wholeRunDroppedIterations', 'measurementStartDeficit',
      'operation', 'connectionMode');
    const rows = [];
    for (const [key, runs] of groups) {
      const [workload, profile, vus, seconds, warmup, pause, timeout, stages, mix, arrivalRate,
        preAllocatedVUs, maxVUs, operation, connectionMode, gitSha, datasetChecksum,
        environmentRecordSha256, k6Version] = JSON.parse(key);
      const protocols = new Map();
      for (const run of runs) {
        if (!protocols.has(run.config.protocol)) protocols.set(run.config.protocol, []);
        protocols.get(run.config.protocol).push(run);
      }
      for (const [protocol, protocolRuns] of protocols) {
        if (profile === 's8') {
          const phaseNames = ['baseline', 'saturation', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6'];
          for (const phase of phaseNames) {
            const phaseValues = protocolRuns.map(run => phase === 'baseline' || phase === 'saturation'
              ? run.phaseMetrics?.[phase]
              : run.phaseMetrics?.recoveryWindows?.find(window => window.id === phase));
            const p90 = phaseValues.map(value => value?.p90Ms).filter(Number.isFinite);
            const p95 = phaseValues.map(value => value?.p95Ms).filter(Number.isFinite);
            const p99 = phaseValues.map(value => value?.p99Ms).filter(Number.isFinite);
            const rps = phaseValues.map(value => value?.successfulRps).filter(Number.isFinite);
            const error = phaseValues.map(value => value?.errorRate * 100).filter(Number.isFinite);
            const p95Range = p95.length ? range(p95) : [null, null];
            const p99Range = p99.length ? range(p99) : [null, null];
            const rpsRange = rps.length ? range(rps) : [null, null];
            const errorRange = error.length ? range(error) : [null, null];
            rows.push({ workload, profile, vus, seconds, warmupSeconds: warmup, thinkTimeSeconds: pause,
              requestTimeout: timeout, spikeStages: stages ? JSON.stringify(stages) : null,
              workloadMix: mix ? JSON.stringify(mix) : null, gitSha, datasetChecksum,
              environmentRecordSha256, k6Version, protocol, phase, runCount: protocolRuns.length,
              phaseRunCount: p95.length,
              p95MedianMs: p95.length ? median(p95) : null, p95MinMs: p95Range[0], p95MaxMs: p95Range[1],
              p99MedianMs: p99.length ? median(p99) : null, p99MinMs: p99Range[0], p99MaxMs: p99Range[1],
              successfulRpsMedian: rps.length ? median(rps) : null, successfulRpsMin: rpsRange[0], successfulRpsMax: rpsRange[1],
              errorPercentMedian: error.length ? median(error) : null, errorPercentMin: errorRange[0], errorPercentMax: errorRange[1],
              averageHttpResponseBodyBytesMedian: null,
              p90MedianMs: p90.length === protocolRuns.length ? median(p90) : null,
              p90MinMs: p90.length === protocolRuns.length ? range(p90)[0] : null,
              p90MaxMs: p90.length === protocolRuns.length ? range(p90)[1] : null,
              p95StdDevMs: sampleStdDev(p95), p95CvPercent: cvPercent(p95),
              p99StdDevMs: sampleStdDev(p99), p99CvPercent: cvPercent(p99),
              successfulRpsStdDev: sampleStdDev(rps), successfulRpsCvPercent: cvPercent(rps),
              targetArrivalRate: arrivalRate, preAllocatedVUs, maxVUs, arrivalRateAttainmentPercent: null,
              wholeRunDroppedIterations: null, measurementStartDeficit: null, operation, connectionMode });
          }
          continue;
        }
        const p95 = protocolRuns.map(r => r.data.metrics.qa_operation_ms.values['p(95)']);
        const p99 = protocolRuns.map(r => r.data.metrics.qa_operation_ms.values['p(99)']);
        const p90 = protocolRuns.map(r => r.data.metrics.qa_operation_ms.values['p(90)']);
        const hasP90ForAllRuns = p90.every(Number.isFinite);
        const rps = protocolRuns.map(r => r.successfulRps);
        const error = protocolRuns.map(r => r.data.metrics.qa_failure_rate.values.rate * 100);
        const bodyBytes = protocolRuns.map(r => r.data.metrics.qa_http_response_body_bytes?.values?.avg)
          .filter(Number.isFinite);
        const p95Range = range(p95), p99Range = range(p99), rpsRange = range(rps), errorRange = range(error);
        rows.push({ workload, profile, vus, seconds, warmupSeconds: warmup, thinkTimeSeconds: pause,
          requestTimeout: timeout, spikeStages: stages ? JSON.stringify(stages) : null,
          workloadMix: mix ? JSON.stringify(mix) : null, gitSha, datasetChecksum,
          environmentRecordSha256, k6Version, protocol, phase: 'all-measured', runCount: protocolRuns.length,
          phaseRunCount: protocolRuns.length,
          p95MedianMs: median(p95), p95MinMs: p95Range[0], p95MaxMs: p95Range[1],
          p99MedianMs: median(p99), p99MinMs: p99Range[0], p99MaxMs: p99Range[1],
          successfulRpsMedian: median(rps), successfulRpsMin: rpsRange[0], successfulRpsMax: rpsRange[1],
          errorPercentMedian: median(error), errorPercentMin: errorRange[0], errorPercentMax: errorRange[1],
          averageHttpResponseBodyBytesMedian: bodyBytes.length ? median(bodyBytes) : null,
          p90MedianMs: hasP90ForAllRuns ? median(p90) : null,
          p90MinMs: hasP90ForAllRuns ? range(p90)[0] : null,
          p90MaxMs: hasP90ForAllRuns ? range(p90)[1] : null,
          p95StdDevMs: sampleStdDev(p95), p95CvPercent: cvPercent(p95),
          p99StdDevMs: sampleStdDev(p99), p99CvPercent: cvPercent(p99),
          successfulRpsStdDev: sampleStdDev(rps), successfulRpsCvPercent: cvPercent(rps),
          targetArrivalRate: arrivalRate, preAllocatedVUs, maxVUs,
          arrivalRateAttainmentPercent: protocolRuns.length === 1
            ? protocolRuns[0].arrivalRateAttainmentPercent
            : median(protocolRuns.map(run => run.arrivalRateAttainmentPercent).filter(Number.isFinite)),
          wholeRunDroppedIterations: protocolRuns.every(run => Number.isInteger(run.droppedIterations))
            ? protocolRuns.reduce((total, run) => total + run.droppedIterations, 0) : null,
          measurementStartDeficit: protocolRuns.every(run => Number.isInteger(run.measurementStartDeficit))
            ? protocolRuns.reduce((total, run) => total + run.measurementStartDeficit, 0) : null,
          operation, connectionMode });
      }
    }
    console.log([columns.join(','), ...rows.map(row => columns.map(k =>
      row[k] == null ? '' : `"${String(row[k]).replaceAll('"', '""')}"`).join(','))].join('\n'));
    process.exit(0);
  }
  const columns = ['runId', 'protocol', 'workload', 'profile', 'phase', 'gitSha', 'datasetChecksum',
    'environmentRecordSha256', 'k6Version', 'totalOperations', 'successfulOperations', 'totalRps',
    'successfulRps', 'errorPercent', 'p90ms', 'p95ms', 'p99ms', 'dataIntegrityErrors',
    'averageHttpResponseBodyBytes', 'cpu', 'ramMiB', 'networkBytes'];
  const rows = [];
  const exportedIds = new Set();
  for (const path of summaryPaths) {
    let r;
    try { r = validateSummary(JSON.parse(readFileSync(path, 'utf8')), path); }
    catch (error) { if (error instanceof SyntaxError) throw new Error(`${path}: malformed summary JSON`); throw error; }
    if (validateOnly) continue;
    if (exportedIds.has(r.runId)) throw new Error('duplicate runId in CSV: '+r.runId);
    exportedIds.add(r.runId);
    const m = r.data.metrics;
    const makeCsvRow = row => rows.push(columns.map(k =>
      row[k] == null ? '' : `"${String(row[k]).replaceAll('"', '""')}"`).join(','));
    if (r.config.profile === 's8') {
      const phases = ['baseline', 'saturation', ...r.phaseMetrics.recoveryWindows.map(window => window.id)];
      for (const phase of phases) {
        const values = phase === 'baseline' || phase === 'saturation'
          ? r.phaseMetrics[phase]
          : r.phaseMetrics.recoveryWindows.find(window => window.id === phase);
        makeCsvRow({
          runId: r.runId, protocol: r.config.protocol, workload: r.config.scenario, profile: r.config.profile,
          phase, gitSha: r.gitSha, datasetChecksum: r.datasetChecksum,
          environmentRecordSha256: r.environmentRecordSha256, k6Version: r.k6Version,
          totalOperations: values.operations, successfulOperations: values.successfulOperations,
          totalRps: values.totalRps, successfulRps: values.successfulRps,
          errorPercent: finite(values.errorRate) ? values.errorRate * 100 : null,
          p90ms: values.p90Ms, p95ms: values.p95Ms, p99ms: values.p99Ms,
          dataIntegrityErrors: values.dataIntegrityErrors,
          averageHttpResponseBodyBytes: values.averageHttpResponseBodyBytes,
          cpu: null, ramMiB: null, networkBytes: null,
        });
      }
    } else {
      makeCsvRow({
        runId: r.runId, protocol: r.config.protocol, workload: r.config.scenario, profile: r.config.profile,
        phase: 'all-measured', gitSha: r.gitSha, datasetChecksum: r.datasetChecksum,
        environmentRecordSha256: r.environmentRecordSha256, k6Version: r.k6Version,
        totalOperations: r.totalOperations, successfulOperations: r.successfulOperations,
        totalRps: r.totalRps, successfulRps: r.successfulRps,
        errorPercent: m.qa_failure_rate.values.rate * 100,
        p90ms: m.qa_operation_ms.values['p(90)'] ?? null,
        p95ms: m.qa_operation_ms.values['p(95)'], p99ms: m.qa_operation_ms.values['p(99)'],
        dataIntegrityErrors: null,
        averageHttpResponseBodyBytes: m.qa_http_response_body_bytes?.values?.avg ?? null,
        cpu: r.cpu, ramMiB: r.ramMiB, networkBytes: r.networkBytes,
      });
    }
  }
  if (validateOnly) process.exit(0);
  console.log([columns.join(','), ...rows].join('\n'));
}
