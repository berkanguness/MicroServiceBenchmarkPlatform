import test from 'node:test';
import assert from 'node:assert/strict';
import { k6Scenario } from '../lib/config.mjs';

test('stages that lower VUs let in-flight requests finish; constant closed-model rows keep 0s', () => {
  const spike = k6Scenario({ profile: 'spike', warmup: 30, vus: 50, stages: [{ seconds: 10, target: 500 }, { seconds: 10, target: 50 }] });
  assert.equal(spike.gracefulRampDown, '30s');
  assert.deepEqual(spike.stages.map(s => s.target), [50, 500, 50]);
  const high = k6Scenario({ profile: 'high', warmup: 30, vus: 500, seconds: 120 });
  assert.equal(high.gracefulRampDown, '0s');
});

test('arrival-rate warmup inspects responses so validation is warm at the measurement boundary', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const f of ['load.js', 'load-grpc.js']) {
    const s = await readFile(new URL('../' + f, import.meta.url), 'utf8');
    assert.match(s, /if \(!measured && c\.profile === 'arrival-rate'\) inspect(Response|Grpc)\(/, f);
  }
});
