import test from 'node:test';
import assert from 'node:assert/strict';
import { createHttpInspector } from '../lib/http-inspection.mjs';
import { decode, validate, utf8Bytes } from '../lib/contract.mjs';
import { fixture } from './fixture.mjs';

test('response reuse preserves status, workload, protocol and changed data validation', () => {
  const inspect = createHttpInspector();
  const value = fixture('S2');
  const body = JSON.stringify(value);
  const first = inspect('rest', 200, body, 'S2');
  assert.equal(first.contentValid, true);
  assert.equal(first.bodyBytes, Buffer.byteLength(body));
  assert.equal(inspect('rest', 200, body, 'S2'), first);
  assert.equal(inspect('rest', 503, body, 'S2').result.ok, false);
  assert.equal(inspect('graphql', 200, body, 'S2').contentValid, false);
  assert.equal(inspect('rest', 200, body, 'S1').contentValid, false);
  value.reports[0].items.pop();
  assert.equal(inspect('rest', 200, JSON.stringify(value), 'S2').contentValid, false);
});

test('response inspection agrees with uncached validation', () => {
  const inspect = createHttpInspector();
  for (const protocol of ['rest', 'graphql']) {
    for (const scenario of ['S1', 'S2']) {
      const value = fixture(scenario);
      const changed = structuredClone(value);
      changed.patient.fullName = 'Değişen 🧪';
      const invalid = structuredClone(value);
      invalid.patient.id = 999;
      const encode = v => JSON.stringify(protocol === 'graphql'
        ? {data:{[scenario === 'S1' ? 'patientSummary' : 'patientLabHistory']:v}} : v);
      for (const body of [encode(value), encode(value), encode(changed), encode(invalid), '{}', '<html>']) {
        for (const status of [200, 0, 503]) {
          const decoded = decode(protocol, status, body, scenario);
          const valid = decoded.ok && validate(decoded.value, scenario);
          const actual = inspect(protocol, status, body, scenario);
          assert.equal(actual.contentValid, valid);
          assert.equal(actual.result.ok, decoded.ok);
          assert.equal(actual.result.reason, decoded.reason);
          assert.equal(actual.bodyBytes, valid ? utf8Bytes(body) : null);
        }
      }
    }
  }
});