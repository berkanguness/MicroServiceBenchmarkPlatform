import test from 'node:test';
import assert from 'node:assert/strict';
import { createGrpcInspector } from '../lib/grpc-inspection.mjs';
import { fixture } from './fixture.mjs';

test('gRPC field order is ignored but data and array changes are checked', () => {
  const reorder = v => Array.isArray(v) ? v.map(reorder)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).reverse()
          .map(([k,x]) => [k,reorder(x)])) : v;

  const inspect = createGrpcInspector();
  const message = fixture('S2');
  const first = inspect({status:0,message}, 'S2');
  assert.equal(first.contentValid, true);
  assert.equal(inspect({status:0,message:reorder(message)}, 'S2'), first);

  for (const mutate of [
    m => {m.reports.reverse();},
    m => {m.reports[0].items[0].resultValue = NaN;},
    m => {m.patient.id = 999;},
    m => {delete m.reports[0].items[0].isCritical;},
  ]) {
    inspect({status:0,message}, 'S2');
    const invalid = structuredClone(message);
    mutate(invalid);
    assert.equal(inspect({status:0,message:invalid}, 'S2').contentValid, false);
  }

  const changed = structuredClone(message);
  changed.reports[0].items[0].resultValue += 1;
  const next = inspect({status:0,message:changed}, 'S2');
  assert.equal(next.contentValid, true);
  assert.notEqual(next, first);
  assert.equal(inspect({status:4,message}, 'S2').contentValid, false);
});