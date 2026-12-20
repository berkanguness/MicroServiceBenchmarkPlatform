# 500 VU ve spike öncesi üretici kapasite kanıtı

Kaynak: kampanya `b30256ac` (QA 2c30cc8), S1 200 VU, düşünme 0,5 s, 120 s ölçüm, 9/9 koşu doğrulandı. Değerler her koşunun `generator-resource-monitor.json` (Acer) ve `resource-monitor.json` (Merve) yük aşaması örneklerinden okundu.

| Koşu | Protokol | it/s | Acer k6 CPU en çok | Acer host CPU en çok | Acer paging en çok (tek örnek) | Acer boş RAM en az | Merve host CPU en çok | raw.json |
|---|---|---|---|---|---|---|---|---|
| 9f43db55 | REST | 392 | 9,6 % | 41 % | 314 | 3369 MiB | 31 % | 318 MB |
| 5883e2db | GraphQL | 389 | 11,7 % | 36 % | 251 | 3401 MiB | 39 % | 318 MB |
| 27a62ffa | gRPC | 391 | 14,9 % | 40 % | 126 | 3323 MiB | 33 % | 144 MB |
| 764c7c54 | GraphQL | 391 | 10,2 % | 45 % | 250 | 3337 MiB | 29 % | 320 MB |
| 8dc68ccf | gRPC | 390 | 13,0 % | 40 % | 128 | 3272 MiB | 32 % | 144 MB |
| 332baa0a | REST | 390 | 9,5 % | 34 % | 1796 | 3335 MiB | 31 % | 317 MB |
| 814b26fb | gRPC | 386 | 15,5 % | 38 % | 183 | 3270 MiB | 39 % | 142 MB |
| fe9d3d64 | REST | 392 | 10,7 % | 41 % | 1832 | 3280 MiB | 26 % | 318 MB |
| 0355591b | GraphQL | 389 | 11,1 % | 47 % | 13202 | 3267 MiB | 31 % | 318 MB |

Hiçbir koşuda guard tetiklenmedi (paging sınırı ardışık 3 örnek; yukarıdaki tepeler tek örnektir).

## 500 VU için öngörü (ölçüm değil)
Doğrusal ölçekle: ~975 it/s, Acer k6 CPU ~%24–39 (sınır %70), raw.json REST/GraphQL ~800 MB, gRPC ~360 MB. Başlıca riskler Acer host CPU (200 VU'da %47'ye kadar) ve büyük ham çıktı nedeniyle paging. Guard eşikleri değiştirilmedi; aşılırsa koşu geçersiz sayılır ve sonuç "üretici sınırı" olarak raporlanır. Spike'ta 500 VU yalnız 30 s sürer, bu yüzden önce spike koşulur.
