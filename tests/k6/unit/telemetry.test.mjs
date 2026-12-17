import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateResources, measurementWindow, validateTelemetry } from '../lib/telemetry.mjs';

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

function points(times) {
  return times.map(t => ({
    phase: 'load', timestamp: new Date(t * 1000).toISOString(),
    dockerStats: [{ ID: 'same', Name: 'lab-result-service',
      CPUPerc: (100 + t * 2) + '%', MemUsage: (100 + t) + 'MiB / 1GiB',
      NetIO: (t * 2) + 'kB / ' + t + 'kB' }]
  }));
}

test('irregular segments clipped on both sides give the analytic integral', () => {
  // Mean CPU 120%, mean memory 110 MiB, RX + TX 3000 B/s over 10 s.
  for (const times of [[5,10,15],[0,6,10,13,19],[0,8,20]]) {
    const result = estimateResources(points(times),5000,15000,2);
    assert.ok(Math.abs(result.cpuSecondsPerSuccess - 6) < 1e-10);
    assert.equal(result.memoryMiBSecondsPerSuccess,550);
    assert.equal(result.netRxTxBytesPerSuccess,15000);
  }
});

test('Docker timestamp takes precedence, no extrapolation or recovery backfill', () => {
  const sample = points([5,10,15,20]);
  sample[0].dockerStatsAt = new Date(5001).toISOString();
  assert.equal(estimateResources(sample,5000,15000,1),null);
  sample[0].dockerStatsAt = new Date(5000).toISOString();
  sample[3].phase = 'recovery';
  assert.equal(estimateResources(sample,5000,15001,1),null);
  assert.equal(estimateResources(sample,5000,15000,0),null);
  assert.equal(estimateResources(points([5,15]),5000,15000,1),null);
});

test('duplicate or reversed timestamps and >20 s gaps fail even if clipping hides the gap', () => {
  for(const times of [[0,10,10,20],[0,15,10,20],[0,20.001,25]]) {
    assert.equal(estimateResources(points(times),5000,15000,2),null);
  }
  assert.ok(estimateResources(points([0,20,25]),5000,22000,2));
  const ss=samples();
  ss[2].timestamp=ss[1].timestamp;
  assert.throws(()=>validateTelemetry(run,config,ss),/duplicate/);
  const sameDockerTime=samples();
  sameDockerTime[1].dockerStatsAt=sameDockerTime[0].timestamp;
  assert.throws(()=>validateTelemetry(run,config,sameDockerTime),/duplicate/);
});

test('container replacement, absent identity and malformed gauges cannot yield estimates', () => {
  for (const patch of [{ID:'replacement'},{ID:''},{CPUPerc:'20bad'},{MemUsage:'-8MiB'}]) {
    const ss=points([0,10,20]);
    Object.assign(ss[1].dockerStats[0],patch);
    assert.equal(estimateResources(ss,5000,15000,1),null);
  }
  const ss=samples();
  ss[0].dockerStats[0].ID='a';
  ss[1].dockerStats[0].ID='b';
  assert.throws(()=>validateTelemetry(run,config,ss),/container changed/);
});

test('a reset in either direction invalidates traffic alone, even with increasing sum', () => {
  for(const error of ['1B / 1GB','1GB / 1B','invalid','1..5MB / 1MB']) {
    const ss=points([0,10,20]);
    ss[2].dockerStats[0].NetIO=error;
    const estimate=estimateResources(ss,5000,15000,1);
    assert.equal(estimate.netRxTxBytesPerSuccess,null);
    assert.equal(estimate.memoryMiBSecondsPerSuccess,1100);
  }
});

test('S8 separates measured phases from configured transitions and rejects missing timing', async () => {
  const {readFile} = await import('node:fs/promises');
  const {s8Recovery:s8} = JSON.parse(await readFile(new URL('../final-suite.json',import.meta.url)));
  const cfg={profile:'s8',warmup:30,seconds:300,s8};
  assert.deepEqual(measurementWindow(run,cfg),{start:30000,end:341000});
  assert.equal(measurementWindow(run,{...cfg,s8:{...s8,rampDownSeconds:3}}).end,343000);
  assert.throws(()=>measurementWindow(run,{...cfg,s8:null}),/Invalid S8/);
  assert.throws(()=>measurementWindow(run,{...cfg,stages:[{seconds:300}]}),/stages mismatch/);
});

test('S8 validation includes the final transition offset in the coverage check', () => {
  const cfg = { profile: 's8', warmup: 5, seconds: 300,
    s8: { baselineSeconds:60, rampUpSeconds:10, saturationSeconds:60, rampDownSeconds:1, recoverySeconds:180 } };
  const load = Array.from({length:30}, (_,i)=>({
    ...samples()[0], timestamp:new Date((5+i*10)*1000).toISOString()
  }));
  const recovery = [320,325,330].map(t=>({phase:'recovery',readiness:'UP',timestamp:new Date(t*1000).toISOString()}));
  // Last sample at 295 s is 10 s before the old end but 21 s before the correct end.
  assert.throws(()=>validateTelemetry(run,cfg,[...load,...recovery]),/Telemetry gap/);
  load.push({...samples()[0],timestamp:new Date(310000).toISOString()});
  assert.equal(validateTelemetry(run,cfg,[...load,...recovery]),true);
});
