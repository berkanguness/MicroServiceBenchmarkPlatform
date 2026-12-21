// S8b analysis (rules pre-registered in PROTOKOL.md before the first trial; acceptance from lib/evidence.mjs S8b
// and lib/s8-recovery.mjs S8_ACCEPTANCE). Usage: node analyze-s8b.mjs <OutRoot>
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RULES = Object.freeze({
  outageSeconds: 10, outageToleranceSeconds: 1, reconnectMaxSeconds: 60, recoveryMaxSeconds: 180,
  windowSeconds: 30, minThroughputRatio: 0.9, maxErrorRateExclusive: 0.01, repetitions: 3,
  rate: 200, preAllocatedVUs: 50, maxVUs: 100, warmupSeconds: 30, seconds: 300, outageAtSecond: 60,
});
const PROTOCOLS = ['rest', 'graphql', 'grpc'];
const read = (f) => JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));

// k6 CSV: one row per sample. Returns measured operations [{t, ok}] (qa_failure_rate), dropped iterations [t]
// and status counts of failed requests (http_reqs / grpc_req_duration with a non-OK status).
export function parsePoints(csv) {
  const lines = csv.split('\n'); const head = lines[0].split(',');
  const col = (n) => head.indexOf(n);
  const [iName, iTime, iValue, iStatus] = [col('metric_name'), col('timestamp'), col('metric_value'), col('status')];
  const ops = [], dropped = [], statuses = {};
  for (let k = 1; k < lines.length; k++) {
    const f = lines[k].split(','); if (f.length < 3) continue;
    const name = f[iName], t = Number(f[iTime]), v = Number(f[iValue]);
    if (name === 'qa_failure_rate') ops.push({ t, ok: v === 0 });
    else if (name === 'dropped_iterations') for (let n = 0; n < v; n++) dropped.push(t);
    else if ((name === 'http_reqs' || name === 'grpc_req_duration') && iStatus >= 0) {
      const s = f[iStatus]; if (s && s !== '200' && s !== '0') statuses[s] = (statuses[s] || 0) + 1;
    }
  }
  return { ops, dropped, statuses };
}

