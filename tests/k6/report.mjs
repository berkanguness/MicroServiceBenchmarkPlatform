import { validateTelemetry } from './lib/telemetry.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

import { validateSummary } from './summarize.mjs';
import { charts } from './lib/evidence.mjs';
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const stdDev = values => {
  if (values.length < 2) return null;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1));
};
const cv = values => {
  const sd = stdDev(values);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return sd === null || mean === 0 ? null : sd / Math.abs(mean) * 100;
};
const finite = value => typeof value === 'number' && Number.isFinite(value);
const fmt = value => finite(value) ? Number(value.toFixed(3)).toString() : '—';
const parseMiB = value => {
  const match = String(value ?? '').match(/([\d.]+)\s*(B|KiB|MiB|GiB|TiB)/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const factor = { b: 1 / 1048576, kib: 1 / 1024, mib: 1, gib: 1024, tib: 1048576 }[match[2].toLowerCase()];
  return amount * factor;
};
const parseNet = value => {
  const match = String(value ?? '').match(/^\s*([\d.]+\s*[KMGT]?B)\s*\/\s*([\d.]+\s*[KMGT]?B)\s*$/i);
  if (!match) return null;
  const bytes = part => {
    const item = part.match(/([\d.]+)\s*([KMGT]?B)/i);
    const power = { b: 0, kb: 1, mb: 2, gb: 3, tb: 4 }[item[2].toLowerCase()];
    return Number(item[1]) * 1000 ** power;
  };
  return [bytes(match[1]), bytes(match[2])];
};
const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const readOptionalJson = path => {
  try { return readJson(path); } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error(`Could not read ${path}: ${error.message}`, { cause: error });
  }
};

