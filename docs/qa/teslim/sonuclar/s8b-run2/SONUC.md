# S8b — yük altında veritabanı kesintisi: sonuç

Resmî kampanya S8 sonucu değildir. Kurallar: PROTOKOL.md (ilk denemeden önce kaydedildi).

| Tekrar | Protokol | Deneme | Geçerlilik | Kesinti (s) | Kesinti öncesi hata+düşen (hata/düşen) | Durdurmadan itibaren hata+düşen | Toplam hata+düşen | İlk hata (s, durdurmadan) | PG sağlıklı (s, başlatmadan) | Yeniden bağlanma (s) | Toparlanma (s) | Veri kümesi | Servis restart sayacı | Sonuç |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| r1 | graphql | 1 | geçerli | 10.08 | 68 (19/49) | 2106 | 2174 | 1.314 | 5.3 | 0.473 | 0 | aynı | 0 | GEÇTİ |
| r1 | grpc | 1 | geçerli | 10.07 | 72 (18/54) | 2112 | 2184 | 1.263 | 5.4 | 0.501 | 0 | aynı | 0 | GEÇTİ |
| r1 | rest | 1 | geçerli | 10.04 | 78 (7/71) | 2136 | 2214 | 1.167 | 5.4 | 0.635 | 0 | aynı | 0 | GEÇTİ |
| r2 | graphql | 1 | geçerli | 10.04 | 76 (4/72) | 2100 | 2176 | 1.15 | 5.4 | 0.457 | 0 | aynı | 0 | GEÇTİ |
| r2 | grpc | 1 | geçerli | 10.04 | 66 (11/55) | 2102 | 2168 | 1.203 | 5.4 | 0.447 | 0 | aynı | 0 | GEÇTİ |
| r2 | rest | 1 | geçerli | 10.02 | 53 (2/51) | 1987 | 2040 | 1.235 | 5.4 | 0 | 0 | aynı | 0 | GEÇTİ |
| r3 | graphql | 1 | geçerli | 10.03 | 69 (20/49) | 2098 | 2167 | 1.273 | 5.4 | 0.47 | 0 | aynı | 0 | GEÇTİ |
| r3 | grpc | 1 | geçerli | 10.04 | 56 (5/51) | 2110 | 2166 | 1.26 | 5.4 | 0.516 | 0 | aynı | 0 | GEÇTİ |
| r3 | rest | 1 | geçerli | 10.01 | 82 (11/71) | 2100 | 2182 | 1.188 | 5.4 | 0.484 | 0 | aynı | 0 | GEÇTİ |

"Kesinti öncesi" sütunu, ölçüm penceresinde DB durdurma anından önceki başarısız işlemleri ve düşen iterasyonları gösterir. Bunlar DB kesintisine atfedilmez; nedenleri ayrıca kanıtlanmadıkça NEDEN BİLİNMİYOR.

| Protokol | Geçerli deneme | Geçen | Sonuç |
|---|---|---|---|
| rest | 3/3 | 3 | SAĞLANDI |
| graphql | 3/3 | 3 | SAĞLANDI |
| grpc | 3/3 | 3 | SAĞLANDI |

**Genel:** SAĞLANDI

Hatalı isteklerin durum kodları (deneme başına): r1-graphql-a1-f6fbf8d4: {}; r1-grpc-a1-2646a003: {"14":518}; r1-rest-a1-dbed571e: {"503":507}; r2-graphql-a1-f74a7c72: {}; r2-grpc-a1-15578b2f: {"14":511}; r2-rest-a1-c117c392: {"503":490}; r3-graphql-a1-65423ca2: {}; r3-grpc-a1-1e33393e: {"14":505}; r3-rest-a1-0aa5360b: {"503":511}
