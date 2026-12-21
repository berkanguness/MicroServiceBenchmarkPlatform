# Grafana ekran görüntüleri (21 Aralık 2026)

Görüntüler, ölçümler bittikten sonra Grafana 11.3.0'dan geçmiş zaman aralıkları açılarak alındı. Veri kaynağı Prometheus 3.0.0, araç Playwright Chromium'dur (1600×1100). Yeni test veya ölçüm yapılmadı; Grafana pano ve verileri değiştirilmedi. Tablodaki aralıklar UTC'dir; metinde belirtilen yerel saatler Europe/Istanbul'dur.

## Teslimde kalan görüntüler

**Toplam 8 PNG vardır:** yedi dönemin konteyner CPU/bellek/ağ görüntüleri ve S1 500 VU dönemi için bir uygulama kaynak görüntüsü.

- **Konteyner İzleme** (`bg4rn02v76txca`): 01–07 numaralı yedi `*-konteyner.png` görüntüsünde cAdvisor ağ trafiği, CPU ve çalışma belleği panelleri doludur.
- **YM491 — k6 p95/p99 ve Kaynaklar** (`ym491-k6-live`): yalnız `05-S1-500VU-k6-kaynaklar.png` tutuldu. Bu görüntüde uygulama CPU ve bellek panelleri doludur; p95, p99, canlı başarılı istek/s ve son örneğin yaşı panelleri **No data** gösterir. Bu dört panel yerel canlı k6 aktarıcısından beslenir; iki makineli resmî koşular aktarıcıya veri göndermedi. Resmî gecikme ve işlem/s sonuçları `../analiz/report.md` ile `latency-*.svg` dosyalarındadır.

## İnceleme düzeltmesi

PR #78 incelemesinde 01, 02, 03, 04, 06 ve 07 numaralı `*-k6-kaynaklar.png` dosyalarının panel içeriği çizilmeden, tamamen boş alındığı doğrulandı. Bu altı dosya teslimden çıkarıldı; yeniden ekran görüntüsü veya yeni deney üretilmedi. İlk dosyalar Git geçmişinde (`1d00c1c`) durur. `shots.json` ve aşağıdaki envanter yalnız teslimde kalan sekiz dosyayı listeler. Boş görüntülerden uygulama CPU/bellek veya gecikme sonucu çıkarılamaz.

**Sınırlılık:** Konteyner CPU'sunda 1 çekirdek %100'e karşılık gelir. Görüntüler gösterim amaçlıdır; kararlar k6 özetleri ve kampanya kayıtlarından alınır.

| Dosya | Pano | Aralık (UTC) | No data panel | Bayt | SHA-256 |
|---|---|---|---:|---:|---|
| `01-S1-50VU-S2-S2b-konteyner.png` | bg4rn02v76txca | 2026-12-20 10:44 → 15:14 | 0 | 106647 | `56964159f6e58c1796d19ceeb86d7978aac185c1f896348d88c85f58edba06dd` |
| `02-S1-200VU-konteyner.png` | bg4rn02v76txca | 2026-12-20 15:34 → 16:19 | 0 | 128138 | `e0c6c97821cf3d299e2ecab29f1d11e90151f5f7d9681a233c4c72e1e0d7dde8` |
| `03-S9-S2-sabit-50rps-konteyner.png` | bg4rn02v76txca | 2026-12-20 17:16 → 17:59 | 0 | 115422 | `405de6cf3109f7e6691e9cad71af41e81cac84be4e82894e92b360e9d1e19a24` |
| `04-spike-50-500-50-konteyner.png` | bg4rn02v76txca | 2026-12-20 17:58 → 18:42 | 0 | 114817 | `01cfb798cddefd59733ea98acf1b9fdc94e0df00dea305a9765954615c2facad` |
| `05-S1-500VU-konteyner.png` | bg4rn02v76txca | 2026-12-20 18:52 → 19:40 | 0 | 118087 | `fae002d62c6b7c074c818f5ef7eed86fe3269d59344bfc345b22469cf836b89b` |
| `05-S1-500VU-k6-kaynaklar.png` | ym491-k6-live | 2026-12-20 18:52 → 19:40 | 4 | 123121 | `6022f6d2dafed1869f6bf5abc7e03bf98d839f911b1c8192ca329de5ec1ed448` |
| `06-S8b-DB-kesintisi-konteyner.png` | bg4rn02v76txca | 2026-12-21 08:01 → 09:06 | 0 | 131641 | `a4e86ab845a26af8648a7e594ad878737866dd0d9eb8e211a45d4159943ef99a` |
| `07-S8b-r1-rest-yakin-konteyner.png` | bg4rn02v76txca | 2026-12-21 08:02 → 08:08 | 0 | 109933 | `2f69ba9ab68eb53791d666ace301e066aa700618417c8cdd7237280beabaea53` |

Aralıklar: 01 S1 50 VU, S2 ve S2b kampanyalarının toplam penceresi; 02 S1 200 VU; 03 S9 (S2 işlemi, sabit 50 istek/s); 04 spike 50→500→50; 05 S1 500 VU; 06 S8b yeni seri (9 deneme; yerel 11:40–11:53 boşluğu bakım penceresi beklemesidir); 07 S8b r1 REST yakın görünümü (DB kesintisi yerel 11:03:40–11:03:50).