// One trial. Times in ms since epoch. t0 = DB start command; measurement window = [m0, m1).
export function evaluateTrial({ events, verdict, summary, points, plan }) {
  const r = { id: events.id, protocol: events.protocol, repetition: events.repetition, attempt: events.attempt ?? 1, invalid: [] };
  const k6Start = Date.parse(verdict?.k6StartedAt ?? events.k6StartedAt);
  if (!Number.isFinite(k6Start)) r.invalid.push('k6 did not start');
  if (verdict?.guardStop) r.invalid.push('generator guard stop: ' + (verdict.guardStop.code ?? 'yes'));
  if (events.controllerGuardStop) r.invalid.push('controller guard stop: ' + (events.controllerGuardStop.code ?? 'yes'));
  if (verdict && verdict.k6Exit !== undefined && verdict.k6Exit !== 0) r.invalid.push('k6 exit ' + verdict.k6Exit);
  if (!events.stoppedAt || !events.startCommandAt) r.invalid.push(events.markerError ? 'outage not injected (' + events.markerError + ')' : 'outage not injected');
  const stopped = Date.parse(events.stoppedAt), t0 = Date.parse(events.startCommandAt);
  r.outageSecondsExact = (t0 - stopped) / 1000;
  if (Math.abs(r.outageSecondsExact - RULES.outageSeconds) > RULES.outageToleranceSeconds) r.invalid.push(`outage ${r.outageSecondsExact.toFixed(2)} s`);
  r.outageSeconds = Math.round(r.outageSecondsExact);
  if (!points) r.invalid.push('points.csv.gz missing');
  const m0 = k6Start + plan.warmupSeconds * 1000, m1 = m0 + plan.seconds * 1000;
  if (points && !r.invalid.length) {
    const ops = points.ops.filter((o) => o.t >= m0 && o.t < m1);
    const drops = points.dropped.filter((t) => t >= m0 && t < m1);
    r.operations = ops.length; r.failed = ops.filter((o) => !o.ok).length; r.dropped = drops.length;
    r.errors = r.failed + r.dropped; r.failedStatuses = points.statuses;
    const before = ops.filter((o) => o.t < stopped);
    // Reported apart and not attributed to the outage (21 Dec): failures and dropped iterations before the DB stop.
    r.failedBeforeOutage = before.filter((o) => !o.ok).length; r.droppedBeforeOutage = drops.filter((t) => t < stopped).length;
    r.errorsBeforeOutage = r.failedBeforeOutage + r.droppedBeforeOutage;
    r.errorsFromOutage = r.errors - r.errorsBeforeOutage;
    r.firstErrorAfterStopSeconds = (() => { const f = ops.find((o) => o.t >= stopped && !o.ok); return f ? (f.t - stopped) / 1000 : null; })();
    // Reconnect: first successful operation completed after the DB start command.
    const first = ops.find((o) => o.t >= t0 && o.ok);
    r.reconnectSeconds = first ? (first.t - t0) / 1000 : null;
    // Recovery: earliest R >= t0 (1 s steps) such that every 30 s window from R to the end of measurement has
    // >= 90% of the target successful throughput, and [R, m1) has an error rate (failed + dropped) below 1%.
    const sec = (t) => Math.floor((t - t0) / 1000), last = Math.floor((m1 - t0) / 1000);
    const okPer = new Array(last + 1).fill(0), badPer = new Array(last + 1).fill(0);
    for (const o of ops) if (o.t >= t0) (o.ok ? okPer : badPer)[sec(o.t)]++;
    for (const t of drops) if (t >= t0) badPer[sec(t)]++;
    r.recoverySeconds = null;
    for (let R = 0; R + RULES.windowSeconds <= last; R++) {
      let good = true, ok = 0, bad = 0;
      for (let w = R; w + RULES.windowSeconds <= last; w += RULES.windowSeconds) {
        let s = 0; for (let k = w; k < w + RULES.windowSeconds; k++) s += okPer[k];
        if (s < RULES.minThroughputRatio * plan.rate * RULES.windowSeconds) { good = false; break; }
      }
      if (!good) continue;
      for (let k = R; k < last; k++) { ok += okPer[k]; bad += badPer[k]; }
      if (ok + bad > 0 && bad / (ok + bad) < RULES.maxErrorRateExclusive) { r.recoverySeconds = R; break; }
    }
    r.recoveryObservableSeconds = last - RULES.windowSeconds;
  }
  r.datasetBefore = events.datasetBefore; r.datasetAfter = events.datasetAfter;
  r.integrity = events.datasetBefore === plan.dataset && events.datasetAfter === plan.dataset;
  r.serviceHealthyAfter = events.serviceHealthyAfter === true; r.serviceRestarts = events.serviceRestarts;
  r.timeline = { stopCommandAt: events.stopCommandAt, stoppedAt: events.stoppedAt, startCommandAt: events.startCommandAt,
    postgresHealthyAt: events.postgresHealthyAt, postgresHealthySeconds: events.postgresHealthyAt ? (Date.parse(events.postgresHealthyAt) - t0) / 1000 : null };
  r.valid = r.invalid.length === 0;
  if (r.valid) {
    r.reasons = [];
    if (!(r.errors > 0)) r.reasons.push('no errors observed: outage not effective');
    if (r.outageSeconds !== RULES.outageSeconds) r.reasons.push('outage != 10 s');
    if (r.reconnectSeconds === null || r.reconnectSeconds > RULES.reconnectMaxSeconds) r.reasons.push('reconnect > 60 s');
    if (r.recoverySeconds === null || r.recoverySeconds > RULES.recoveryMaxSeconds) r.reasons.push('recovery > 180 s or not reached');
    if (!r.integrity) r.reasons.push('dataset checksum changed');
    if (!r.serviceHealthyAfter) r.reasons.push('service not healthy after');
    r.pass = r.reasons.length === 0;
  }
  return r;
}

