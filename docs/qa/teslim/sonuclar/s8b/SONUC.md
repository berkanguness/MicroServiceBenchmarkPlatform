# S8b — yük altında veritabanı kesintisi: sonuç

Resmî kampanya S8 sonucu değildir. Kurallar: PROTOKOL.md (ilk denemeden önce kaydedildi).

| Tekrar | Protokol | Deneme | Geçerlilik | Kesinti (s) | Hata+düşen | İlk hata (s, durdurmadan) | PG sağlıklı (s, başlatmadan) | Yeniden bağlanma (s) | Toparlanma (s) | Veri kümesi | Servis restart sayacı | Sonuç |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| r1 | graphql | 1 | GEÇERSİZ: outage not injected | NaN | — | — | — | — | — | aynı | 0 | — |
| r1 | grpc | 1 | GEÇERSİZ: outage not injected | NaN | — | — | — | — | — | aynı | 0 | — |
| r1 | rest | 1 | GEÇERSİZ: outage not injected | NaN | — | — | — | — | — | aynı | 0 | — |
| r2 | graphql | 1 | GEÇERSİZ: outage not injected | NaN | — | — | — | — | — | aynı | 0 | — |
| r2 | grpc | 1 | GEÇERSİZ: outage not injected | NaN | — | — | — | — | — | aynı | 0 | — |
| r2 | rest | 1 | GEÇERSİZ: outage not injected | NaN | — | — | — | — | — | aynı | 0 | — |
| r3 | graphql | 1 | GEÇERSİZ: outage not injected | NaN | — | — | — | — | — | aynı | 0 | — |
| r3 | grpc | 1 | GEÇERSİZ: outage not injected | NaN | — | — | — | — | — | aynı | 0 | — |
| r3 | rest | 1 | GEÇERSİZ: outage not injected | NaN | — | — | — | — | — | aynı | 0 | — |

| Protokol | Geçerli deneme | Geçen | Sonuç |
|---|---|---|---|
| rest | 0/3 | 0 | KARAR VERİLEMEDİ (0/3 geçerli deneme) |
| graphql | 0/3 | 0 | KARAR VERİLEMEDİ (0/3 geçerli deneme) |
| grpc | 0/3 | 0 | KARAR VERİLEMEDİ (0/3 geçerli deneme) |

**Genel:** KARAR VERİLEMEDİ

Hatalı isteklerin durum kodları (deneme başına): r1-graphql-a1-bb0617a0: {}; r1-grpc-a1-9846a667: {}; r1-rest-a1-cbbe73a6: {}; r2-graphql-a1-b9ebdc5f: {}; r2-grpc-a1-85841f84: {}; r2-rest-a1-43f5fad7: {}; r3-graphql-a1-b8356c89: {}; r3-grpc-a1-47ad4caa: {}; r3-rest-a1-0be651bf: {}
