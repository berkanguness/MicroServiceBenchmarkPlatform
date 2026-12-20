// Analyses a run-pairs.ps1 output folder with the rule pre-registered in PROTOKOL.md.
// Usage: node analyze.mjs <outRoot>   -> writes <outRoot>/analysis.json and <outRoot>/SONUC.md
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const read = (f) => JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
const LIMIT = 3;
// PROTOKOL.md (pre-registered, commit 5486978): 5 pairs per protocol at these settings. A run under any other plan
// (pilot, fewer pairs, other load) is reported but never yields a pass/fail decision.
export const REGISTERED = { pairs: 5, rate: 200, preAllocatedVUs: 50, maxVUs: 100, warmupSeconds: 30, seconds: 120 };
const PROTOCOLS = ['rest', 'graphql', 'grpc'];
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => a.length < 2 ? 0 : Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) ** 2, 0) / (a.length - 1));

export function analyze(root) {
const schedule = read(join(root, 'schedule.json'));
const planProblems = [];
for (const [k, v] of Object.entries(REGISTERED)) if (k !== 'pairs' && schedule[k] !== v) planProblems.push(`${k}=${schedule[k]} (kayıtlı ${v})`);
for (const protocol of PROTOCOLS) {
  const rows = schedule.rows.filter((r) => r.protocol === protocol);
  const pairNos = [...new Set(rows.map((r) => r.pair))].sort((a, b) => a - b);
  const expected = Array.from({ length: REGISTERED.pairs }, (_, i) => i + 1);
  if (JSON.stringify(pairNos) !== JSON.stringify(expected)) planProblems.push(`${protocol}: planlı çiftler [${pairNos}] (kayıtlı 1…${REGISTERED.pairs})`);
  for (const n of pairNos) { const modes = rows.filter((r) => r.pair === n).map((r) => r.mode).sort().join(','); if (modes !== 'OFF,ON') planProblems.push(`${protocol} çift ${n}: kollar ${modes}`); }
}
function interpolate(samples, t, key) {
  const pts = samples.map((s) => ({ t: Date.parse(s.timestamp), v: s[key] })).sort((a, b) => a.t - b.t);
  if (t <= pts[0].t || t >= pts.at(-1).t) throw Error('measurement window outside backend samples');
  const i = pts.findIndex((p) => p.t >= t);
  const a = pts[i - 1], b = pts[i];
  return a.v + (b.v - a.v) * (t - a.t) / (b.t - a.t);
}

const trials = [];
for (const name of readdirSync(root)) {
  const dir = join(root, name);
  if (!existsSync(join(dir, 'trial.json'))) continue;
  const trial = read(join(dir, 'trial.json'));
  const row = { dir: name, ...trial };
  if (trial.valid) {
    const verdict = read(join(dir, 'verdict.json'));
    const summary = read(join(dir, 'summary.json')).metrics;
    const backend = read(join(dir, 'backend-samples.json'));
    const start = Date.parse(verdict.k6StartedAt) + schedule.warmupSeconds * 1000;
    const end = start + schedule.seconds * 1000;
    const inWindow = backend.filter((s) => { const t = Date.parse(s.timestamp); return t >= start && t <= end; });
    const successes = summary.qa_successes?.count ?? 0;
    const started = summary.qa_started?.count ?? 0;
    const failureRate = summary.qa_failure_rate?.value ?? 1;
    const dropped = summary.dropped_iterations?.count ?? 0;
    const integrity = summary.qa_data_integrity_errors?.count ?? 0;
    Object.assign(row, {
      p95Ms: summary.qa_operation_ms['p(95)'], p99Ms: summary.qa_operation_ms['p(99)'], medMs: summary.qa_operation_ms.med,
      successfulRps: successes / schedule.seconds, started, successes, failureRate, dropped, integrity,
      cpuSeconds: (interpolate(backend, end, 'usageUsec') - interpolate(backend, start, 'usageUsec')) / 1e6,
      peakMiB: Math.max(...inWindow.map((s) => s.memoryBytes)) / 1048576,
    });
    row.cpuMsPerOp = 1000 * row.cpuSeconds / successes;
    // Pre-registered validity rule: complete open-model load, no errors, no drops, no integrity errors.
    const expected = schedule.rate * schedule.seconds;
    row.valid = failureRate === 0 && dropped === 0 && integrity === 0 && started === expected && successes === expected && inWindow.length >= 3;
    if (!row.valid) row.invalidReason = `failureRate=${failureRate} dropped=${dropped} integrity=${integrity} started=${started}/${expected} successes=${successes}`;
  }
  trials.push(row);
}

const pairs = [];
for (const protocol of PROTOCOLS) {
  for (const pair of [...new Set(schedule.rows.map((r) => r.pair))]) {
    const valid = trials.filter((t) => t.valid && t.protocol === protocol && t.pair === pair);
    const pick = (mode) => valid.filter((t) => t.mode === mode).sort((a, b) => b.attempt - a.attempt)[0];
    const on = pick('ON'), off = pick('OFF');
    if (!on || !off || on.attempt !== off.attempt) { pairs.push({ protocol, pair, valid: false }); continue; }
    const pct = (k) => 100 * (on[k] - off[k]) / off[k];
    pairs.push({ protocol, pair, valid: true, firstMode: on.firstMode, attempt: on.attempt,
      p95Pct: pct('p95Ms'), cpuPct: pct('cpuSeconds'), p99Pct: pct('p99Ms'), rpsPct: pct('successfulRps'), peakMiBPct: pct('peakMiB'),
      on: { p95Ms: on.p95Ms, cpuSeconds: on.cpuSeconds, peakMiB: on.peakMiB, successfulRps: on.successfulRps },
      off: { p95Ms: off.p95Ms, cpuSeconds: off.cpuSeconds, peakMiB: off.peakMiB, successfulRps: off.successfulRps } });
  }
}

const verdicts = {};
for (const protocol of PROTOCOLS) {
  const ok = pairs.filter((p) => p.protocol === protocol && p.valid);
  const stats = (k) => { const v = ok.map((p) => p[k]); return v.length ? { median: median(v), mean: mean(v), sd: sd(v), min: Math.min(...v), max: Math.max(...v), n: v.length } : null; };
  const s = { p95Pct: stats('p95Pct'), cpuPct: stats('cpuPct'), p99Pct: stats('p99Pct'), rpsPct: stats('rpsPct'), peakMiBPct: stats('peakMiBPct') };
  const validNos = ok.map((p) => p.pair).sort((a, b) => a - b);
  const complete = planProblems.length === 0 && JSON.stringify(validNos) === JSON.stringify(Array.from({ length: REGISTERED.pairs }, (_, i) => i + 1));
  verdicts[protocol] = { validPairs: ok.length, requiredPairs: REGISTERED.pairs, ...s,
    result: planProblems.length ? 'karar verilmedi (plan önceden kayıtlı planla uyuşmuyor)'
      : !complete ? `eksik (${ok.length}/${REGISTERED.pairs} geçerli çift; karar verilmedi)`
      : s.p95Pct.median <= LIMIT && s.cpuPct.median <= LIMIT ? `≤ %${LIMIT} (sağlandı)` : `> %${LIMIT} (sağlanmadı)` };
}
const all = Object.values(verdicts);
const overall = planProblems.length ? `karar verilemedi: plan önceden kayıtlı planla uyuşmuyor (${planProblems.join('; ')})`
  : all.some((v) => !v.result.startsWith('≤') && !v.result.startsWith('>')) ? 'karar verilemedi (eksik çift var)'
  : all.every((v) => v.result.startsWith('≤')) ? `gereksinim sağlandı: üç protokolde de medyan ek yük ≤ %${LIMIT}`
  : `gereksinim sağlanmadı: en az bir protokolde medyan ek yük > %${LIMIT}`;
return { schedule, planProblems, trials, pairs, verdicts, overall };
}

