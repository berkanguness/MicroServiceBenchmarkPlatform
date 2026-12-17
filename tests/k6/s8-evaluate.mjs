import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { evaluateS8Artifacts } from './lib/s8-recovery.mjs';

const [summaryPath, runPath, resourcePath, outputPath] = process.argv.slice(2);
if (![summaryPath, runPath, resourcePath, outputPath].every(Boolean)) {
  throw new Error('Usage: node tests/k6/s8-evaluate.mjs <summary.json> <run.json> <resource-monitor.json> <output.json>');
}
const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const summary = readJson(summaryPath);
const run = readJson(runPath);
const resources = readJson(resourcePath);
if (!Array.isArray(resources)) throw new Error('resource-monitor.json must contain an array.');
const evaluation = evaluateS8Artifacts(summary, run, resources);
const result = {
  schemaVersion: 1,
  runId: summary.runId ?? run.runId ?? null,
  protocol: summary.config?.protocol ?? run.protocol ?? null,
  workload: summary.config?.scenario ?? null,
  baseline: summary.phaseMetrics?.baseline ?? null,
  saturation: summary.phaseMetrics?.saturation ?? null,
  evaluation,
};
writeFileSync(resolve(outputPath), `${JSON.stringify(result, null, 2)}\n`);
console.log(`S8 evaluation: ${evaluation.status}; recovery=${evaluation.recoverySeconds ?? 'unverified'}s; targetMet=${evaluation.targetMet}`);
