import assert from 'node:assert/strict';

export function validateTelemetry(run, config, samples) {
  assert(Array.isArray(samples) && samples.length > 0,
    'Missing telemetry');

  const start = Date.parse(run.k6StartedAt) + config.warmup * 1000;
  const end = start + config.seconds * 1000;

  assert(Number.isFinite(start) && Number.isFinite(end) && end > start,
    'Invalid measurement window');

  assert(samples.every(x => !x.monitorError &&
    !x.readinessFailure && !x.containerFailure),
    'Telemetry failure');

  const load = samples.filter(x =>
    x.phase === 'load' || x.phase?.startsWith('s8_'));

  assert(load.every(x =>
    x.dockerStats?.some(d => d.Name === 'lab-result-service') &&
    !x.prometheusError && x.hikariMetrics?.length),
    'Incomplete backend telemetry');

  const times = load.map(x => Date.parse(x.timestamp))
    .filter(t => t >= start && t <= end);

  assert(times.length >= 3, 'Insufficient telemetry samples');

  const borders = [start, ...times.filter(t => t > start && t < end), end];

  assert(borders.slice(1).every((t, i) =>
    t > borders[i] && t - borders[i] <= 20000),
    'Telemetry gap');

  assert(samples.length >= 3 && samples.slice(-3).every(x =>
    x.phase === 'recovery' && x.readiness === 'UP'),
    'Incomplete recovery evidence');

  return true;
}
