// Night report (21 Dec 2026): copies the small evidence files of the night experiments into sonuclar/, writes the
// SHA-256 inventory, GECE-RAPORU.md and the night section of KAPSAM-ESLESTIRME-AZRA.md. Reads only; no measurement.
// Usage: node make-night-report.mjs <workDir>   (workDir holds onoff-run4, cancel-run*, s8b-run1, night-chain-status.json)
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const work = process.argv[2]; if (!work) throw Error('usage: node make-night-report.mjs <workDir>');
const res = join(here, 'sonuclar');
const read = (f) => JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
const tryRead = (f) => { try { return read(f); } catch { return null; } };
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
const BIG = 5 * 1048576; // files above 5 MiB stay out of Git: listed with path and SHA-256 only
const inventory = [], excluded = [];

function copyTree(src, dst) {
  if (!existsSync(src)) return false;
  for (const e of readdirSync(src, { withFileTypes: true })) {
    const s = join(src, e.name), d = join(dst, e.name);
    if (e.isDirectory()) { copyTree(s, d); continue; }
    if (/\.config$/.test(e.name)) continue; // ssh config: no secrets, but not evidence
    const size = statSync(s).size;
    if (size > BIG) { excluded.push({ path: s, bytes: size, sha256: sha(s) }); continue; }
    mkdirSync(dirname(d), { recursive: true }); copyFileSync(s, d);
    inventory.push({ path: relative(here, d).replaceAll('\\', '/'), bytes: size, sha256: sha(d) });
  }
  return true;
}
const cancelDir = ['cancel-run2', 'cancel-run1'].map((d) => join(work, d)).find((d) => existsSync(join(d, 'results.json')));
const parts = {
  onoff: copyTree(join(work, 'onoff-run4'), join(res, 'izleme-ek-yuku')),
  cancel: cancelDir ? copyTree(cancelDir, join(res, 'istemci-iptali')) : false,
  s8b: copyTree(join(work, 's8b-run1'), join(res, 's8b')),
};
for (const f of ['night-chain.log', 'night-chain-status.json']) if (existsSync(join(work, f))) {
  copyFileSync(join(work, f), join(here, 'gece-' + f));
  inventory.push({ path: 'gece-' + f, bytes: statSync(join(here, 'gece-' + f)).size, sha256: sha(join(here, 'gece-' + f)) });
}
const status = tryRead(join(work, 'night-chain-status.json')) ?? {};
const onoff = tryRead(join(res, 'izleme-ek-yuku', 'analysis.json'));
const cancel = tryRead(join(res, 'istemci-iptali', 'results.json'));
const s8b = tryRead(join(res, 's8b', 'analysis.json'));

// Requirement outcome per task, in the night plan's words.
// Pre-registered (PROTOKOL.md): met only if all three protocols are met. So one protocol with a valid five-pair result
// above 3% means NOT met, even if another protocol is undecided; analyze.mjs's overall text reports the undecided part.
const onoffAny = (x) => onoff && Object.values(onoff.verdicts).some((v) => v.result.startsWith(x));
const onoffResult = !onoff ? 'KARAR VERİLEMEDİ (analiz yok)'
  : onoffAny('>') ? 'SAĞLANMADI' : onoff.overall.startsWith('gereksinim sağlandı') ? 'SAĞLANDI' : 'KARAR VERİLEMEDİ';
const cancelBy = (p) => (cancel?.results ?? []).filter((r) => r.protocol === p);
const cancelProto = (p) => { const r = cancelBy(p); if (r.length < 3) return `KARAR VERİLEMEDİ (${r.length}/3 deneme)`;
  if (r.some((x) => !x.pass)) return 'SAĞLANMADI'; if (r.every((x) => x.sourceRulePass)) return 'SAĞLANDI';
  return 'KARAR VERİLEMEDİ (sunucu tarafı iptal gözlenmedi)'; };