function readRun(inputPath) {
  const folder = resolve(inputPath);
  const summaryPath = folder.toLowerCase().endsWith('.json') ? folder : join(folder, 'summary.json');
  const runDir = folder.toLowerCase().endsWith('.json') ? resolve(folder, '..') : folder;
  const summary = readOptionalJson(summaryPath) ?? {};
  const run = readOptionalJson(join(runDir, 'run.json')) ?? {};
  const s8Evaluation = readOptionalJson(join(runDir, 's8-evaluation.json')) ?? summary.s8Evaluation ?? null;
  let resourceSamples = readOptionalJson(join(runDir, 'resource-monitor.json')) ?? [];
  if (!Array.isArray(resourceSamples)) resourceSamples = [resourceSamples];
  const metrics = summary.data?.metrics ?? {};
  const config = summary.config ?? {};
  const isS8 = config.profile === 's8';
  let validationError = null;
  try {
    validateSummary({...summary,s8Evaluation});
    validateTelemetry(run, config, resourceSamples);
    if (summary.schemaVersion !== 2) {
      throw new Error('Schema or telemetry invalid');
    }
  } catch(error) { validationError=error.message; }
  const runIsValid = !validationError && summary.evidence === 'backend' && config.official === true && !config.pilot
    && config.profile !== 'shakedown' && typeof summary.runId === 'string' && summary.runId.trim() && summary.runId === run.runId
    && typeof summary.k6Version === 'string' && summary.k6Version.trim() && summary.status === 'completed' && summary.incompleteOperations === 0
    && summary.thresholdsPassed === true && run.exitCode === 0 && !run.safetyStop && !run.recoveryAlert
    && (!isS8 || s8Evaluation?.evaluation?.status === 'passed')
    && /^[a-f\d]{40}$/i.test(summary.gitSha ?? '')
    && /^[a-f\d]{64}$/i.test(summary.datasetChecksum ?? '')
    && /^[a-f\d]{64}$/i.test(summary.environmentRecordSha256 ?? '')
  let outcome = 'technical-invalid';
  if (runIsValid) {
    outcome = 'comparison-eligible';
  } else if (config.pilot || config.official === false || ['smoke','shakedown'].includes(config.profile)) {
    outcome = 'non-official';
  } else if (
    summary.evidence === 'backend' && config.official === true &&
    summary.runId && summary.runId === run.runId &&
    summary.incompleteOperations === 0 &&
    summary.thresholdsPassed === false &&
    run.exitCode === 99 && !run.safetyStop && !run.recoveryAlert
  ) {
    outcome = 'threshold-failure-review-required';
  }
  const groupKey = JSON.stringify([
    config.scenario, config.profile, config.vus, config.seconds, config.warmup, config.pause, config.timeout,
    config.stages ?? null, config.mix ?? null, config.arrivalRate ?? null, config.preAllocatedVUs ?? null,
    config.maxVUs ?? null, config.operation ?? null, config.connectionMode ?? null, summary.gitSha, summary.datasetChecksum,
    summary.environmentRecordSha256, summary.k6Version,
  ]);
  const startMs=Date.parse(run.k6StartedAt)+config.warmup*1000;
  const endMs=startMs+config.seconds*1000;
  const loadSamples = isS8
    ? resourceSamples.filter(sample => ['s8_baseline', 's8_saturation', 's8_recovery'].includes(sample.phase))
    : resourceSamples.filter(sample => sample.phase === 'load' && (finite(startMs) &&
        (Date.parse(sample.timestamp)>=startMs && Date.parse(sample.timestamp)<=endMs)));
  const recoverySamples = resourceSamples.filter(sample => sample.phase === 'recovery' || sample.phase === 's8_recovery');
  const hikaricp = isS8
    ? resourceSamples.filter(sample => ['s8_baseline', 's8_saturation'].includes(sample.phase))
      .flatMap(sample => sample.hikariMetrics ?? [])
    : loadSamples.flatMap(sample => sample.hikariMetrics ?? []);
  const recoveryHikari = recoverySamples.flatMap(sample => sample.hikariMetrics ?? []);
  const backendStats = loadSamples.map(sample => (sample.dockerStats ?? [])
    .find(stat => stat.Name === 'lab-result-service') ?? null);
  let cpuSecondsPerSuccess = null;
  let memoryMiBSecondsPerSuccess = null;
  let netRxTxBytesPerSuccess = null;
  const coverageMs=Date.parse(loadSamples.at(-1)?.timestamp)-Date.parse(loadSamples[0]?.timestamp);
  const covered = !isS8 && finite(startMs) && finite(endMs)
    && Date.parse(loadSamples[0]?.timestamp) === startMs
    && Date.parse(loadSamples.at(-1)?.timestamp) === endMs
    && coverageMs === endMs-startMs;
  if (runIsValid && covered && loadSamples.length >= 3 && summary.successfulOperations > 0) {
    let cpuSeconds = 0, memoryMiBSeconds = 0, netBytes = 0, normalizedPairs = 0, netPairs = 0;
    let requiredPairs = 0;
    for (let index = 1; index < loadSamples.length; index++) {
      const previous = loadSamples[index - 1], current = loadSamples[index];
      if (isS8 && previous.phase !== current.phase) continue;
      requiredPairs++;
      const elapsed = (Date.parse(current.timestamp) - Date.parse(previous.timestamp)) / 1000;
      const before = backendStats[index - 1], after = backendStats[index];
      if (!(elapsed > 0) || elapsed > 20 || !before || !after) continue;
      const cpuBefore = Number.parseFloat(before.CPUPerc);
      const cpuAfter = Number.parseFloat(after.CPUPerc);
      const memoryBefore = parseMiB(before.MemUsage);
      const memoryAfter = parseMiB(after.MemUsage);
      if (![cpuBefore, cpuAfter, memoryBefore, memoryAfter].every(Number.isFinite)) continue;
      cpuSeconds += ((cpuBefore + cpuAfter) / 2 / 100) * elapsed;
      memoryMiBSeconds += ((memoryBefore + memoryAfter) / 2) * elapsed;
      normalizedPairs++;
      const netBefore = parseNet(before.NetIO), netAfter = parseNet(after.NetIO);
      if (netBefore && netAfter && netAfter[0] >= netBefore[0] && netAfter[1] >= netBefore[1]) {
        netBytes += (netAfter[0] - netBefore[0]) + (netAfter[1] - netBefore[1]);
        netPairs++;
      }
    }
    if (requiredPairs > 0 && normalizedPairs === requiredPairs) {
      cpuSecondsPerSuccess = cpuSeconds / summary.successfulOperations;
      memoryMiBSecondsPerSuccess = memoryMiBSeconds / summary.successfulOperations;
    }
    if (requiredPairs > 0 && netPairs === requiredPairs) netRxTxBytesPerSuccess = netBytes / summary.successfulOperations;
  }
  const values = metrics.qa_operation_ms?.values ?? {};
  const loadEndedAt = Date.parse(run.k6EndedAt ?? '');
  const firstReadyRecovery = recoverySamples.find(sample => sample.readiness === 'UP' && Date.parse(sample.timestamp) >= loadEndedAt);
  const readinessAt = Date.parse(firstReadyRecovery?.timestamp ?? '');
  return {
    folder: basename(runDir), run, summary, s8Evaluation, config, metrics, groupKey, runIsValid, outcome,
    runId: summary.runId ?? run.runId ?? basename(runDir),
    p90: isS8 ? null : values['p(90)'] ?? null,
    p95: isS8 ? null : values['p(95)'] ?? null,
    p99: isS8 ? null : values['p(99)'] ?? null,
    averageLatency: isS8 ? null : values.avg ?? null,
    medianLatency: isS8 ? null : values.med ?? null,
    successfulRps: summary.successfulRps ?? null,
    errorRate: metrics.qa_failure_rate?.values?.rate ?? null,
    dbCpuPct:safeMax(loadSamples.map(x=>parseFloat(x.dockerStats?.find(d=>d.Name==='lab-postgres')?.CPUPerc))),
    dbMiB:safeMax(loadSamples.map(x=>parseMiB(x.dockerStats?.find(d=>d.Name==='lab-postgres')?.MemUsage))),
    jvmThreads:safeMax(loadSamples.flatMap(x=>x.jvmMetrics??[]).filter(m=>m.metric==='jvm_threads_live_threads').map(m=>m.value)),
    jvmHeapMiB:safeMax(loadSamples.map(x=>{
      const heap=(x.jvmMetrics??[]).filter(m=>m.metric==='jvm_memory_used_bytes' && m.labels?.area==='heap');
      return heap.length?heap.reduce((n,m)=>n+m.value,0)/1048576:null;
    })),
    hostMinAvailableMiB: safeMin(loadSamples.map(sample => sample.availableMiB)),
    hostMaxCpuPercent: safeMax(loadSamples.map(sample => sample.hostCpuPercent)),
    hostMaxPagesPerSec: safeMax(loadSamples.map(sample => sample.pagesPerSec)),
    k6MaxCpuPercentHost: safeMax(loadSamples.map(sample => sample.k6CpuPercentHost)),
    hikariActiveMax: maxHikari(hikaricp, 'hikaricp_connections_active'),
    hikariPendingMax: maxHikari(hikaricp, 'hikaricp_connections_pending'),
    recoveryHikariActiveMax: maxHikari(recoveryHikari, 'hikaricp_connections_active'),
    recoveryHikariPendingMax: maxHikari(recoveryHikari, 'hikaricp_connections_pending'),
    recoveryReadinessUpSeconds: !isS8 && Number.isFinite(loadEndedAt) && Number.isFinite(readinessAt)
      ? (readinessAt - loadEndedAt) / 1000 : null,
    recoveryReadinessSampleCount: recoverySamples.length,
    cpuSecondsPerSuccess, memoryMiBSecondsPerSuccess, netRxTxBytesPerSuccess,
    targetIterationsPerSecond: summary.targetIterationsPerSecond ?? null,
    actualMeasurementIterationRate: summary.actualMeasurementIterationRate ?? null,
    arrivalRateAttainmentPercent: summary.arrivalRateAttainmentPercent ?? null,
    droppedIterations: summary.droppedIterations ?? null,
    measurementStartDeficit: summary.measurementStartDeficit ?? null,
    measurementDroppedIterations: summary.measurementDroppedIterations ?? null,
    resourceSamples, loadSamples,
    validity: runIsValid ? 'completed; review approval/metadata' : config.pilot || config.profile === 'shakedown' ? 'pilot; excluded from comparison' : 'invalid/incomplete; excluded from comparison '+(validationError ?? ''),
  };
}

