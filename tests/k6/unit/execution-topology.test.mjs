import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveExecutionTopology, singleMachineTopology, twoMachineTopology } from '../lib/execution-topology.mjs';

test('execution topology preserves legacy approvals as single-machine', () => {
  assert.deepEqual(resolveExecutionTopology({}), singleMachineTopology);
  assert.deepEqual(resolveExecutionTopology({ executionTopology: singleMachineTopology }), singleMachineTopology);
});

test('two-machine approvals bind the configured controller and generator', () => {
  assert.deepEqual(resolveExecutionTopology({ executionTopology: twoMachineTopology }), twoMachineTopology);
  assert.throws(() => resolveExecutionTopology({
    executionTopology: { ...twoMachineTopology, generator: { ...twoMachineTopology.generator, address: '192.168.1.99' } }
  }), /Approval topology does not match/);
});
