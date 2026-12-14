import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));

function evaluate(samples) {
  const tmp = mkdtempSync(join(tmpdir(), 'ym491-resource-guard-'));
  const input = join(tmp, 'samples.json');
  writeFileSync(input, JSON.stringify(samples));
  const modulePath = resolve(root, 'tests/k6/resource-guard.psm1').replaceAll("'", "''");
  const inputPath = input.replaceAll("'", "''");
  const command = `$ErrorActionPreference='Stop'; Import-Module '${modulePath}'; $json=Get-Content -LiteralPath '${inputPath}' -Raw; $samples=ConvertFrom-Json -InputObject $json; $decision=Get-ResourceSafetyDecision -Samples $samples; if ($null -eq $decision) { 'null' } else { $decision | ConvertTo-Json -Compress }`;
  try {
    const output = execFileSync('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command,
    ], { cwd: root, encoding: 'utf8', windowsHide: true });
    return JSON.parse(output.trim());
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function stable(samples) {
  const tmp = mkdtempSync(join(tmpdir(), 'ym491-resource-stability-'));
  const input = join(tmp, 'samples.json');
  writeFileSync(input, JSON.stringify(samples));
  const modulePath = resolve(root, 'tests/k6/resource-guard.psm1').replaceAll("'", "''");
  const inputPath = input.replaceAll("'", "''");
  const command = `$ErrorActionPreference='Stop'; Import-Module '${modulePath}'; $json=Get-Content -LiteralPath '${inputPath}' -Raw; $samples=ConvertFrom-Json -InputObject $json; Test-ResourceStabilityWindow -Samples $samples`;
  try {
    return execFileSync('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command,
    ], { cwd: root, encoding: 'utf8', windowsHide: true }).trim() === 'True';
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

const sample = overrides => ({
  availableMiB: 1200, pagesPerSec: 0, hostCpuPercent: 35, k6CpuPercentHost: 12,
  ...overrides,
});

test('resource guard ignores isolated paging and CPU spikes', {
  skip: process.platform !== 'win32',
}, () => {
  const window = [sample({ pagesPerSec: 5000 }), sample({ hostCpuPercent: 99 }),
    sample({ pagesPerSec: 0, hostCpuPercent: 40 }), sample({})];
  assert.equal(evaluate(window), null);
  assert.equal(stable(window.slice(0, 3)), false);
  assert.equal(stable(window), false);
  assert.equal(stable([...window, sample({})]), true);
});

test('resource guard stops only after persistent paging, memory, or host saturation', {
  skip: process.platform !== 'win32',
}, () => {
  assert.equal(evaluate([sample({ pagesPerSec: 1500 }), sample({ pagesPerSec: 2000 }),
    sample({ pagesPerSec: 1100 })]).code, 'sustained-paging');
  assert.equal(evaluate([sample({ availableMiB: 580 }), sample({ availableMiB: 550 }),
    sample({ availableMiB: 500 })]).code, 'host-memory-low');
  assert.equal(evaluate([sample({ hostCpuPercent: 96 }), sample({ hostCpuPercent: 99 }),
    sample({ hostCpuPercent: 97 }), sample({ hostCpuPercent: 98 })]).code, 'host-cpu-saturated');
});

test('resource guard fails closed on k6 saturation and container instability', {
  skip: process.platform !== 'win32',
}, () => {
  assert.equal(evaluate([sample({ k6CpuPercentHost: 75 }), sample({ k6CpuPercentHost: 80 }),
    sample({ k6CpuPercentHost: 71 })]).code, 'load-generator-saturated');
  assert.equal(evaluate([sample({}), sample({ containerFailure: 'lab-postgres restarted' })]).code,
    'container-failure');
});