function safeMax(values) {
  const valid = values.filter(finite);
  return valid.length ? Math.max(...valid) : null;
}

function safeMin(values) {
  const valid = values.filter(finite);
  return valid.length ? Math.min(...valid) : null;
}

function maxHikari(metrics, name) {
  const values = metrics.filter(metric => metric.metric === name).map(metric => Number(metric.value)).filter(Number.isFinite);
  return values.length ? Math.max(...values) : null;
}

function s8PhaseValues(run, phaseId) {
  const phases = run.summary.phaseMetrics;
  return phaseId === 'baseline' || phaseId === 'saturation'
    ? phases?.[phaseId]
    : phases?.recoveryWindows?.find(window => window.id === phaseId);
}

function s8Telemetry(run, phaseId) {
  const isRecovery = phaseId.startsWith('w');
  const samples = run.resourceSamples.filter(sample => isRecovery
    ? sample.phase === 's8_recovery' && sample.recoveryWindow === phaseId
    : sample.phase === `s8_${phaseId}`);
  const values = name => samples.flatMap(sample => (sample.hikariMetrics ?? [])
    .filter(metric => metric.metric === name).map(metric => Number(metric.value)))
    .filter(Number.isFinite);
  const timeoutCounts = values('hikaricp_connections_timeout_total');
  const orderedTimeouts = samples.map(sample => (sample.hikariMetrics ?? [])
    .find(metric => metric.metric === 'hikaricp_connections_timeout_total'))
    .map(metric => Number(metric?.value));
  const timeoutDelta = orderedTimeouts.length > 0 && orderedTimeouts.every(Number.isFinite)
    && orderedTimeouts.at(-1) >= orderedTimeouts[0]
    ? orderedTimeouts.at(-1) - orderedTimeouts[0] : null;
  const readiness = samples.length
    ? [...new Set(samples.map(sample => sample.readiness || 'missing'))].join(', ')
    : null;
  const containerIncidents = samples.filter(sample => sample.containerFailure
    || (sample.containers ?? []).some(container => container.oomKilled === true)).length;
  return {
    sampleCount: samples.length,
    hikariActiveMax: safeMax(values('hikaricp_connections_active')),
    hikariPendingMax: safeMax(values('hikaricp_connections_pending')),
    hikariTimeoutDelta: timeoutDelta,
    timeoutSamples: timeoutCounts.length,
    hostMinAvailableMiB: safeMin(samples.map(sample => sample.availableMiB)),
    hostMaxCpuPercent: safeMax(samples.map(sample => sample.hostCpuPercent)),
    hostMaxPagesPerSec: safeMax(samples.map(sample => sample.pagesPerSec)),
    readiness,
    containerIncidents,
  };
}

