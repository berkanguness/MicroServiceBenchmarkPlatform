import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const k6 = fileURLToPath(new URL('../', import.meta.url));
const pwsh = process.env.YM491_PWSH || (process.platform === 'win32' ? 'pwsh.exe' : 'pwsh');
const hasPwsh = spawnSync(pwsh, ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], { encoding: 'utf8' }).status === 0;
const read = name => readFileSync(join(k6, name), 'utf8');

function scenario(name) {
  const dir = mkdtempSync(join(tmpdir(), 'ym491-heartbeat-'));
  try {
    const output = execFileSync(pwsh, ['-NoLogo', '-NoProfile', '-File', join(k6, 'unit/heartbeat-harness.ps1'),
      '-Scenario', name, '-Dir', dir], { encoding: 'utf8', timeout: 120000 });
    return JSON.parse(output.trim().split('\n').pop());
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('delayed resource sampling does not starve heartbeats', { skip: !hasPwsh }, () => {
  const result = scenario('delayed-sampling');
  assert.ok(result.heartbeatsDuringBlock >= 3, `heartbeats during a 3 s blocked monitor: ${result.heartbeatsDuringBlock}`);
  assert.equal(result.failure, null);
  assert.equal(result.timestampReplaced, true);
});

test('stalled monitoring stops heartbeats and cancels the generator (no endless heartbeat)', { skip: !hasPwsh }, () => {
  const result = scenario('stalled-monitor');
  assert.equal(result.detected, true);
  assert.equal(result.failure.code, 'controller-monitor-stalled');
  assert.equal(result.heartbeatsAfterFailure, 0);
  assert.equal(result.cancelCalls, 1);
  assert.equal(result.cancelSent, true);
});

test('transient heartbeat failures are retried and logged, not fatal', { skip: !hasPwsh }, () => {
  const result = scenario('transient-failure');
  assert.equal(result.failure, null);
  assert.equal(result.failureCount, 2);
  assert.ok(result.successCount >= 1);
  assert.match(result.firstEntryError, /Remote run directory is missing/);
});

test('persistent heartbeat failure keeps the first cause and stops sending', { skip: !hasPwsh }, () => {
  const result = scenario('fatal-failure');
  assert.equal(result.detected, true);
  assert.equal(result.failure.code, 'controller-heartbeat-failed');
  assert.match(result.failure.reason, /boom-ssh-down/);
  assert.equal(result.callsAfterFailure, 0);
});

test('a hung SSH call is killed at its timeout and heartbeats continue', { skip: !hasPwsh }, () => {
  const result = scenario('hung-call');
  assert.equal(result.firstTimedOut, true);
  assert.ok(result.successCount >= 1);
  assert.equal(result.failure, null);
  assert.equal(result.hungProcessAlive, false);
});

test('cancellation and cleanup are prompt, leave no process and are idempotent', { skip: !hasPwsh }, () => {
  const result = scenario('cancellation');
  assert.ok(result.stopSeconds < 5, `stop took ${result.stopSeconds}s`);
  assert.equal(result.inFlightAlive, false);
  assert.equal(result.callsAfterStop, 0);
  assert.equal(result.finished, true);
  assert.equal(result.runspaceState, 'Closed');
  assert.equal(result.secondStopOk, true);
});

test('start acknowledgement is only reported after the generator confirms it', { skip: !hasPwsh }, () => {
  const result = scenario('startup-handshake');
  assert.equal(result.ackBeforeStart, false);
  assert.equal(result.acked, true);
  assert.equal(result.callsAtAck, 3);
  assert.equal(result.startSignal, '2026-12-20T08:25:15.4419057Z');
  assert.equal(result.failure, null);
});

test('heartbeat-loss simulation stops heartbeats without cancelling or failing', { skip: !hasPwsh }, () => {
  const result = scenario('heartbeat-loss-simulation');
  assert.equal(result.simulated, true);
  assert.equal(result.callsAfterSimulation, 0);
  assert.equal(result.cancelCalls, 0);
  assert.equal(result.failure, null);
});

// Wiring and invariants (static): these do not execute run.ps1, which needs the Windows two-machine setup.
test('run.ps1 uses the decoupled heartbeat and keeps controller and generator stop reasons apart', () => {
  const run = read('run.ps1');
  assert.match(run, /Import-Module .*controller-heartbeat\.psm1/);
  assert.match(run, /Start-ControllerHeartbeat/);
  assert.doesNotMatch(run, /Invoke-RemoteSignal/);
  assert.doesNotMatch(run, /\$safetyStop = \$remoteRunRecord\.safetyStop/, 'remote record must not overwrite the controller cause');
  assert.match(run, /controllerSafetyStop=\$controllerSafetyStop/);
  assert.match(run, /generatorSafetyStop=\$generatorSafetyStop/);
  assert.match(run, /Stop-ControllerHeartbeat/);
  assert.match(run, /SimulateHeartbeatLossAfterSeconds/);
});

test('watchdog threshold and resource-guard limits are unchanged', () => {
  assert.match(read('remote-k6.ps1'), /\$age -gt 25\b/);
  const guard = read('resource-guard.psm1');
  for (const line of ['availableMiB = 600', 'availableSamples = 3', 'pagesPerSec = 1000', 'pagingSamples = 3',
    'hostCpuPercent = 95', 'hostCpuSamples = 4', 'k6CpuPercentHost = 70', 'k6CpuSamples = 3']) {
    assert.ok(guard.includes(line), `missing ${line}`);
  }
});