export function writeReport(root, a) {
const { schedule, trials, pairs, verdicts, overall } = a;
writeFileSync(join(root, 'analysis.json'), JSON.stringify({ schedule: { ...schedule, rows: undefined }, planProblems: a.planProblems, trials, pairs, verdicts, overall }, null, 2));

const f = (x, d = 2) => (x == null ? '-' : x.toFixed(d));
let md = `# İzleme açık/kapalı ek yükü — sonuç\n\nÖnceden kayıtlı kural: PROTOKOL.md. QA \`${schedule.qaSha}\`, backend \`${schedule.backendSha}\`, veri kümesi \`${schedule.dataset.slice(0, 16)}…\`.\n`;
md += `Yük: S1, açık model ${schedule.rate} istek/s, ${schedule.warmupSeconds} s ısınma + ${schedule.seconds} s ölçüm, Acer üreticisi.\n\n`;
md += `**Genel sonuç:** ${overall}\n\n| Protokol | Geçerli çift | p95 Δ% medyan (min…maks, SD) | CPU-s Δ% medyan (min…maks, SD) | p99 Δ% medyan | Başarılı RPS Δ% medyan | Tepe MiB Δ% medyan | Karar |\n|---|---|---|---|---|---|---|---|\n`;
for (const [p, v] of Object.entries(verdicts)) {
  md += `| ${p} | ${v.validPairs} | ${f(v.p95Pct?.median)} (${f(v.p95Pct?.min)}…${f(v.p95Pct?.max)}, ${f(v.p95Pct?.sd)}) | ${f(v.cpuPct?.median)} (${f(v.cpuPct?.min)}…${f(v.cpuPct?.max)}, ${f(v.cpuPct?.sd)}) | ${f(v.p99Pct?.median)} | ${f(v.rpsPct?.median)} | ${f(v.peakMiBPct?.median)} | ${v.result} |\n`;
}
md += `\nΔ% = 100·(ON − OFF) / OFF; pozitif değer izlemenin ek yükünü gösterir.\n\n## Çiftler\n| Protokol | Çift | İlk mod | Deneme | p95 ON / OFF (ms) | CPU-s ON / OFF | p95 Δ% | CPU Δ% |\n|---|---|---|---|---|---|---|---|\n`;
for (const p of pairs) md += p.valid
  ? `| ${p.protocol} | ${p.pair} | ${p.firstMode} | ${p.attempt} | ${f(p.on.p95Ms)} / ${f(p.off.p95Ms)} | ${f(p.on.cpuSeconds, 1)} / ${f(p.off.cpuSeconds, 1)} | ${f(p.p95Pct)} | ${f(p.cpuPct)} |\n`
  : `| ${p.protocol} | ${p.pair} | - | - | geçersiz | - | - | - |\n`;
const bad = trials.filter((t) => !t.valid);
md += `\n## Geçersiz denemeler (${bad.length})\n` + (bad.length ? bad.map((t) => `- \`${t.dir}\`: ${t.reason ?? t.invalidReason ?? (t.controllerGuardStop ? 'controller guard: ' + t.controllerGuardStop.code : 'üretici guard veya k6 çıkışı, verdict.json')}`).join('\n') : '- yok') + '\n';
writeFileSync(join(root, 'SONUC.md'), md);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = process.argv[2];
  if (!root) throw Error('usage: node analyze.mjs <outRoot>');
  const a = analyze(root); writeReport(root, a); console.log(a.overall);
}