function renderSvg(runs, title, outputPath, series = ['p90', 'p95', 'p99']) {
  const protocols = ['rest', 'graphql', 'grpc'].filter(protocol => runs.some(run => run.config.protocol === protocol && run.runIsValid));
  const colors = { p90: '#2f81f7', p95: '#d29922', p99: '#f85149' };
  const medians = protocols.map(protocol => Object.fromEntries(series.map(metric => {
    const values = runs.filter(run => run.runIsValid && run.config.protocol === protocol)
      .map(run => run[metric]).filter(finite);
    return [metric, values.length ? median(values) : null];
  })));
  const maxValue = Math.max(1, ...medians.flatMap(row => series.map(metric => row[metric] ?? 0)));
  const width = 900, height = 420, left = 70, top = 70, plotHeight = 270, groupWidth = 220;
  const barWidth = 34, gap = 9;
  const elements = [`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    '<rect width="100%" height="100%" fill="#0d1117"/>',
    `<text x="${width / 2}" y="30" fill="#e6edf3" text-anchor="middle" font-family="sans-serif" font-size="18">${escapeXml(title)}</text>`,
    `<text x="450" y="52" fill="#8b949e" text-anchor="middle" font-family="sans-serif" font-size="12">Tek koşul grubu; tekrar bazında ${series.join('/')} medyanı (ms)</text>`];
  for (let tick = 0; tick <= 4; tick++) {
    const y = top + plotHeight - plotHeight * tick / 4;
    elements.push(`<line x1="${left}" y1="${y}" x2="850" y2="${y}" stroke="#30363d"/>`,
      `<text x="${left - 10}" y="${y + 4}" fill="#8b949e" text-anchor="end" font-family="sans-serif" font-size="11">${fmt(maxValue * tick / 4)}</text>`);
  }
  protocols.forEach((protocol, index) => {
    const center = left + 110 + groupWidth * index;
    series.forEach((metric, seriesIndex) => {
      const value = medians[index][metric];
      if (value === null) return;
      const barHeight = value / maxValue * plotHeight;
      const x = center - 61 + seriesIndex * (barWidth + gap);
      const y = top + plotHeight - barHeight;
      elements.push(`<rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" fill="${colors[metric]}"/>`,
        `<text x="${x + barWidth / 2}" y="${y - 6}" fill="#e6edf3" text-anchor="middle" font-family="sans-serif" font-size="10">${fmt(value)}</text>`);
    });
    elements.push(`<text x="${center}" y="${top + plotHeight + 24}" fill="#e6edf3" text-anchor="middle" font-family="sans-serif" font-size="13">${protocol}</text>`);
  });
  series.forEach((metric, index) => {
    const x = (900 - series.length * 90) / 2 + index * 90;
    elements.push(`<rect x="${x}" y="380" width="12" height="12" fill="${colors[metric]}"/>`,
      `<text x="${x + 18}" y="391" fill="#e6edf3" font-family="sans-serif" font-size="12">${metric}</text>`);
  });
  elements.push('</svg>');
  writeFileSync(outputPath, elements.join('\n'));
}

