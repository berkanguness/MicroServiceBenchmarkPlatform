import test from 'node:test';
import assert from 'node:assert/strict';
import { validateTelemetry } from '../lib/telemetry.mjs';

const run = { k6StartedAt: new Date(0).toISOString() };
const config = { warmup: 5, seconds: 30 };

function samples() {
  return [
    ...[5,15,25,35].map(t => ({
      phase: 'load',
      timestamp: new Date(t*1000).toISOString(),
      dockerStats: [{ Name: 'lab-result-service' }],
      hikariMetrics: [{ metric: 'hikaricp_connections_active', value: 1 }]
    })),
    ...[40,45,50].map(t => ({
      phase: 'recovery',
      timestamp: new Date(t*1000).toISOString(),
      readiness: 'UP'
    }))
  ];
}

test('Complete telemetry is accepted', () => {
  assert.equal(validateTelemetry(run,config,samples()),true);
});

test('Missing telemetry is rejected', () => {
  assert.throws(() => validateTelemetry(run,config,[]), /Missing telemetry/);
});

test('Missing measurement timestamp is rejected', () => {
  assert.throws(() => validateTelemetry({},config,samples()), /Invalid measurement window/);
});

test('Missing backend metrics are rejected', () => {
  const s = samples();
  s[0].hikariMetrics = [];
  assert.throws(() => validateTelemetry(run,config,s), /Incomplete backend telemetry/);
});

test('Telemetry gaps are rejected', () => {
  const s = samples();
  s.splice(1,2);
  s.splice(1,0,{...s[0],timestamp:new Date(6000).toISOString()});
  assert.throws(() => validateTelemetry(run,config,s), /Telemetry gap/);
});

test('Incomplete recovery is rejected', () => {
  assert.throws(() => validateTelemetry(run,config,samples().slice(0,-1)), /Incomplete recovery evidence/);
});
