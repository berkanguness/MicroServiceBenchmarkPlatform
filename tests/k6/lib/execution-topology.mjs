import assert from 'node:assert/strict';

export const singleMachineTopology = Object.freeze({ mode: 'single-machine' });

export const twoMachineTopology = Object.freeze({
  mode: 'two-machine',
  controller: { name: 'Merve', address: '192.168.1.48' },
  generator: { name: 'Acer', address: '192.168.1.36', user: 'Mert Tunçsezen' },
  paths: {
    repository: '%LOCALAPPDATA%\\YM491\\Remote-Generator-fa1416f',
    worker: '%LOCALAPPDATA%\\YM491\\remote-k6.ps1',
    results: '%LOCALAPPDATA%\\YM491\\Remote-Runs'
  }
});

export function resolveExecutionTopology(approval) {
  const topology = approval.executionTopology;
  if (topology === undefined) return singleMachineTopology;
  if (topology.mode === 'single-machine') {
    assert.deepEqual(topology, singleMachineTopology, 'Invalid single-machine execution topology');
    return topology;
  }
  assert.deepEqual(topology, twoMachineTopology, 'Approval topology does not match the configured generator');
  return topology;
}