function escapeXml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

const args = process.argv.slice(2);
const outIndex = args.indexOf('--output-dir');
const inputs = args.filter((_, index) => index !== outIndex && index !== outIndex + 1);
if (outIndex < 0 || !args[outIndex + 1] || inputs.length === 0) {
  throw new Error('Usage: node tests/k6/report.mjs --output-dir <folder> <run-folder> [<run-folder> ...]');
}
const outputDir = resolve(args[outIndex + 1]);
const runs = inputs.map(readRun);
const seen = new Set();
for (const item of runs) {
  if (seen.has(item.runId)) throw new Error('Duplicate runId: ' + item.runId);
  seen.add(item.runId);
}
const groups = new Map();
for (const run of runs.filter(item => item.runIsValid)) {
  if (!groups.has(run.groupKey)) groups.set(run.groupKey, []);
  groups.get(run.groupKey).push(run);
}
mkdirSync(outputDir, { recursive: true });
// Per-run evidence only. Never fill missing counters with zero.
const audit = runs.map(r => {
  const iterations = r.metrics.iterations?.values?.count;
  const dropped = r.droppedIterations;
  const singlePhase = !r.config.s8 && r.config.profile !== 's8';
  return { runId: r.runId, validity: r.validity, protocol: r.config.protocol, scenario: r.config.scenario,
    gitSha: r.summary.gitSha, dataset: r.summary.datasetChecksum, environment: r.summary.environmentRecordSha256,
    attempts: r.summary.totalOperations ?? null, successes: r.summary.successfulOperations ?? null,
    meanMs: r.averageLatency, medianMs: r.medianLatency, p90Ms: r.p90, p95Ms: r.p95, p99Ms: r.p99,
    totalRps: singlePhase ? r.summary.totalRps ?? null : null, successfulRps: singlePhase ? r.successfulRps : null,
    errorRate: r.errorRate, timeoutRate: r.metrics.qa_timeout_rate?.values?.rate ?? null,
    dropped, droppedIterationsScope: 'whole-run',
    measurementStartDeficit: r.measurementStartDeficit,
    measurementDroppedIterations: r.measurementDroppedIterations,
    wholeRunDroppedRate: r.config.scenario === 'S9' && finite(dropped) && finite(iterations)
      && iterations + dropped > 0 ? dropped / (iterations + dropped) : null,
    cpuSecondsPerSuccess: r.cpuSecondsPerSuccess, memoryMiBSecondsPerSuccess: r.memoryMiBSecondsPerSuccess,
    dbCpuPct:r.dbCpuPct,dbMiB:r.dbMiB,jvmThreads:r.jvmThreads,jvmHeapMiB:r.jvmHeapMiB,
    successfulOpsPerCpuSecond:r.cpuSecondsPerSuccess>0?1/r.cpuSecondsPerSuccess:null,
    networkBytesPerSuccess: r.netRxTxBytesPerSuccess, hikariPendingMax: r.hikariPendingMax };
});
writeFileSync(join(outputDir, 'run-audit.json'), JSON.stringify(audit, null, 2));

