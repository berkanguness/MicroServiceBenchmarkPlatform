import assert from 'node:assert/strict';

export function measurementWindow(run, config) {
  const start = Date.parse(run.controllerK6StartedAt ?? run.k6StartedAt) + config.warmup * 1000;
  let duration = config.seconds;
  if (config.profile === 's8') {
    const s = config.s8;
    const phases = [s?.baselineSeconds, s?.rampUpSeconds, s?.saturationSeconds,
      s?.rampDownSeconds, s?.recoverySeconds];
    assert(phases.every(v => Number.isSafeInteger(v) && v > 0) &&
      duration === phases[0] + phases[2] + phases[4], 'Invalid S8 measurement phases');
    if (config.stages) assert.deepEqual(config.stages.map(x => x.seconds), phases, 'S8 stages mismatch');
    duration += s.rampUpSeconds + s.rampDownSeconds;
  }
  const end = start + duration * 1000;
  assert(Number.isFinite(start) && Number.isFinite(end) && end > start &&
    Number.isFinite(config.seconds) && Number.isFinite(config.warmup) && config.warmup >= 0, 'Invalid measurement window');
  return { start, end };
}

export function validateTelemetry(run, config, samples) {
  assert(Array.isArray(samples) && samples.length > 0, 'Missing telemetry');
  const { start, end } = measurementWindow(run, config);

  assert(samples.every(x => !x.monitorError &&
    !x.readinessFailure && !x.containerFailure),
    'Telemetry failure');

  const load = samples.filter(x =>
    x.phase === 'load' || x.phase?.startsWith('s8_'));

  assert(load.every(x =>
    x.dockerStats?.some(d => d.Name === 'lab-result-service') &&
    !x.prometheusError && x.hikariMetrics?.length),
    'Incomplete backend telemetry');

  const timestamps = load.map(x => Date.parse(x.timestamp));
  assert(timestamps.every((t, i) => Number.isFinite(t) && (!i || t > timestamps[i - 1])),
    'Invalid, duplicate or unordered telemetry timestamp');
  const dockerTimes = load.map(x => Date.parse(x.dockerStatsAt ?? x.timestamp));
  assert(dockerTimes.every((t, i) => Number.isFinite(t) && (!i || t > dockerTimes[i - 1])),
    'Invalid, duplicate or unordered Docker timestamp');
  const times = timestamps.filter(t => t >= start && t <= end);

  assert(times.length >= 3, 'Insufficient telemetry samples');

  const borders = [start, ...times.filter(t => t > start && t < end), end];

  assert(borders.slice(1).every((t, i) =>
    t > borders[i] && t - borders[i] <= 20000),
    'Telemetry gap');

  assert(samples.length >= 3 && samples.slice(-3).every(x =>
    x.phase === 'recovery' && x.readiness === 'UP'),
    'Incomplete recovery evidence');

  const appIds = load.flatMap(x => x.dockerStats.filter(d => d.Name === 'lab-result-service')
    .map(d => d.ID).filter(Boolean));
  assert(new Set(appIds).size <= 1, 'Application container changed');
  return true;
}

export const parseMiB = value => {
  const match = String(value ?? '').match(/^\s*(\d+(?:\.\d+)?)\s*(B|KiB|MiB|GiB|TiB)\s*(?:\/|$)/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const factor = { b: 1 / 1048576, kib: 1 / 1024, mib: 1, gib: 1024, tib: 1048576 }[match[2].toLowerCase()];
  return amount * factor;
};
const parseNet = value => {
  const match = String(value ?? '').match(/^\s*(\d+(?:\.\d+)?\s*[KMGT]?B)\s*\/\s*(\d+(?:\.\d+)?\s*[KMGT]?B)\s*$/i);
  if (!match) return null;
  const bytes = part => {
    const item = part.match(/(\d+(?:\.\d+)?)\s*([KMGT]?B)/i);
    const power = { b: 0, kb: 1, mb: 2, gb: 3, tb: 4 }[item[2].toLowerCase()];
    return Number(item[1]) * 1000 ** power;
  };
  return [bytes(match[1]), bytes(match[2])];
};

const parseCPU = value => /^\s*\d+(?:\.\d+)?%\s*$/.test(value) ? parseFloat(value) : null;

// Clip segments to the measured window. No recovery samples or extrapolation.
export function estimateResources(samples, startMs, endMs, successes) {
  if (!Number.isSafeInteger(successes) || successes <= 0 ||
      !Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return null;
  const points = samples.filter(x => x.phase === 'load').map(x => {
    const stats = (x.dockerStats ?? []).filter(d => d.Name === 'lab-result-service');
    return { t: Date.parse(x.dockerStatsAt ?? x.timestamp), stat: stats.length === 1 ? stats[0] : null };
  });
  if (points.length < 3 || points.some((p, i) => !Number.isFinite(p.t) ||
      (i && p.t <= points[i - 1].t) || typeof p.stat?.ID !== 'string' ||
      !p.stat.ID.trim() || p.stat.ID !== points[0].stat.ID)) return null;

  let cpu = 0, memory = 0, network = 0;
  let coverage = 0;
  let networkValid = true;

  for (let i = 1; i < points.length; i++) {
    const a = points[i-1], b = points[i];
    const left = Math.max(a.t, startMs);
    const right = Math.min(b.t, endMs);

    if (right <= left) continue;

    const gap = b.t-a.t;
    if (gap > 20000) {
      return null;
    }

    const f0 = (left-a.t)/gap;
    const f1 = (right-a.t)/gap;
    const dt = (right-left)/1000;
    const lerp = (x,y,f) => x+(y-x)*f;

    const c0 = parseCPU(a.stat.CPUPerc);
    const c1 = parseCPU(b.stat.CPUPerc);
    const m0 = parseMiB(a.stat.MemUsage);
    const m1 = parseMiB(b.stat.MemUsage);

    if (![c0,c1,m0,m1].every(x =>
        Number.isFinite(x) && x >= 0)) {
      return null;
    }

    cpu += (lerp(c0,c1,f0)+lerp(c0,c1,f1))/200*dt;
    memory += (lerp(m0,m1,f0)+lerp(m0,m1,f1))/2*dt;

    const n0 = parseNet(a.stat.NetIO);
    const n1 = parseNet(b.stat.NetIO);

    if (!n0 || !n1 || ![...n0, ...n1].every(Number.isFinite) ||
        n1[0] < n0[0] || n1[1] < n0[1]) {
      networkValid = false;
    } else {
      network += ((n1[0]-n0[0])+(n1[1]-n0[1]))*(f1-f0);
    }

    coverage += right-left;
  }

  if (coverage !== endMs - startMs) return null;
  return {
    cpuSecondsPerSuccess: cpu / successes,
    memoryMiBSecondsPerSuccess: memory / successes,
    netRxTxBytesPerSuccess: networkValid ? network / successes : null,
  };
}
