import test from 'node:test';
import assert from 'node:assert/strict';
import { createGrpcInspector } from '../lib/grpc-inspection.mjs';
import { decodeGrpc } from '../lib/grpc-contract.mjs';
import { validate } from '../lib/contract.mjs';
import { fixture } from './fixture.mjs';

test('gRPC reuse preserves errors, changed content and workload boundaries', () => {
  const inspect = createGrpcInspector();
  const message = fixture('S2');
  const first = inspect({status:0,message}, 'S2');
  assert.equal(first.contentValid, true);
  assert.equal(inspect({
    status:{toJSON:()=>0}, message:structuredClone(message)
  }, 'S2'), first);

  for (const status of [4,14,undefined,'0',{toJSON:()=>4}]) {
    assert.equal(inspect({status,message}, 'S2').contentValid, false);
  }
  assert.equal(inspect({status:0,message}, 'S1').contentValid, false);

  const invalid = structuredClone(message);
  invalid.reports[0].items.pop();
  assert.equal(inspect({status:0,message:invalid}, 'S2').contentValid, false);

  const changed = structuredClone(message);
  changed.patient.fullName = 'Değişen 🧪';
  const second = inspect({status:0,message:changed}, 'S2');
  assert.equal(second.contentValid, true);
  assert.notEqual(second, first);
});

test('gRPC reuse agrees with uncached decoding and validation', () => {
  const inspect = createGrpcInspector();
  for (const workload of ['S1','S2']) {
    const valid = fixture(workload);
    const invalid = structuredClone(valid);
    invalid.patient.id = 999;
    for (const message of [valid,valid,invalid,{},null,valid]) {
      for (const status of [0,4,14,undefined,'0']) {
        const response = {status,message};
        const expected = decodeGrpc(response, workload);
        const actual = inspect(response, workload);
        assert.equal(actual.result.ok, expected.ok);
        assert.equal(actual.result.reason, expected.reason);
        assert.equal(actual.contentValid,
          expected.ok && validate(expected.value, workload));
      }
    }
  }
});