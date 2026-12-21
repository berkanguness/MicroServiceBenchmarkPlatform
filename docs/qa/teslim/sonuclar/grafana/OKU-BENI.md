# Grafana ekran görüntüleri (21 Aralık 2026, 12:3x)

Görüntüler, ölçümler bittikten sonra Grafana 11.3.0'dan (`lab-grafana`) geçmiş zaman aralıkları açılarak alındı; ölçüm sırasında alınmadı. Veri kaynağı Prometheus 3.0.0'dır (`lab-prometheus`, saklama süresi 1 hafta, başlangıç 20 Aralık 08:20 UTC). Görüntü alma aracı Playwright Chromium'dur (1600×1100). Grafana'ya salt-okunur erişildi; pano ya da veri değiştirilmedi. Saatler Europe/Istanbul'dur.

**Panolar:**
- **Konteyner İzleme** (`bg4rn02v76txca`): cAdvisor'dan konteyner başına ağ trafiği, CPU ve çalışma belleği.
- **YM491 — k6 p95/p99 ve Kaynaklar** (`ym491-k6-live`): uygulama konteynerinin CPU ve belleği dolu. k6 p95, p99, canlı başarılı istek/s ve "son örneğin yaşı" panelleri bu koşular için **No data** gösterir. Bu paneller yalnız yerel canlı k6 aktarıcısıyla (`qa-live-exporter`) beslenir; iki makineli resmî koşular bu aktarıcıya veri göndermedi. Resmî p95/p99 ve istek/s değerleri `../analiz/report.md` ve `latency-*.svg` dosyalarındadır.

**Sınırlılık:** Grafana görüntüleri gösterim amaçlıdır. Konteyner CPU'su, 1 çekirdek = %100 ölçeğinde cAdvisor oranıdır. Karar ve sayılar k6 özetleri ile kampanya kayıtlarından alınır.

| Dosya | Pano | Aralık (UTC) | No data panel | Bayt | SHA-256 |
|---|---|---|---:|---:|---|
| `01-S1-50VU-S2-S2b-konteyner.png` | bg4rn02v76txca | 2026-12-20 10:44 → 15:14 | 0 | 106647 | `56964159f6e58c1796d19ceeb86d7978aac185c1f896348d88c85f58edba06dd` |
| `01-S1-50VU-S2-S2b-k6-kaynaklar.png` | ym491-k6-live | 2026-12-20 10:44 → 15:14 | 4 | 29691 | `b52e7dd60e99761ed6ebebb7c2dcb9ae0f6a32c9a0b5c96d8d8af47c2118118c` |
| `02-S1-200VU-konteyner.png` | bg4rn02v76txca | 2026-12-20 15:34 → 16:19 | 0 | 128138 | `e0c6c97821cf3d299e2ecab29f1d11e90151f5f7d9681a233c4c72e1e0d7dde8` |
| `02-S1-200VU-k6-kaynaklar.png` | ym491-k6-live | 2026-12-20 15:34 → 16:19 | 4 | 29148 | `495ed07bd51b5ff32cf0dffebdc361baa0d8584de47816c590479a6a1245f814` |
| `03-S9-S2-sabit-50rps-konteyner.png` | bg4rn02v76txca | 2026-12-20 17:16 → 17:59 | 0 | 115422 | `405de6cf3109f7e6691e9cad71af41e81cac84be4e82894e92b360e9d1e19a24` |
| `03-S9-S2-sabit-50rps-k6-kaynaklar.png` | ym491-k6-live | 2026-12-20 17:16 → 17:59 | 4 | 30381 | `eb32b9fbcfb852b748768ba43bf2b6d72c040597555f4c4b05f4f5b1bc154d52` |
| `04-spike-50-500-50-konteyner.png` | bg4rn02v76txca | 2026-12-20 17:58 → 18:42 | 0 | 114817 | `01cfb798cddefd59733ea98acf1b9fdc94e0df00dea305a9765954615c2facad` |
| `04-spike-50-500-50-k6-kaynaklar.png` | ym491-k6-live | 2026-12-20 17:58 → 18:42 | 4 | 30702 | `5763b1cda92c57bb219e051148cdc2be4984238cb55a96a73a61f12e859313f2` |
| `05-S1-500VU-konteyner.png` | bg4rn02v76txca | 2026-12-20 18:52 → 19:40 | 0 | 118087 | `fae002d62c6b7c074c818f5ef7eed86fe3269d59344bfc345b22469cf836b89b` |
| `05-S1-500VU-k6-kaynaklar.png` | ym491-k6-live | 2026-12-20 18:52 → 19:40 | 4 | 123121 | `6022f6d2dafed1869f6bf5abc7e03bf98d839f911b1c8192ca329de5ec1ed448` |
| `06-S8b-DB-kesintisi-konteyner.png` | bg4rn02v76txca | 2026-12-21 08:01 → 09:06 | 0 | 131641 | `a4e86ab845a26af8648a7e594ad878737866dd0d9eb8e211a45d4159943ef99a` |
| `06-S8b-DB-kesintisi-k6-kaynaklar.png` | ym491-k6-live | 2026-12-21 08:01 → 09:06 | 4 | 30089 | `f81523a0b5259c4175a6ad11665b39719bb91886bb8879e7b27f1c65e361a714` |
| `07-S8b-r1-rest-yakin-konteyner.png` | bg4rn02v76txca | 2026-12-21 08:02 → 08:08 | 0 | 109933 | `2f69ba9ab68eb53791d666ace301e066aa700618417c8cdd7237280beabaea53` |
| `07-S8b-r1-rest-yakin-k6-kaynaklar.png` | ym491-k6-live | 2026-12-21 08:02 → 08:08 | 4 | 30592 | `be29db9cb619452b76ca43e6af4745c9c1ce59195dd03c4c7928ffe1a92f4c6b` |

Aralıklar: 01 S1 50 VU, S2 ve S2b kampanyalarının toplam penceresi; 02 S1 200 VU; 03 S9 (S2 işlemi, sabit 50 istek/s); 04 spike 50→500→50; 05 S1 500 VU; 06 S8b yeni seri (9 deneme, 11:40–11:53 arasındaki boşluk Acer bakım penceresi beklemesidir); 07 S8b r1 REST denemesinin yakın görünümü (DB kesintisi 11:03:40–11:03:50 yerel saat).