let series=0;
for(const group of groups.values()){
  const rows=group.map(r=>{
    const a=audit.find(x=>x.runId===r.runId);
    const backend=r.loadSamples.map(s=>s.dockerStats?.find(d=>d.Name==='lab-result-service')).filter(Boolean);
    return {...a,label:r.config.protocol+' '+r.config.vus+'VU '+r.runId,
      peakCpuPct:safeMax(backend.map(d=>parseFloat(d.CPUPerc))),
      peakMiB:safeMax(backend.map(d=>parseMiB(d.MemUsage))),
      httpBytes:r.summary.averageHttpResponseBodyBytes,
      hikariActiveMax:r.hikariActiveMax,recoverySeconds:r.run.s8RecoverySeconds,
      saturationP95:r.summary.phaseMetrics?.saturation?.p95Ms};
  });
  for(const protocol of new Set(group.map(r=>r.config.protocol))){
    const runs=group.filter(r=>r.config.protocol===protocol);
    if(runs.length>=3) rows.push({label:protocol+' repeats',p95CvPct:cv(runs.map(r=>r.p95).filter(finite)),rpsSd:stdDev(runs.map(r=>r.successfulRps).filter(finite))});
  }
  charts(rows,join(outputDir,'group-'+(++series)));
}
const curves=new Map();
for (const r of runs.filter(r=>r.runIsValid && r.config.scenario==='S1' && ['capacity','s1-200','high'].includes(r.config.profile))){
  const c=r.config;
  const key=JSON.stringify([r.summary.gitSha,r.summary.datasetChecksum,r.summary.environmentRecordSha256,r.summary.k6Version,c.warmup,c.seconds,c.pause,c.timeout]);
  if(!curves.has(key)) curves.set(key,[]);
  curves.get(key).push(r);
}
let curveIndex=0;
for(const curve of curves.values()){
  const points=[];
  for(const vus of [...new Set(curve.map(r=>r.config.vus))].sort((a,b)=>a-b)){
    for(const p of ['rest','graphql','grpc']){
      const subset=curve.filter(r=>r.config.vus===vus && r.config.protocol===p);
      if(subset.length!==3 || !subset.every(r=>finite(r.p95)&&finite(r.successfulRps))) continue;
      points.push({label:vus+' VU '+p,p95Ms:median(subset.map(r=>r.p95)),successfulRps:median(subset.map(r=>r.successfulRps))});
    }
  }
  if(points.length) charts(points,join(outputDir,'scale-'+(++curveIndex)));
}
const lines = ['# k6 test report', '', 'Failed, incomplete, safety-stopped and metadata-invalid runs remain listed but are excluded from comparison aggregates.',
  'Percentiles are per-run values; S8 uses phase-tagged percentiles because whole-run values combine distinct phases. Resource-normalized values require valid same-phase container counter pairs.', ''];