export function analyze(root) {
  const plan = read(join(root, 'plan.json'));
  const planProblems = Object.keys(RULES).filter((k) => k in plan && plan[k] !== RULES[k]).map((k) => `${k}=${plan[k]} (kayıtlı ${RULES[k]})`);
  if (plan.repetitions !== RULES.repetitions) planProblems.push(`repetitions=${plan.repetitions}`);
  const trials = [];
  for (const d of readdirSync(root, { withFileTypes: true }).filter((x) => x.isDirectory() && /^r\d-/.test(x.name))) {
    const dir = join(root, d.name);
    if (!existsSync(join(dir, 'events.json'))) continue;
    const events = read(join(dir, 'events.json'));
    const verdict = existsSync(join(dir, 'verdict.json')) ? read(join(dir, 'verdict.json')) : null;
    const summary = existsSync(join(dir, 'summary.json')) ? read(join(dir, 'summary.json')) : null;
    const gz = join(dir, 'points.csv.gz');
    const points = existsSync(gz) ? parsePoints(gunzipSync(readFileSync(gz)).toString('utf8')) : null;
    trials.push({ dir: d.name, ...evaluateTrial({ events, verdict, summary, points, plan }) });
  }
  // Per slot (repetition/protocol): the highest attempt counts (one pre-registered re-run).
  const slots = {};
  for (const t of trials) { const k = `r${t.repetition}/${t.protocol}`; if (!slots[k] || t.attempt > slots[k].attempt) slots[k] = t; }
  const verdicts = {};
  for (const p of PROTOCOLS) {
    const s = Object.values(slots).filter((t) => t.protocol === p);
    const valid = s.filter((t) => t.valid);
    verdicts[p] = { validTrials: valid.length, required: RULES.repetitions, passed: valid.filter((t) => t.pass).length,
      result: planProblems.length ? 'KARAR VERİLEMEDİ (plan kayıtlı planla uyuşmuyor)'
        : valid.some((t) => !t.pass) ? 'SAĞLANMADI'
        : valid.length < RULES.repetitions ? `KARAR VERİLEMEDİ (${valid.length}/${RULES.repetitions} geçerli deneme)` : 'SAĞLANDI' };
  }
  const v = Object.values(verdicts);
  const overall = v.some((x) => x.result === 'SAĞLANMADI') ? 'SAĞLANMADI'
    : v.every((x) => x.result === 'SAĞLANDI') ? 'SAĞLANDI' : 'KARAR VERİLEMEDİ';
  return { plan, planProblems, trials, slots, verdicts, overall };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = process.argv[2]; if (!root) throw Error('usage: node analyze-s8b.mjs <OutRoot>');
  const a = analyze(root);
  writeFileSync(join(root, 'analysis.json'), JSON.stringify(a, null, 2));
  const row = (t) => `| r${t.repetition} | ${t.protocol} | ${t.attempt} | ${t.valid ? 'geçerli' : 'GEÇERSİZ: ' + t.invalid.join('; ')} | ${t.outageSecondsExact?.toFixed(2) ?? '—'} | ${t.errorsBeforeOutage ?? '—'}${t.errorsBeforeOutage != null ? ` (${t.failedBeforeOutage}/${t.droppedBeforeOutage})` : ''} | ${t.errorsFromOutage ?? '—'} | ${t.errors ?? '—'} | ${t.firstErrorAfterStopSeconds ?? '—'} | ${t.timeline.postgresHealthySeconds?.toFixed(1) ?? '—'} | ${t.reconnectSeconds ?? '—'} | ${t.recoverySeconds ?? '—'} | ${t.integrity ? 'aynı' : 'FARKLI'} | ${t.serviceRestarts ?? '—'} | ${t.valid ? (t.pass ? 'GEÇTİ' : 'KALDI: ' + t.reasons.join('; ')) : '—'} |`;
  const md = `# S8b — yük altında veritabanı kesintisi: sonuç\n\nResmî kampanya S8 sonucu değildir. Kurallar: PROTOKOL.md (ilk denemeden önce kaydedildi).\n\n`
    + (a.planProblems.length ? `**Plan uyuşmazlığı:** ${a.planProblems.join('; ')}\n\n` : '')
    + `| Tekrar | Protokol | Deneme | Geçerlilik | Kesinti (s) | Kesinti öncesi hata+düşen (hata/düşen) | Durdurmadan itibaren hata+düşen | Toplam hata+düşen | İlk hata (s, durdurmadan) | PG sağlıklı (s, başlatmadan) | Yeniden bağlanma (s) | Toparlanma (s) | Veri kümesi | Servis restart sayacı | Sonuç |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`
    + a.trials.sort((x, y) => x.repetition - y.repetition || x.protocol.localeCompare(y.protocol) || x.attempt - y.attempt).map(row).join('\n')
    + `\n\n"Kesinti öncesi" sütunu, ölçüm penceresinde DB durdurma anından önceki başarısız işlemleri ve düşen iterasyonları gösterir. Bunlar DB kesintisine atfedilmez; nedenleri ayrıca kanıtlanmadıkça NEDEN BİLİNMİYOR.`
    + `\n\n| Protokol | Geçerli deneme | Geçen | Sonuç |\n|---|---|---|---|\n`
    + PROTOCOLS.map((p) => `| ${p} | ${a.verdicts[p].validTrials}/${a.verdicts[p].required} | ${a.verdicts[p].passed} | ${a.verdicts[p].result} |`).join('\n')
    + `\n\n**Genel:** ${a.overall}\n\nHatalı isteklerin durum kodları (deneme başına): ${a.trials.map((t) => `${t.dir}: ${JSON.stringify(t.failedStatuses ?? {})}`).join('; ')}\n`;
  writeFileSync(join(root, 'SONUC.md'), md);
  console.log(a.overall);
}
