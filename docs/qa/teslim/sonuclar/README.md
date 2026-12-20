# Tamamlanmış ölçüm sonuçları (20 Aralık 2026)

Bu klasör yalnız **tamamlanmış ve kampanya doğrulamasından geçmiş** koşuların küçük kanıt dosyalarını içerir. Devam eden ya da yapılmamış test burada tamamlanmış gösterilmez.

## İçerik
- `KOSU-KAYITLARI.md`: dört iki makineli kampanyanın günlüklerinden üretilen koşu tablosu (36 satır: 29 doğrulanmış, 7 geçersiz). Elle değer girilmedi.
- `kampanyalar/`: kampanya günlükleri (`*.jsonl`) ve hazırlık kayıtları (`*.jsonl.ready`). Dosya adı kampanya kimliğinin ilk 8 karakteridir; kimlik, onay dosyasının SHA-256 değeridir.
- `kosular/<koşu>/`: doğrulanmış her koşu için `summary.json`, `run.json`, ortam, sürüm, heartbeat ve iki makinenin kaynak izleme kayıtları.
- `RAW-SHA256.txt`: Git'e eklenmeyen `raw.json` dosyalarının SHA-256 değerleri ve boyutları. Ham dosyalar ölçüm makinesinde değiştirilmeden duruyor.
- `onaylar/`: kampanya onay kayıtları, dağıtım doğrulaması ve S1 200 VU öncesi alt yük kanıtı.
- `ui/`: UI kabul testi `ui-review-20261220-192834` (11/11 geçti; QA `aac2df6`, ölçüm koşusu yokken).

## Doğrulanmış seriler
| Seri | Kampanya | QA | Sonuç |
|---|---|---|---|
| S2 50 VU (REST, GraphQL tekrar 1) | 714aeb2c | 974c54a → 9c25e74 | 2 doğrulandı; gRPC üretici CPU doygunluğu ile geçersiz |
| S2b 50 VU GraphQL | 714aeb2c | 974c54a → 9c25e74 | 3/3 |
| S1 50 VU, düşünme 0,5 s | 07b20776 | 2c30cc8 | 9/9 |
| S2 GraphQL 50 VU | 07b20776 | 2c30cc8 | 3/3 |
| S2 REST 50 VU | 07b20776 | 2c30cc8 | 3/3 (tekrar 1'in ilk denemesi Acer paging nedeniyle geçersiz) |
| S1 200 VU, düşünme 0,5 s | b30256ac | 2c30cc8 | 9/9 |

## Tamamlanmayanlar
- **S9 (S2 sabit 50 istek/s): 0/9.** İki deneme geçersiz: `ed1e0adc` (önceden ayrılmış 20 VU, 35 düşen iterasyon) ve `5cbb9e22` (önceden ayrılmış 50 VU, 41 düşen iterasyon; k6 19:19:18'de "Insufficient VUs, reached 50 active VUs" uyarısı verdi). Doğrulama kuralı düşen iterasyona izin vermez.
- **500 VU, spike, izleme açık/kapalı ek yükü, DB kesintisi/toparlanma:** koşulmadı.
- **gRPC S2 50 VU:** Acer'da `host-cpu-saturated`; yük üreticisi kapasite sınırı.

Bekleme kaydında S9 için görünen `vus=20` plan satırındaki değerdir. k6'nın gerçek yapılandırması `summary.json` → `config` içindedir: `5cbb9e22` için `preAllocatedVUs=50, maxVUs=50, arrivalRate=50`; `ed1e0adc` için `preAllocatedVUs=20, maxVUs=50`.