for (const [groupIndex, [groupKey, groupRuns]] of [...groups.entries()].entries()) {
  const first = groupRuns[0];
  const title = `${first.config.scenario} / ${first.config.profile} / ${first.config.vus} VU / ${first.config.seconds}s`;
  lines.push(`## ${title}`, '', `Valid completed runs: ${groupRuns.length}; group key includes duration, warmup, think-time, timeout, protocol mix, backend SHA, dataset checksum, environment SHA and k6 version.`, '');
  lines.push('| Protocol | Run ID | Status | Operations / success | Error rate | p90 / p95 / p99 ms | Successful RPS | Target / actual iterations/s | Arrival attainment / dropped | Connection mode | Connection setup p95 ms | Host min RAM MiB | Host max CPU / paging | Hikari active / pending max | Recovery Hikari active / pending max | Readiness UP observed after load (s; readiness only) | CPU sec / success | Working-set MiB·sec / success | App-container RX+TX byte / success |',
    '|---|---|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const run of groupRuns) {
    const operations = run.summary.totalOperations ?? '—';
    const successes = run.summary.successfulOperations ?? '—';
    const arrival = finite(run.targetIterationsPerSecond)
      ? `${fmt(run.targetIterationsPerSecond)} / ${fmt(run.actualMeasurementIterationRate)}`
      : '—';
    const arrivalStatus = finite(run.arrivalRateAttainmentPercent)
      ? `${fmt(run.arrivalRateAttainmentPercent)}% / deficit=${run.measurementStartDeficit ?? 'N/A'} / whole-run drops=${run.droppedIterations ?? '—'}`
      : '—';
    const connectionSetupP95 = run.metrics.qa_connection_setup_ms?.values?.['p(95)'];
    lines.push(`| ${run.config.protocol ?? run.run.protocol ?? 'unknown'} | ${run.runId} | ${run.validity} | ${operations} / ${successes} | ${finite(run.errorRate) ? `${fmt(run.errorRate * 100)}%` : '—'} | ${fmt(run.p90)} / ${fmt(run.p95)} / ${fmt(run.p99)} | ${fmt(run.successfulRps)} | ${arrival} | ${arrivalStatus} | ${run.config.connectionMode ?? '—'} | ${fmt(connectionSetupP95)} (${run.config.protocol === 'grpc' ? 'gRPC connect; connection attempts only' : 'HTTP TCP connecting; includes reuse zeros'}) | ${fmt(run.hostMinAvailableMiB)} | ${fmt(run.hostMaxCpuPercent)}% / ${fmt(run.hostMaxPagesPerSec)} | ${fmt(run.hikariActiveMax)} / ${fmt(run.hikariPendingMax)} | ${fmt(run.recoveryHikariActiveMax)} / ${fmt(run.recoveryHikariPendingMax)} | ${fmt(run.recoveryReadinessUpSeconds)} (${run.recoveryReadinessSampleCount} samples; readiness only) | ${fmt(run.cpuSecondsPerSuccess)} | ${fmt(run.memoryMiBSecondsPerSuccess)} | ${fmt(run.netRxTxBytesPerSuccess)} |`);
  }
  if (first.config.scenario === 'S8') {
    lines.push('', '### S8 faz bazlı ve toparlanma penceresi sonuçları', '',
      'S8 için tüm-run p90/p95/p99 değerleri fazları karıştırdığı için yukarıdaki özet ve genel grafiklere alınmaz; aşağıdaki yüzdelikler faza özeldir.',
      '',
      '| Protocol | Run ID | Phase/window | p90 / p95 / p99 ms | Successful RPS | QA error rate | Data-integrity errors | Hikari active / pending max | Timeout delta | Host min RAM / max CPU / max Pages/sec | Readiness | Container incidents | Window result | Reason | Recovery seconds |',
      '|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|---:|---|---|---:|');
    for (const run of groupRuns) {
      const phases = ['baseline', 'saturation', ...(run.summary.phaseMetrics?.recoveryWindows ?? []).map(window => window.id)];
      for (const phase of phases) {
        const values = s8PhaseValues(run, phase);
        const telemetry = s8Telemetry(run, phase);
        const windowResult = phase.startsWith('w')
          ? run.s8Evaluation?.evaluation?.windowResults?.find(window => window.id === phase)
          : null;
        const evaluation = !windowResult ? 'not evaluated'
          : !windowResult.verified ? 'not-verified'
            : windowResult.passed ? 'pass' : 'fail';
        const reasons = windowResult?.reasons?.length ? windowResult.reasons.join('<br>') : '—';
        const recoveryEnd = phase.startsWith('w') && run.s8Evaluation?.evaluation?.recoverySeconds
          === Number(phase.slice(1)) * 30 ? run.s8Evaluation.evaluation.recoverySeconds : null;
        lines.push(`| ${run.config.protocol} | ${run.runId} | ${phase} | ${fmt(values?.p90Ms)} / ${fmt(values?.p95Ms)} / ${fmt(values?.p99Ms)} | ${fmt(values?.successfulRps)} | ${finite(values?.errorRate) ? `${fmt(values.errorRate * 100)}%` : '—'} | ${fmt(values?.dataIntegrityErrors)} | ${fmt(telemetry.hikariActiveMax)} / ${fmt(telemetry.hikariPendingMax)} | ${fmt(telemetry.hikariTimeoutDelta)} (${telemetry.timeoutSamples}/${telemetry.sampleCount} samples) | ${fmt(telemetry.hostMinAvailableMiB)} / ${fmt(telemetry.hostMaxCpuPercent)}% / ${fmt(telemetry.hostMaxPagesPerSec)} | ${telemetry.readiness ?? '—'} (${telemetry.sampleCount} samples) | ${telemetry.sampleCount ? telemetry.containerIncidents : '—'} | ${evaluation} | ${reasons} | ${fmt(recoveryEnd)} |`);
      }
    }
    lines.push('', '> Saturation-phase failures are reported separately and do not enter recovery error-rate evaluation. The recovery timestamp is the first completed 30-second window meeting all criteria.', '');
  }
  if (first.config.scenario !== 'S8') {
    lines.push('', '### Tekrarlar arası değişkenlik', '',
    '| Protocol | n | p90 median / min–max ms | p95 median / min–max ms | p95 SD / CV | p99 median / min–max ms | p99 SD / CV | Successful RPS median / min–max | RPS SD / CV |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const protocol of ['rest', 'graphql', 'grpc']) {
    const protocolRuns = groupRuns.filter(run => run.config.protocol === protocol);
    if (!protocolRuns.length) continue;
    const stats = key => {
      const values = protocolRuns.map(run => run[key]).filter(finite);
      if (!values.length) return { median: null, range: null, sd: null, cv: null };
      return { median: median(values), range: [Math.min(...values), Math.max(...values)], sd: stdDev(values), cv: cv(values) };
    };
    const p90 = stats('p90'), p95 = stats('p95'), p99 = stats('p99'), rps = stats('successfulRps');
    lines.push(`| ${protocol} | ${protocolRuns.length} | ${fmt(p90.median)} / ${p90.range ? `${fmt(p90.range[0])}–${fmt(p90.range[1])}` : '—'} | ${fmt(p95.median)} / ${p95.range ? `${fmt(p95.range[0])}–${fmt(p95.range[1])}` : '—'} | ${fmt(p95.sd)} / ${fmt(p95.cv)}% | ${fmt(p99.median)} / ${p99.range ? `${fmt(p99.range[0])}–${fmt(p99.range[1])}` : '—'} | ${fmt(p99.sd)} / ${fmt(p99.cv)}% | ${fmt(rps.median)} / ${rps.range ? `${fmt(rps.range[0])}–${fmt(rps.range[1])}` : '—'} | ${fmt(rps.sd)} / ${fmt(rps.cv)}% |`);
  }
    const svgPath = join(outputDir, `latency-${groupIndex + 1}.svg`);
    renderSvg(groupRuns, `${title} — p90/p95/p99`, svgPath);
    lines.push(`![${title} latency chart](./${basename(svgPath)})`, '');
  } else {
    lines.push('### S8 faz bazlı tekrar değişkenliği', '',
      '| Protocol | Phase/window | n | p95 median / min–max ms | p95 SD / CV | Successful RPS median / min–max | RPS SD / CV | QA error median / min–max |',
      '|---|---|---:|---:|---:|---:|---:|---:|');
    for (const protocol of ['rest', 'graphql', 'grpc']) {
      const protocolRuns = groupRuns.filter(run => run.config.protocol === protocol);
      if (!protocolRuns.length) continue;
      for (const phase of ['baseline', 'saturation', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6']) {
        const phaseRuns = protocolRuns.map(run => s8PhaseValues(run, phase));
        const p95 = phaseRuns.map(values => values?.p95Ms).filter(finite);
        const rps = phaseRuns.map(values => values?.successfulRps).filter(finite);
        const errors = phaseRuns.map(values => values?.errorRate).filter(finite);
        const stat = values => values.length ? {
          median: median(values), range: [Math.min(...values), Math.max(...values)],
          sd: stdDev(values), cv: cv(values),
        } : { median: null, range: null, sd: null, cv: null };
        const p95Stats = stat(p95), rpsStats = stat(rps), errorStats = stat(errors);
        lines.push(`| ${protocol} | ${phase} | ${p95.length}/${protocolRuns.length} | ${fmt(p95Stats.median)} / ${p95Stats.range ? `${fmt(p95Stats.range[0])}–${fmt(p95Stats.range[1])}` : '—'} | ${fmt(p95Stats.sd)} / ${fmt(p95Stats.cv)}% | ${fmt(rpsStats.median)} / ${rpsStats.range ? `${fmt(rpsStats.range[0])}–${fmt(rpsStats.range[1])}` : '—'} | ${fmt(rpsStats.sd)} / ${fmt(rpsStats.cv)}% | ${finite(errorStats.median) ? `${fmt(errorStats.median * 100)}% / ${fmt(errorStats.range[0] * 100)}–${fmt(errorStats.range[1] * 100)}%` : '—'} |`);
      }
    }
    for (const phase of ['baseline', 'saturation', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6']) {
      const phaseRuns = groupRuns.map(run => ({
        ...run,
        p90: null,
        p95: s8PhaseValues(run, phase)?.p95Ms ?? null,
        p99: null,
      }));
      const svgPath = join(outputDir, `latency-${groupIndex + 1}-s8-${phase}.svg`);
      renderSvg(phaseRuns, `${title} — ${phase} p95`, svgPath, ['p95']);
      lines.push(`![S8 ${phase} p95 chart](./${basename(svgPath)})`, '');
    }
  }
  lines.push('', `> ${first.config.profile === 'shakedown' ? 'Pilot data: descriptive only, not official benchmark evidence or a protocol ranking.' : 'Benchmark grouping does not itself establish approval, causal attribution or statistical significance.'}`, '');
}
const invalidRuns = runs.filter(run => !run.runIsValid);
if (invalidRuns.length) {
  lines.push('## Excluded runs', '', ...invalidRuns.map(run => `- ${run.runId}: ${run.validity}; outcome=${run.outcome}; operations=${run.summary.totalOperations ?? "missing"}; successes=${run.summary.successfulOperations ?? "missing"}; p95=${fmt(run.p95)}; successfulRps=${fmt(run.successfulRps)}; summary=${run.summary.status ?? 'unavailable'}, exitCode=${run.run.exitCode ?? 'missing'}, safetyStop=${run.run.safetyStop?.code ?? 'none'}`), '');
}
if (!groups.size) lines.push('No valid runs were available for comparison. All supplied runs are retained in the excluded-run list.', '');
const reportPath = join(outputDir, 'report.md');
writeFileSync(reportPath, `${lines.join('\n')}\n`);
console.log(`Report: ${reportPath}`);
console.log(`Valid comparison groups: ${groups.size}; excluded runs: ${invalidRuns.length}`);
