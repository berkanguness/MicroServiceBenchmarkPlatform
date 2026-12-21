# S1 200 VU öncesi alt yük kanıtı (S1 50 VU, kampanya 07b20776, QA 2c30cc8)

Kaynak: dokuz doğrulanmış koşunun `generator-resource-monitor.json`, `resource-monitor.json`, `raw.json` ve `generator-console.stdout.log` dosyaları. Ayar: S1, 50 VU, düşünme 0,5 s, 30 s ısınma, 120 s ölçüm. Guard: boş RAM 600 MiB, paging 1000/s ×3, host CPU %95 ×4, k6 CPU %70 ×3 (değişmedi).

| Koşu | Protokol | Acer k6 CPU maks | Acer host CPU maks | Acer paging maks | Acer boş RAM min | Merve CPU maks | Merve paging maks | Ham JSON | İterasyon |
|---|---|---|---|---|---|---|---|---|---|
| 16d41c80 | REST | 3,0 % | 27 % | 7797 (tek örnek) | 3565 MiB | 25 % | 3 | 80 MB | 14763 |
| 932e8252 | GraphQL | 3,0 % | 33 % | 94 | 3524 MiB | 25 % | 60 | 81 MB | 14750 |
| 880e0316 | gRPC | 3,5 % | 41 % | 318 | 3590 MiB | 24 % | 3 | 36 MB | 14726 |
| 6510403f | GraphQL | 3,7 % | 34 % | 1212 (tek örnek) | 3560 MiB | 37 % | 3459 (tek örnek) | 81 MB | 14750 |
| 4fba5847 | gRPC | 4,1 % | 14 % | 61 | 3617 MiB | 27 % | 0 | 36 MB | 14750 |
| 36c331f7 | REST | 3,2 % | 26 % | 122 | 3523 MiB | 25 % | 3 | 81 MB | 14800 |
| 1828666a | gRPC | 4,0 % | 55 % | 4527 (tek örnek) | 3369 MiB | 24 % | 3 | 36 MB | 14728 |
| f5855b3e | REST | 2,5 % | 31 % | 120 | 3390 MiB | 22 % | 7 | 81 MB | 14800 |
| 68f245bb | GraphQL | 2,9 % | 29 % | 121 | 3382 MiB | 57 % | 0 | 81 MB | 14750 |

Değerlendirme: Hiçbir koşuda guard tetiklenmedi; paging sıçramaları tek örnektir (guard 3 ardışık örnek ister). 50 VU'da ≈ 98 it/s. 200 VU'da düşünme 0,5 s ile beklenen ≈ 4× istek hızı: Acer k6 CPU ≈ %10–17 (sınır %70), ham JSON ≈ 150–330 MB/koşu, boş RAM payı ≈ 2,8 GB. Tahmindir, ölçüm değildir; ilk 200 VU koşusunda guard aktiftir. Karar: 200 VU güvenlik kapısı açılabilir (`safetyApproved`), kullanıcı genel onayı 20 Aralık 2026.
