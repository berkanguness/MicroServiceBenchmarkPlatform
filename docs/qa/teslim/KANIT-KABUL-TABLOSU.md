# Kanıt kabul tablosu • 20 Aralık 2026

Bu tablo `tests/k6/results` klasöründeki `run.json` kayıtlarından salt okunur üretildi. İki makineli koşularda `controller-audit.ps1` bulguları da tabloya eklendi. Hiçbir sonuç dosyası değiştirilmedi. Kayıtta olmayan değer boş bırakıldı; boş değer sıfır anlamına gelmez.

- QA kaynağı: `674fcb41efc33083ed1ea9d7f9e058fa680b2797`
- Çalışan backend `/actuator/info`: `f5230d954ab7648b193c6ca5fe98eafeef62e755` (20 Aralık'ta doğrulandı)
- Ham sonuç envanteri: [kanit/results-sha256-20261220.txt](kanit/results-sha256-20261220.txt) (782 dosya, SHA-256)
- İki makine denetimi: [kanit/controller-audit-20261220.json](kanit/controller-audit-20261220.json) (19 koşu)

## Karar kuralı

1. Güvenlik durdurması veya toparlanma uyarısı varsa koşu **geçersizdir**. Kod tabloda yazılıdır.
2. `resultStatus` içinde `invalid` varsa ya da çıkış kodu 0 değilse koşu **geçersizdir**.
3. İki makineli koşuda denetim bulgusu (kimlik, heartbeat, hash, eksik kayıt, eksik smoke) varsa koşu **geçersizdir**.
4. Kalan backend koşuları yalnız **hazırlık/pilot kanıtıdır**. Çalıştırıcı hiçbir koşuyu resmî olarak işaretlemedi. Onay kayıtlarında `safetyApproved` ve `highLoadApproved` alanları `false`. Bu nedenle tablodaki hiçbir değer protokol karşılaştırmasında kullanılmaz.
5. Geçersiz koşular silinmez. Dışlama gerekçesiyle birlikte listede kalır.

## Özet bulgular

- **Resmî kabul edilmiş koşu: 0.** p95/p99, RPS, CPU/RAM ve mesaj boyutu karşılaştırması için veri yok.
- **İki makinede temiz 8 koşu var:** smoke 44/44 iki kez (`8876b9b2`, `8ce147e7`), 1 VU REST/GraphQL/gRPC hazırlık koşuları (`7ba2c357`, `84160f73`, `a935dacd`, `ce4a3d75`, `619c31de`) ve gRPC pilotu `d0e3ce39`. Bunlar hazırlık kanıtıdır.
- **REST 50 VU (`e0434ff9`)** üretici tarafında `sustained-paging` ile 101,2. saniyede durdu. Üretici summary hash'i eşleşmiyor. Koşu geçersiz.
- **Tek makinede 50 VU:** REST ve GraphQL 150 s tamamlandı. gRPC 50 VU denemelerinin tamamı `host-cpu-saturated` ile durdu. Bu nedenle tek makinede üretici kapasitesi kanıtlanamadı; iki makineli düzene geçildi.
- **`95d32d93`** smoke koşusunda 0/0 check çalıştı (gRPC bağlantı zaman aşımı). **`13e47f8a`** REST 1 VU koşusunda 3 iterasyonun tamamı hatalı. İkisi de geçersiz. 20 Aralık'ta Merve tarafındaki `portproxy` dinleyicilerinin kapalı olduğu görüldü ve `iphlpsvc` yeniden başlatılarak düzeltildi. Bu durumun iki hatayla ilişkisi muhtemel ama nedensellik kanıtlanmadı.
- **Heartbeat:** `1e60c656`, `58fb8cdf` ve `e500492f` koşularında `controller-heartbeat-lost` görüldü. `e500492f` (23:52) commit `23be5ff`'in (23:24) zaman damgasından sonra başladı. O koşuda hangi controller kodunun çalıştığı kayıtta yok. 20 Aralık 00:16'dan sonraki iki makineli koşularda heartbeat bulgusu yok.

## Yeniden üretim

```
pwsh -NoProfile -File tests/k6/controller-audit.ps1 -Results <results> > audit.json
node tests/k6/evidence-acceptance.mjs --results <results> --audit audit.json --out tablo.md
```

`tablo.md` çıktısı aşağıdaki Tablo bölümünün yerine konur. Yeni koşu eklenmediyse çıktı birebir aynı olmalıdır.

## Tablo

| # | Başlangıç | runId | Topoloji | Mod / protokol / profil | Maks. VU | k6 süresi (s) | Çıkış | Checks / iterasyon | resultStatus | İki makine denetimi | Karar |
|---:|---|---|---|---|---:|---:|---:|---:|---|---|---|
| 1 | 2026-12-19T12:57:47 | `f998a528` | tek makine | smoke / all / — |  |  | 0 | 44/44 check | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 2 | 2026-12-19T13:00:33 | `286fea98` | tek makine | load / rest / shakedown | 1 | 36.9 | 0 | 140 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 3 | 2026-12-19T13:02:55 | `72a69df3` | tek makine | load / graphql / shakedown | 1 | 38.7 | 0 | 138 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 4 | 2026-12-19T13:05:18 | `cbf09ef4` | tek makine | load / grpc / shakedown | 1 | 36.7 | 0 | 140 iter | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 5 | 2026-12-19T13:07:39 | `9772864f` | tek makine | load / rest / shakedown | 5 | 37.1 | 0 | 700 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 6 | 2026-12-19T13:10:00 | `06255bc2` | tek makine | load / graphql / shakedown | 5 | 36.7 | 0 | 690 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 7 | 2026-12-19T13:12:20 | `10f7f290` | tek makine | load / grpc / shakedown | 5 | 36.6 | 0 | 705 iter | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 8 | 2026-12-19T13:14:40 | `4120b78d` | tek makine | load / rest / shakedown | 10 | 36.6 | 0 | 1390 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 9 | 2026-12-19T13:17:06 | `cc071bd2` | tek makine | load / graphql / shakedown | 10 | 37.1 | 0 | 1390 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 10 | 2026-12-19T13:20:33 | `7541f943` | tek makine | load / grpc / shakedown | 10 | 36.7 | 0 | 1420 iter | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 11 | 2026-12-19T13:34:57 | `7f5cbbf8` | tek makine | smoke / all / shakedown |  |  | 1 |  | failed-review-required | n/a | Geçersiz: çıkış kodu ≠ 0 |
| 12 | 2026-12-19T13:38:29 | `8093cf42` | tek makine | smoke / all / shakedown |  |  | 0 | 44/44 check | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 13 | 2026-12-19T13:38:50 | `249fd1d4` | tek makine | load / rest / shakedown | 1 | 12.5 | 0 | 47 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 14 | 2026-12-19T13:40:14 | `91bae924` | tek makine | load / graphql / shakedown | 1 | 12.6 | 0 | 47 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 15 | 2026-12-19T13:41:40 | `0cc0b29a` | tek makine | load / grpc / shakedown | 1 | 12.5 | 0 | 47 iter | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 16 | 2026-12-19T13:52:50 | `5ebc5a63` | tek makine | smoke / all / shakedown |  |  | 0 | 44/44 check | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 17 | 2026-12-19T13:53:19 | `8960b50d` | tek makine | load / rest / shakedown | 1 | 12.8 | 0 | 47 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 18 | 2026-12-19T13:54:47 | `7f8459c8` | tek makine | load / graphql / shakedown | 1 | 12.7 | 0 | 46 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 19 | 2026-12-19T13:56:15 | `e2e86388` | tek makine | load / grpc / shakedown | 1 | 12.8 | 0 | 47 iter | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 20 | 2026-12-19T13:57:47 | `a6f6573f` | tek makine | load / rest / capacity | 50 | 49.1 | 1 |  | safety-stopped-invalid | n/a | Geçersiz: host-cpu-saturated |
| 21 | 2026-12-19T14:06:15 | `96413272` | tek makine | smoke / all / shakedown |  |  | 0 | 44/44 check | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 22 | 2026-12-19T14:06:40 | `4c2b1b38` | tek makine | load / rest / shakedown | 1 | 12.8 | 0 | 47 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 23 | 2026-12-19T14:08:07 | `040886b8` | tek makine | load / graphql / shakedown | 1 | 12.7 | 0 | 46 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 24 | 2026-12-19T14:09:39 | `d04e0f34` | tek makine | load / grpc / shakedown | 1 | 12.7 | 0 | 47 iter | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 25 | 2026-12-19T14:11:10 | `14f8612f` | tek makine | load / rest / capacity | 50 | 49.1 | 1 |  | safety-stopped-invalid | n/a | Geçersiz: host-cpu-saturated |
| 26 | 2026-12-19T14:25:39 | `e765d1f9` | tek makine | load / rest / capacity | 50 | 49.0 | 1 |  | safety-stopped-invalid | n/a | Geçersiz: host-cpu-saturated |
| 27 | 2026-12-19T14:32:04 | `62c71d92` | tek makine | smoke / all / shakedown |  |  | 0 | 44/44 check | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 28 | 2026-12-19T14:32:30 | `42d1b062` | tek makine | load / rest / shakedown | 1 | 12.6 | 0 | 47 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 29 | 2026-12-19T14:33:57 | `b1999416` | tek makine | load / graphql / shakedown | 1 | 12.7 | 0 | 47 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 30 | 2026-12-19T14:35:26 | `6bc35f5e` | tek makine | load / grpc / shakedown | 1 | 12.8 | 0 | 47 iter | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 31 | 2026-12-19T14:36:57 | `cd832f7d` | tek makine | load / rest / capacity | 50 | 150.7 | 0 | 44732 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 32 | 2026-12-19T14:40:48 | `daf75356` | tek makine | load / graphql / capacity | 50 | 151.1 | 0 | 14229 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 33 | 2026-12-19T14:44:40 | `5664f824` | tek makine | load / grpc / capacity | 50 | 49.1 | 1 |  | safety-stopped-invalid | n/a | Geçersiz: host-cpu-saturated |
| 34 | 2026-12-19T14:52:30 | `0ef36f1a` | tek makine | smoke / all / shakedown |  |  | 0 | 44/44 check | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 35 | 2026-12-19T14:52:54 | `a0406811` | tek makine | load / rest / shakedown | 1 | 12.9 | 0 | 47 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 36 | 2026-12-19T14:54:22 | `b2e831d1` | tek makine | load / graphql / shakedown | 1 | 13.1 | 0 | 47 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 37 | 2026-12-19T14:55:50 | `a397e794` | tek makine | load / grpc / shakedown | 1 | 12.8 | 0 | 47 iter | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 38 | 2026-12-19T14:57:22 | `6eb5862e` | tek makine | load / rest / capacity | 50 | 150.8 | 0 | 44078 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 39 | 2026-12-19T15:01:15 | `44441197` | tek makine | load / graphql / capacity | 50 | 151.1 | 0 | 15150 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 40 | 2026-12-19T15:05:06 | `87f31607` | tek makine | load / grpc / capacity | 50 | 49.1 | 1 |  | safety-stopped-invalid | n/a | Geçersiz: host-cpu-saturated |
| 41 | 2026-12-19T15:12:39 | `8400b3c4` | tek makine | smoke / all / shakedown |  |  | 0 | 44/44 check | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 42 | 2026-12-19T15:13:04 | `b5f0d7ca` | tek makine | load / rest / shakedown | 1 | 12.6 | 0 | 47 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 43 | 2026-12-19T15:14:32 | `b690e056` | tek makine | load / graphql / shakedown | 1 | 12.8 | 0 | 47 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 44 | 2026-12-19T15:15:59 | `4f22366b` | tek makine | load / grpc / shakedown | 1 | 12.8 | 0 | 47 iter | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 45 | 2026-12-19T15:17:31 | `ee376730` | tek makine | load / rest / capacity | 50 | 150.7 | 0 | 42995 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 46 | 2026-12-19T15:21:22 | `66a22fc2` | tek makine | load / graphql / capacity | 50 | 151.0 | 0 | 15737 iter, hata %0.00 | completed-review-required | n/a | Hazırlık/pilot kanıtı (resmî değil) |
| 47 | 2026-12-19T15:25:12 | `ab591736` | tek makine | load / grpc / capacity | 50 | 23.4 | 1 |  | safety-stopped-invalid | n/a | Geçersiz: host-cpu-saturated |
| 48 | 2026-12-19T16:08:55 | `20c320c0` | tek makine | load / grpc / capacity | 50 | 49.1 | 1 |  | safety-stopped-invalid | n/a | Geçersiz: host-cpu-saturated |
| 49 | 2026-12-19T16:22:30 | `e14bc160` | tek makine | load / grpc / capacity | 50 | 49.3 | 1 |  | safety-stopped-invalid | n/a | Geçersiz: host-cpu-saturated |
| 50 | 2026-12-19T21:14:54 | `20261219` | tek makine | smoke / rest / — |  |  | 0 | 14/14 check | completed-review-required | n/a | Kapsam dışı: mock-only |
| 51 | 2026-12-19T21:20:42 | `bb1e1adc` | iki makine | load / grpc / shakedown | 1 |  | 0 | 367 iter | completed-review-required | heartbeat, hash:generator-run.json | Geçersiz: heartbeat, hash:generator-run.json |
| 52 | 2026-12-19T21:25:26 | `03f0a1c7` | iki makine | load / grpc / shakedown |  |  | 1 |  | safety-stopped-invalid | missing-record, identity, heartbeat, failed, resource-stop, hash:generator-summary.json, hash:generator-run.json, hash:generator-console.stderr.log, hash:generator-console.stdout.log, hash:generator-resource-monitor.json, hash:raw.json | Geçersiz: backend-not-ready |
| 53 | 2026-12-19T21:26:13 | `3abf3667` | iki makine | load / grpc / shakedown | 1 | 12.4 | 0 | 357 iter | completed-review-required | heartbeat | Geçersiz: heartbeat |
| 54 | 2026-12-19T21:29:13 | `1e60c656` | iki makine | load / grpc / shakedown | 1 | 38.8 | 1 |  | safety-stopped-invalid | heartbeat, failed, resource-stop, hash:generator-summary.json | Geçersiz: controller-heartbeat-lost |
| 55 | 2026-12-19T22:07:40 | `58fb8cdf` | iki makine | load / grpc / shakedown |  |  | 1 |  | safety-stopped-invalid | heartbeat, failed, resource-stop, hash:generator-summary.json, hash:raw.json | Geçersiz: controller-heartbeat-lost |
| 56 | 2026-12-19T23:36:08 | `e6d65d4f` | iki makine | load / grpc / shakedown |  |  | 1 |  | failed-review-required | missing-record, identity, heartbeat, failed, hash:generator-summary.json, hash:generator-run.json, hash:generator-console.stderr.log, hash:generator-console.stdout.log, hash:generator-resource-monitor.json, hash:raw.json | Geçersiz: çıkış kodu ≠ 0 |
| 57 | 2026-12-19T23:36:47 | `d0e3ce39` | iki makine | load / grpc / shakedown | 1 | 12.7 | 0 | 352 iter | completed-review-required | temiz | Hazırlık/pilot kanıtı (resmî değil) |
| 58 | 2026-12-19T23:52:04 | `e500492f` | iki makine | load / grpc / shakedown | 1 | 34.3 | 1 |  | safety-stopped-invalid | failed, resource-stop, hash:generator-summary.json | Geçersiz: controller-heartbeat-lost |
| 59 | 2026-12-20T00:16:25 | `8876b9b2` | iki makine | smoke / all / shakedown | 1 | 1.2 | 0 | 44/44 check | completed-review-required | temiz | Hazırlık/pilot kanıtı (resmî değil) |
| 60 | 2026-12-20T00:17:45 | `7ba2c357` | iki makine | load / rest / shakedown | 1 | 12.5 | 0 | 47 iter, hata %0.00 | completed-review-required | temiz | Hazırlık/pilot kanıtı (resmî değil) |
| 61 | 2026-12-20T00:20:00 | `84160f73` | iki makine | load / graphql / shakedown | 1 | 12.7 | 0 | 47 iter, hata %0.00 | completed-review-required | temiz | Hazırlık/pilot kanıtı (resmî değil) |
| 62 | 2026-12-20T00:22:15 | `76199ea0` | iki makine | load / grpc / shakedown | 1 | 12.6 | 1 | 47 iter | recovery-invalid | failed, resource-stop | Geçersiz: sustained-paging |
| 63 | 2026-12-20T00:42:30 | `8ce147e7` | iki makine | smoke / all / shakedown | 1 | 1.2 | 0 | 44/44 check | completed-review-required | temiz | Hazırlık/pilot kanıtı (resmî değil) |
| 64 | 2026-12-20T00:44:10 | `a935dacd` | iki makine | load / rest / shakedown | 1 | 12.6 | 0 | 47 iter, hata %0.00 | completed-review-required | temiz | Hazırlık/pilot kanıtı (resmî değil) |
| 65 | 2026-12-20T00:46:26 | `ce4a3d75` | iki makine | load / graphql / shakedown | 1 | 12.6 | 0 | 47 iter, hata %0.00 | completed-review-required | temiz | Hazırlık/pilot kanıtı (resmî değil) |
| 66 | 2026-12-20T00:48:41 | `619c31de` | iki makine | load / grpc / shakedown | 1 | 12.7 | 0 | 47 iter | completed-review-required | temiz | Hazırlık/pilot kanıtı (resmî değil) |
| 67 | 2026-12-20T00:57:51 | `e0434ff9` | iki makine | load / rest / capacity | 50 | 101.2 | 1 |  | safety-stopped-invalid | failed, resource-stop, hash:generator-summary.json | Geçersiz: sustained-paging |
| 68 | 2026-12-20T11:24:31 | `95d32d93` | iki makine | smoke / all / shakedown | 1 | 5.5 | 0 | 0/0 check | completed-review-required | incomplete-smoke | Geçersiz: incomplete-smoke |
| 69 | 2026-12-20T11:25:57 | `13e47f8a` | iki makine | load / rest / shakedown | 1 | 16.1 | 1 | 3 iter, hata %100.00 | failed-review-required | failed | Geçersiz: çıkış kodu ≠ 0 |

Toplam 69 koşu kaydı. Geçersiz/eksik: 20. Hazırlık/pilot kanıtı: 48. Kapsam dışı (mock): 1. Resmî kabul edilmiş koşu: 0.