const cancelVals = ['rest', 'graphql', 'grpc'].map(cancelProto);
const cancelResult = !cancel ? 'KARAR VERİLEMEDİ (deneme sonucu yok)' : cancelVals.includes('SAĞLANMADI') ? 'SAĞLANMADI' : cancelVals.every((v) => v === 'SAĞLANDI') ? 'SAĞLANDI' : 'KARAR VERİLEMEDİ';
const s8bResult = s8b ? s8b.overall : 'KARAR VERİLEMEDİ (deneme sonucu yok)';
const st = (x) => (x ? 'yürütüldü' : 'yürütülmedi');
const step = (k) => status.steps?.[k] ?? {};
const f = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '—' : Number(x).toFixed(d));

let md = `# Gece raporu — 21 Aralık 2026\n\nOtomatik üretildi (\`make-night-report.mjs\`, ${new Date().toISOString()}). Kaynak: \`gece-night-chain-status.json\`, \`gece-night-chain.log\` ve deney klasörleri. Gece başlangıcı 01:12:48 (+03:00); 09:30'dan sonra yeni yük yok; kesin bitiş 10:30.\n\n`;
md += `| Görev | Deney | Gereksinim sonucu | Başlangıç → bitiş | Kanıt |\n|---|---|---|---|---|\n`;
md += `| 1. İzleme ON/OFF ek yükü ≤ %3 | ${st(parts.onoff)} | **${onoffResult}** | 20 Ara 23:08 → ${step('onoff-rerun-ended').at ?? '—'} | \`sonuclar/izleme-ek-yuku/\` |\n`;
md += `| 2. İstemci iptali | ${st(parts.cancel)} | **${cancelResult}** | ${step('cancel').startedAt ?? '—'} → ${step('cancel').endedAt ?? '—'} | \`sonuclar/istemci-iptali/\` |\n`;
md += `| 3. S8b yük altında DB kesintisi | ${st(parts.s8b)} | **${s8bResult}** | ${step('s8b').startedAt ?? '—'} → ${step('s8b-analysis').at ?? step('s8b').endedAt ?? '—'} | \`sonuclar/s8b/\` |\n`;
md += `| 4. S2 ağ/bayt tablosu | mevcut veriden üretildi | ölçüm değil (tablo) | 01:18 → 01:20 | \`sonuclar/ag-bayt/AG-BAYT.md\` |\n\n`;
md += `Testin çalışmış olması gereksinimin sağlandığı anlamına gelmez; sonuç sütunu önceden kayıtlı kurallardan gelir. S8b ve istemci iptali resmî kampanya S8 sonucu değildir.\n\n`;
md += `## 1. İzleme ON/OFF\n\nKapsam: yalnız uygulama içi izleme (Spring Actuator Prometheus uç noktası ve Micrometer kaydı, \`bench-nomon\` profili). Prometheus sunucusu, Grafana ve cAdvisor gibi dış bileşenler iki kolda da aynı durumdaydı; sonuç bütün izleme sisteminin ek yükü değildir.\n\n`;
md += onoff ? `| Protokol | Geçerli çift | p95 Δ% medyan | CPU-s Δ% medyan | Sonuç |\n|---|---|---|---|---|\n` + Object.entries(onoff.verdicts).map(([p, v]) => `| ${p} | ${v.validPairs}/${v.requiredPairs ?? 5} | ${f(v.p95Pct?.median)} | ${f(v.cpuPct?.median)} | ${v.result} |`).join('\n') + `\n\n**Analiz çıktısı:** ${onoff.overall}. **Gereksinim sonucu:** ${onoffResult} (ön kayıt: gereksinim yalnız üç protokolde de sağlanırsa karşılanır).\n\n` : 'Analiz bulunamadı.\n\n';
if (onoff) {
  const vp = (onoff.pairs ?? []).filter((p) => p.valid);
  md += 'Geçerli çiftlerde yayılım ve kol sırası (sonucu değiştirmez; yorum için):\n\n| Protokol | CPU-s Δ% min…maks | p95 Δ% min…maks | İlk koşan kol (OFF/ON sayısı) |\n|---|---|---|---|\n'
    + ['rest', 'graphql', 'grpc'].map((p) => { const x = vp.filter((q) => q.protocol === p); if (!x.length) return ''; const c = x.map((q) => q.cpuPct), l = x.map((q) => q.p95Pct);
      return `| ${p} | ${f(Math.min(...c), 1)}…${f(Math.max(...c), 1)} | ${f(Math.min(...l), 1)}…${f(Math.max(...l), 1)} | ${x.filter((q) => q.firstMode === 'OFF').length}/${x.filter((q) => q.firstMode === 'ON').length} |`; }).filter(Boolean).join('\n')
    + '\n\nÇift içi farklar geniş bir aralığa yayılıyor. REST çiftlerinin hepsinde rastgele sıra OFF kolunu önce koşturdu; sıra etkisi bu deneyde ayrıştırılamaz (hipotez, kanıtlanmadı). Sonuç önceden kayıtlı kurala göre verilmiştir; sonuç sınır altına düşene kadar yeniden koşulmadı.\n\n';
  const bad = (onoff.trials ?? []).filter((t) => !t.valid);
  md += `Geçersiz denemeler (silinmedi): ${bad.length ? bad.map((t) => `p${t.pair} ${t.protocol} ${t.mode} a${t.attempt}`).join('; ') : 'yok'}. Geçersizlik gerekçesi önceden kayıtlı kuraldır (başlayan işlem tam 24.000, düşen 0). Kök neden: 1/gRPC OFF ve 5/gRPC OFF'ta aynı anda kaynak olayları kayıtlı (Merve paging sıçraması; Acer'da Windows bileşen hizmeti); 23.999 durumları ve 3/gRPC'deki birkaç iterasyonluk düşüş için **NEDEN BİLİNMİYOR** (hipotez: k6 sahne kapanışında son isteğin zamanlaması; doğrudan kanıt yok).\n\n`;
}
md += `## 2. İstemci iptali\n\n`;
md += cancel ? `| Protokol | Tekrar | İptal edilen | Sunucu CLIENT_ABORTED | Havuz boşalma (s) | Sızıntı | Sonraki normal | pass | Kaynak kural |\n|---|---|---|---|---|---|---|---|---|\n` + cancel.results.map((r) => `| ${r.protocol} | ${r.repetition ?? 1} | ${r.cancelled} | ${r.serverClientAborted} | ${r.releasedSeconds ?? '—'} | ${r.leakedConnections} | ${r.afterOk}/100, hata ${r.afterErrors} | ${r.pass} | ${r.sourceRulePass} |`).join('\n') + `\n\nProtokol sonuçları: REST ${cancelVals[0]}, GraphQL ${cancelVals[1]}, gRPC ${cancelVals[2]}. GraphQL'de sunucu \`CLIENT_ABORTED\` üretmediği için sunucu tarafı iptal gözlenemez ve doğrulanmış sayılmaz.\n\n` : 'Deney sonucu yok.\n\n';
md += `## 3. S8b\n\n`;
md += s8b ? `| Tekrar | Protokol | Deneme | Geçerli | Kesinti (s) | Hata | Yeniden bağlanma (s) | Toparlanma (s) | PG sağlıklı (s) | Veri kümesi | Restart sayacı | Sonuç |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n` + s8b.trials.map((t) => `| r${t.repetition} | ${t.protocol} | ${t.attempt} | ${t.valid ? 'evet' : 'HAYIR: ' + t.invalid.join('; ')} | ${f(t.outageSecondsExact)} | ${t.errors ?? '—'} | ${f(t.reconnectSeconds)} | ${t.recoverySeconds ?? '—'} | ${f(t.timeline?.postgresHealthySeconds, 1)} | ${t.integrity ? 'aynı' : 'FARKLI'} | ${t.serviceRestarts ?? '—'} | ${t.valid ? (t.pass ? 'GEÇTİ' : 'KALDI: ' + t.reasons.join('; ')) : '—'} |`).join('\n') + `\n\n` + Object.entries(s8b.verdicts).map(([p, v]) => `- ${p}: ${v.result} (${v.validTrials}/${v.required} geçerli, ${v.passed} geçti)`).join('\n') + `\n\n**Genel:** ${s8b.overall}\n\n` : 'Deney sonucu yok.\n\n';
md += `## Zincir adımları\n\n\`\`\`\n${JSON.stringify(status.steps ?? {}, null, 1).slice(0, 6000)}\n\`\`\`\n\n`;
md += `## Git dışında tutulan büyük dosyalar (5 MiB üstü)\n\n` + (excluded.length ? excluded.map((e) => `- \`${e.path}\` — ${e.bytes} bayt — \`${e.sha256}\``).join('\n') : 'Yok.') + '\n';
writeFileSync(join(here, 'GECE-RAPORU.md'), md);

