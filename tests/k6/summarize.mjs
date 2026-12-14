// Run: node tests/k6/summarize.mjs path/to/summary.json [more summaries]
// Missing telemetry stays empty; mock/results cannot enter a project comparison.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export function validateSummary(r, path = 'summary') {
  if (!isObject(r)) throw new Error(`${path}: summary JSON object required`);
  if (![1, 2].includes(r.schemaVersion)) throw new Error(`${path}: unsupported schemaVersion`);
  if (r.kind === 'http-smoke') throw new Error(`${path}: smoke runs cannot enter benchmark CSV`);
  if (r.evidence !== 'backend') throw new Error(`${path}: mock results cannot enter benchmark CSV`);
  if (!isObject(r.config) || r.config.official !== true) throw new Error(`${path}: only official measurement summaries allowed`);
  if (['smoke', 'shakedown'].includes(r.config.profile)) throw new Error(`${path}: smoke/shakedown runs cannot enter benchmark CSV`);
  if (!['rest', 'graphql', 'grpc'].includes(r.config.protocol) || !['S1', 'S2', 'S2b', 'S3', 'S5'].includes(r.config.scenario)
      || (r.config.protocol !== 'graphql' && r.config.scenario === 'S2b')) throw new Error(`${path}: malformed protocol/scenario`);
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
    if (!['s1-200', 'low', 'high', 'spike', 'capacity'].includes(profile)) throw new Error(`${path}: malformed official profile`);
    if (!Number.isInteger(vus) || vus <= 0 || !Number.isInteger(warmup) || warmup <= 0
        || typeof pause !== 'number' || !Number.isFinite(pause) || pause < 0
        || typeof timeout !== 'string' || !timeout.trim()) throw new Error(`${path}: malformed load parameters`);
    if ((profile === 's1-200' && (scenario !== 'S1' || vus !== 200 || seconds !== 120))
        || (profile === 'low' && vus !== 50) || (profile === 'high' && vus !== 500)) {
      throw new Error(`${path}: profile VUs/duration do not match the defined profile`);
    }
    if (profile === 'capacity' && vus > 200) throw new Error(`${path}: capacity profile is limited to 200 VUs`);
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
  const close = (actual, expected) => Math.abs(actual - expected) <= 1e-6 * Math.max(1, Math.abs(expected));
  const expectedFailure = (r.totalOperations - r.successfulOperations) / r.totalOperations;
  if (!close(failure, expectedFailure)) throw new Error(`${path}: qa_failure_rate inconsistent with successfulOperations`);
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
        config.pause, config.timeout, config.stages ?? null, config.mix ?? null, summary.gitSha, summary.datasetChecksum,
        summary.environmentRecordSha256, summary.k6Version]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(summary);
    }
    const columns = ['workload', 'profile', 'vus', 'seconds', 'warmupSeconds', 'thinkTimeSeconds', 'requestTimeout',
      'spikeStages', 'workloadMix', 'gitSha', 'datasetChecksum', 'environmentRecordSha256', 'k6Version', 'protocol', 'runCount',
      'p95MedianMs', 'p95MinMs', 'p95MaxMs',
      'p99MedianMs', 'p99MinMs', 'p99MaxMs', 'successfulRpsMedian', 'successfulRpsMin', 'successfulRpsMax',
      'errorPercentMedian', 'errorPercentMin', 'errorPercentMax', 'averageHttpResponseBodyBytesMedian'];
    columns.push('p90MedianMs', 'p90MinMs', 'p90MaxMs', 'p95StdDevMs', 'p95CvPercent',
      'p99StdDevMs', 'p99CvPercent', 'successfulRpsStdDev', 'successfulRpsCvPercent');
    const rows = [];
    for (const [key, runs] of groups) {
      const [workload, profile, vus, seconds, warmup, pause, timeout, stages, mix, gitSha, datasetChecksum,
        environmentRecordSha256, k6Version] = JSON.parse(key);
      const protocols = new Map();
      for (const run of runs) {
        if (!protocols.has(run.config.protocol)) protocols.set(run.config.protocol, []);
        protocols.get(run.config.protocol).push(run);
      }
      for (const [protocol, protocolRuns] of protocols) {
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
          environmentRecordSha256, k6Version, protocol, runCount: protocolRuns.length,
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
          successfulRpsStdDev: sampleStdDev(rps), successfulRpsCvPercent: cvPercent(rps) });
      }
    }
    console.log([columns.join(','), ...rows.map(row => columns.map(k =>
      row[k] == null ? '' : `"${String(row[k]).replaceAll('"', '""')}"`).join(','))].join('\n'));
    process.exit(0);
  }
  const columns = ['runId', 'protocol', 'workload', 'profile', 'gitSha', 'datasetChecksum', 'environmentRecordSha256', 'k6Version', 'totalOperations', 'successfulOperations', 'totalRps', 'successfulRps', 'errorPercent', 'p95ms', 'p99ms', 'averageHttpResponseBodyBytes', 'cpu', 'ramMiB', 'networkBytes'];
  const rows = summaryPaths.map(path => {
    let r;
    try { r = validateSummary(JSON.parse(readFileSync(path, 'utf8')), path); }
    catch (error) { if (error instanceof SyntaxError) throw new Error(`${path}: malformed summary JSON`); throw error; }
    if (validateOnly) return null;
    const m = r.data.metrics;
    const row = { ...r, protocol: r.config.protocol, workload: r.config.scenario, profile: r.config.profile,
      errorPercent: m.qa_failure_rate.values.rate * 100,
      averageHttpResponseBodyBytes: m.qa_http_response_body_bytes?.values?.avg ?? null,
      p95ms: m.qa_operation_ms.values['p(95)'], p99ms: m.qa_operation_ms.values['p(99)'] };
    return columns.map(k => row[k] == null ? '' : `"${String(row[k]).replaceAll('"', '""')}"`).join(',');
  });
  if (validateOnly) process.exit(0);
  console.log([columns.join(','), ...rows].join('\n'));
}
