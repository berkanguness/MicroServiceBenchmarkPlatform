// S2 network/byte table from existing verified runs (no new measurement). Usage: node make-bytes.mjs
// Sources per run: kosular/<id>-*/generator-summary.json (k6, measured on Acer) and analiz/group-N/metrics.md.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), res = join(here, '..');
const groups = { 'group-2': 'S2 50 VU (kampanya 07b20776)', 'group-6': 'S2 50 VU (kampanya 714aeb2c, tek koşu)', 'group-3': 'S9: S2 işlemi, sabit 50 istek/s', 'group-7': 'S2b: GraphQL alan seçimi' };
const runDirs = readdirSync(join(res, 'kosular'));
const rows = [];
for (const [g, label] of Object.entries(groups)) {
  const md = readFileSync(join(res, 'analiz', g, 'metrics.md'), 'utf8');
  const runs = [...md.matchAll(/^\|(rest|graphql|grpc) \S+ ([0-9a-f]{32})\|attempts\|/gm)].map((m) => ({ protocol: m[1], id: m[2] }));
  const docker = Object.fromEntries([...md.matchAll(/^\|\S+ \S+ ([0-9a-f]{32})\|Estimated Docker RX\+TX bytes \/ success \(not payload\)\|([0-9.]+)\|/gm)].map((m) => [m[1], Number(m[2])]));
  for (const r of runs) {
    const dir = runDirs.find((d) => d.startsWith(r.id));
    const s = JSON.parse(readFileSync(join(res, 'kosular', dir, 'generator-summary.json'), 'utf8'));
    const m = s.data.metrics, it = m.iterations?.values?.count;
    rows.push({ group: g, label, protocol: r.protocol, id: r.id,
      payloadBytes: m.qa_http_response_body_bytes?.values?.avg ?? null,
      k6ReceivedPerIteration: m.data_received && it ? m.data_received.values.count / it : null,
      k6SentPerIteration: m.data_sent && it ? m.data_sent.values.count / it : null,
      iterations: it, dockerRxTxPerSuccessEstimate: docker[r.id] ?? null });
  }
}
const med = (a) => { const v = a.filter((x) => x !== null).sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null; };
const f = (x) => (x === null ? '—' : Math.round(x).toLocaleString('tr-TR'));
let md = '# S2 ağ yükü ve bayt tablosu\n\nYeni ölçüm yoktur; doğrulanmış koşuların mevcut kayıtlarından üretildi (`make-bytes.mjs`). Değerler protokol başına koşu medyanıdır; **n** gerçek koşu sayısıdır.\n\n';
md += '| Grup | İş yükü | Protokol | n | Yanıt gövdesi (bayt, k6 `qa_http_response_body_bytes`) | k6 alınan / iterasyon (bayt) | k6 gönderilen / iterasyon (bayt) | Docker RX+TX / başarılı işlem (bayt, **tahmin**) |\n|---|---|---|---|---:|---:|---:|---:|\n';
for (const g of Object.keys(groups)) for (const p of ['rest', 'graphql', 'grpc']) {
  const r = rows.filter((x) => x.group === g && x.protocol === p); if (!r.length) continue;
  md += `| ${g} | ${groups[g]} | ${p} | ${r.length} | ${f(med(r.map((x) => x.payloadBytes)))} | ${f(med(r.map((x) => x.k6ReceivedPerIteration)))} | ${f(med(r.map((x) => x.k6SentPerIteration)))} | ${f(med(r.map((x) => x.dockerRxTxPerSuccessEstimate)))} |\n`;
}
md += `
## Ölçümlerin kapsamı ve birimi

- **Yanıt gövdesi:** k6'nın ölçüm penceresinde başarılı yanıtların HTTP gövde uzunluğu (bayt). Başlıklar dahil değildir. gRPC için k6 betiği gövde boyutunu kaydetmez; bu sütun gRPC'de boştur.
- **k6 alınan / gönderilen:** k6'nın yerleşik \`data_received\` ve \`data_sent\` sayaçları (Acer'da, istemci tarafında), koşunun tamamı (ısınma dahil) bölü toplam iterasyon. HTTP başlıklarını ve gRPC/HTTP/2 çerçevelemesini içerir; TCP/IP başlıklarını içermez. Gövde boyutuna eşit değildir.
- **Docker RX+TX:** \`lab-result-service\` konteynerinin ağ arayüzü sayaçlarından analiz betiğinin yaptığı **tahmin**; servisin veritabanı trafiğini de içerir. Yük ağı trafiği olarak sunulmamalıdır.
- **İstek gövdesi:** ayrı bir metrik olarak kaydedilmedi; istemci tarafı gönderilen bayt sütunu isteği başlıklarıyla birlikte gösterir.
- **Serileştirme süresi:** ayrı ölçülmedi (S13 plan dışı). Sayı verilmez; sınırlılıktır.

## Karşılaştırmalar

- **Aynı alanlar, üç protokol:** group-3 (S9). Üç protokol de S2 işlemini aynı sabit hızda çalıştırdı.
- **GraphQL alan seçimi:** group-7 (S2b), aynı işlemin daraltılmış alan kümesi. group-2 ile karşılaştırılırken iki ayrı kampanya olduğu unutulmamalıdır.
- **group-6:** REST ve GraphQL'de birer koşu; tekrar sonucu değildir, yayılım hesaplanamaz.
`;
writeFileSync(join(here, 'AG-BAYT.md'), md);
writeFileSync(join(here, 'ag-bayt.json'), JSON.stringify(rows, null, 2));
console.log(md.split('## Ölçümlerin')[0]);