// SHA inventory of everything copied tonight (plus the excluded files).
let inv = `# Gece kanıtlarının SHA-256 envanteri\n\nÜretim: ${new Date().toISOString()}. Ölçülen backend \`f5230d954ab7648b193c6ca5fe98eafeef62e755\`; veri kümesi \`a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d\`. Her deneyin QA kodu sürümü kendi \`schedule.json\` / \`plan.json\` / \`results.json\` dosyasındaki \`qaSha\` alanındadır; teslim dalının son SHA'sı ölçüm sürümü değildir.\n\n| Dosya | Bayt | SHA-256 |\n|---|---:|---|\n`;
inv += inventory.map((e) => `| \`${e.path}\` | ${e.bytes} | \`${e.sha256}\` |`).join('\n') + '\n\n## Git dışında (yerel yol)\n\n' + (excluded.length ? excluded.map((e) => `| \`${e.path}\` | ${e.bytes} | \`${e.sha256}\` |`).join('\n') : 'Yok.') + '\n';
writeFileSync(join(here, 'SHA-ENVANTERI-GECE.md'), inv);

// Night section of the scope mapping (between markers; the rest of the file is kept).
const kap = join(here, 'KAPSAM-ESLESTIRME-AZRA.md');
const block = `<!-- GECE-BASLANGIC -->\n## Gece sonuçları (otomatik, ${new Date().toISOString()})\n\n| # | Gereksinim (kaynak) | Sorumlu | Kanıt | Açık iş | Sonuç |\n|---|---|---|---|---|---|\n`
  + `| 10 | İzleme açık/kapalı ek yükü ≤ %3 (Talimat adım 10, Gereksinim ¶42) | Azra | \`sonuclar/izleme-ek-yuku/\` | ${onoffResult === 'SAĞLANDI' ? '—' : 'Karar için yeni, ayrı ön kayıtlı deney gerekir'} | **${onoffResult}** |\n`
  + `| 15 | İstemci iptali (İlerleme Raporu §6) | Azra | \`sonuclar/istemci-iptali/\` | ${cancelResult === 'SAĞLANDI' ? '—' : 'GraphQL sunucu iptali gözlenemez; kalan açıklar raporda'} | **${cancelResult}** |\n`
  + `| 13, 14, 16 | Yük altında DB kesintisi ve toparlanma (İR §6, G ¶41) | Azra | \`sonuclar/s8b/\` (resmî S8 değildir) | ${s8bResult === 'SAĞLANDI' ? '—' : 'Ayrıntı GECE-RAPORU.md'} | **${s8bResult}** |\n`
  + `| 8 | Senaryo 2 ağ yükü (G ¶51) | Azra | \`sonuclar/ag-bayt/AG-BAYT.md\` | Serileştirme süresi ölçülmedi (sınırlılık) | tablo üretildi |\n<!-- GECE-BITIS -->\n`;
let k = readFileSync(kap, 'utf8');
k = /<!-- GECE-BASLANGIC -->[\s\S]*<!-- GECE-BITIS -->\n?/.test(k) ? k.replace(/<!-- GECE-BASLANGIC -->[\s\S]*<!-- GECE-BITIS -->\n?/, block) : k + '\n' + block;
writeFileSync(kap, k);
console.log(JSON.stringify({ onoffResult, cancelResult, s8bResult, copied: inventory.length, excluded: excluded.length }));
