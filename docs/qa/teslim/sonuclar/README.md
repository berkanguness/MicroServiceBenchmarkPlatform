# Tamamlanmış ölçüm sonuçları (20 Aralık 2026)

Bu klasör yalnız **tamamlanmış ve kampanya doğrulamasından geçmiş** koşuların küçük kanıt dosyalarını içerir. Devam eden ya da yapılmamış test burada tamamlanmış gösterilmez.

## İçerik
- `KOSU-KAYITLARI.md`: yedi iki makineli kampanyanın günlüklerinden üretilen koşu tablosu (66 satır: 56 doğrulanmış, 10 geçersiz). Elle değer girilmedi.
- `kampanyalar/`: kampanya günlükleri (`*.jsonl`) ve hazırlık kayıtları (`*.jsonl.ready`). Dosya adı kampanya kimliğinin ilk 8 karakteridir; kimlik, onay dosyasının SHA-256 değeridir.
- `kosular/<koşu>/`: doğrulanmış her koşu için `summary.json`, `run.json`, ortam, sürüm, heartbeat ve iki makinenin kaynak izleme kayıtları.
- `RAW-SHA256.txt`: Git'e eklenmeyen `raw.json` dosyalarının SHA-256 değerleri ve boyutları. Ham dosyalar ölçüm makinesinde değiştirilmeden duruyor.
- `onaylar/`: kampanya onay kayıtları, dağıtım doğrulaması ve S1 200 VU öncesi alt yük kanıtı.
- `ui/`: UI kabul testi `ui-review-20261220-192834` (11/11 geçti; QA `aac2df6`, ölçüm koşusu yokken).
- `onaylar/` ayrıca: 500 VU ve spike öncesi üretici kapasite kanıtı (`generator-capacity-evidence-s1-200vu-b30256ac.md`) ve yeni kampanyaların dağıtım doğrulamaları.

## Doğrulanmış seriler
| Seri | Kampanya | QA | Sonuç |
|---|---|---|---|
| S2 50 VU (REST, GraphQL tekrar 1) | 714aeb2c | 974c54a → 9c25e74 | 2 doğrulandı; gRPC üretici CPU doygunluğu ile geçersiz |
| S2b 50 VU GraphQL | 714aeb2c | 974c54a → 9c25e74 | 3/3 |
| S1 50 VU, düşünme 0,5 s | 07b20776 | 2c30cc8 | 9/9 |
| S2 GraphQL 50 VU | 07b20776 | 2c30cc8 | 3/3 |
| S2 REST 50 VU | 07b20776 | 2c30cc8 | 3/3 (tekrar 1'in ilk denemesi Acer paging nedeniyle geçersiz) |
| S1 200 VU, düşünme 0,5 s | b30256ac | 2c30cc8 | 9/9 |
| 500 VU × 120 s, düşünme 0,5 s | 2cb9171a | aac2df6 | 9/9 (tekrar 1 REST'in ilk denemesi `72f60457` Acer bakım penceresinde geçersiz) |
| S9: S2 işlemi, sabit 50 istek/s, en çok 50 VU | 28026415 | dc6d73a | 9/9 |
| Spike 50→500→50 VU, düşünme 0,5 s | 28026415 | dc6d73a | 9/9 |

## Geçersiz koşular ve çözümleri
- **S9:** `ed1e0adc`, `5cbb9e22` (ölçüm sınırında soğuk yanıt doğrulaması → k6 ~2 s durdu, 35/41 iterasyon düştü) ve `68a6da71` (aynı soğuk başlangıç ısınmanın başında, 50 düşüş). Çözüm: `2697fa9` ısınmada da yanıt doğrulaması; `dc6d73a` ısınmanın ilk 10 s'sinde hız 1→50/s. Ölçüm penceresi hızı, VU sınırları ve sıfır düşüş kuralı değişmedi.
- **Spike:** `5fa46528` — `gracefulRampDown: 0s` 500→50 düşüşünde 9 ölçülen işlemi yarım bıraktı. Çözüm `2697fa9`: aşamalı satırlarda 30 s (istek zaman aşımı).
- **500 VU:** `72f60457` — Acer'da sürekli paging. Kanıt: Acer boştayken 21:49'da aynı paging (10–23 bin sayfa/s) ve `Application/258` depolama iyileştiricisi olayı; olay bugün 13:49, 15:49, 17:49, 19:49, 21:49'da yinelendi. `2f18ba51` (17:49) de aynı pencerede. Çözüm: koşuları tek saatlerin xx:47–xx:52 penceresi dışında başlatmak.
- **gRPC S2 50 VU (düşünme 0):** Acer'da `host-cpu-saturated`; yük üreticisi kapasite sınırı.
- Guard eşikleri hiçbir çözümde değiştirilmedi.

## Yapılmayanlar
- İzleme açık/kapalı ek yükü ölçülmedi: izleme kapalı profil servisin yeniden başlatılmasını gerektiriyor ve kampanya dağıtım değişikliğine izin vermiyor.
- DB kesintisi/toparlanma için resmî olmayan dayanıklılık denemesi `db-kesintisi/` altında; S8 doygunluk deneyi yapılmadı.

Bekleme kaydında S9 için görünen `vus=20` plan satırındaki değerdir; k6'nın gerçek yapılandırması `summary.json` → `config` içindedir (`preAllocatedVUs=50, maxVUs=50, arrivalRate=50`).
