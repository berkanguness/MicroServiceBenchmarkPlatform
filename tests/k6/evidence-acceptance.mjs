// Read-only evidence acceptance table for the delivery package.
// Usage: node evidence-acceptance.mjs --results <dir> [--audit <controller-audit.json>] [--out <file.md>]
// It never writes inside --results. It reports only what the records contain: a missing value stays
// empty, and no run is labelled official because the runner never marks one as such.
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const resultsDir = arg('--results');
if (!resultsDir) { console.error('--results is required'); process.exit(2); }

const readJson = (file) => {
  if (!existsSync(file)) return null;
  try { return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch { return undefined; }
};
const readText = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');

const audit = new Map();
const auditFile = arg('--audit');
if (auditFile) for (const row of readJson(auditFile) ?? []) audit.set(row.runId, row);

const seconds = (a, b) => {
  const t0 = Date.parse(a), t1 = Date.parse(b);
  return Number.isFinite(t0) && Number.isFinite(t1) && t1 >= t0 ? ((t1 - t0) / 1000).toFixed(1) : '';
};
const maxVus = (dir) => {
  for (const f of ['generator-console.stdout.log', 'controller-ssh.stdout.log', 'console.stdout.log']) {
    const m = readText(join(dir, f)).match(/(\d+)\s+(?:max\s+)?(?:looping\s+)?VUs/i);
    if (m) return m[1];
  }
  return '';
};
const checks = (summary) => {
  const m = summary?.data?.metrics;
  const v = m?.checks?.values;
  if (v && Number.isFinite(v.passes)) return `${v.passes}/${v.passes + (v.fails ?? 0)} check`;
  const it = m?.iterations?.values?.count;
  if (!Number.isFinite(it)) return '';
  const failed = m?.http_req_failed?.values?.rate;
  return Number.isFinite(failed) ? `${it} iter, hata %${(failed * 100).toFixed(2)}` : `${it} iter`;
};

function verdict(run, issues, summaryState) {
  const stop = run.safetyStop?.code || run.recoveryAlert?.code || run.generatorSafetyStop?.code || run.controllerSafetyStop?.code;
  if (stop) return `Geçersiz: ${stop}`;
  if (/invalid/.test(run.resultStatus)) return `Geçersiz: ${run.resultStatus}`;
  if (run.exitCode !== 0) return 'Geçersiz: çıkış kodu ≠ 0';
  if (issues.length) return `Geçersiz: ${issues.join(', ')}`;
  if (summaryState === 'missing') return 'Eksik: summary yok';
  if (run.evidence !== 'backend') return `Kapsam dışı: ${run.evidence}`;
  return 'Hazırlık/pilot kanıtı (resmî değil)';
}

const rows = [];
for (const name of readdirSync(resultsDir).sort()) {
  const dir = join(resultsDir, name);
  const run = readJson(join(dir, 'run.json'));
  if (!run) continue;
  const twoMachine = run.executionTopology?.mode === 'two-machine';
  const summary = readJson(join(dir, twoMachine ? 'generator-summary.json' : 'summary.json'));
  const a = audit.get(run.runId);
  const issues = a?.issues ?? [];
  rows.push({
    start: run.startedAt ?? '',
    runId: run.runId ?? name,
    folder: name,
    topology: twoMachine ? 'iki makine' : 'tek makine',
    what: [run.mode, run.protocol, run.profile || '—'].join(' / '),
    vus: maxVus(dir),
    k6s: seconds(run.k6StartedAt, run.k6EndedAt),
    exit: run.exitCode,
    checks: checks(summary),
    status: run.resultStatus ?? '',
    audit: twoMachine ? (a ? (issues.join(', ') || 'temiz') : 'denetlenmedi') : 'n/a',
    verdict: verdict(run, issues, summary === null ? 'missing' : 'present'),
  });
}
rows.sort((x, y) => Date.parse(x.start) - Date.parse(y.start));

const count = (p) => rows.filter((r) => p(r)).length;
const lines = [
  '| # | Başlangıç | runId | Topoloji | Mod / protokol / profil | Maks. VU | k6 süresi (s) | Çıkış | Checks / iterasyon | resultStatus | İki makine denetimi | Karar |',
  '|---:|---|---|---|---|---:|---:|---:|---:|---|---|---|',
  ...rows.map((r, i) => `| ${i + 1} | ${r.start.slice(0, 19)} | \`${r.runId.slice(0, 8)}\` | ${r.topology} | ${r.what} | ${r.vus} | ${r.k6s} | ${r.exit ?? ''} | ${r.checks} | ${r.status} | ${r.audit} | ${r.verdict} |`),
  '',
  `Toplam ${rows.length} koşu kaydı. Geçersiz/eksik: ${count((r) => !r.verdict.startsWith('Hazırlık') && !r.verdict.startsWith('Kapsam'))}. ` +
    `Hazırlık/pilot kanıtı: ${count((r) => r.verdict.startsWith('Hazırlık'))}. Kapsam dışı (mock): ${count((r) => r.verdict.startsWith('Kapsam'))}. Resmî kabul edilmiş koşu: 0.`,
];
const out = arg('--out');
if (out) writeFileSync(out, lines.join('\n') + '\n', 'utf8'); else console.log(lines.join('\n'));
