# İzleme açık/kapalı ek yükü — sonuç

Önceden kayıtlı kural: PROTOKOL.md. QA `5486978960dd85c52eeec2f89791ba1d26e9a99e`, backend `f5230d954ab7648b193c6ca5fe98eafeef62e755`, veri kümesi `a6d4e0a7507fd54e…`.
Yük: S1, açık model 200 istek/s, 30 s ısınma + 120 s ölçüm, Acer üreticisi.

**Genel sonuç:** karar verilemedi (eksik çift var)

| Protokol | Geçerli çift | p95 Δ% medyan (min…maks, SD) | CPU-s Δ% medyan (min…maks, SD) | p99 Δ% medyan | Başarılı RPS Δ% medyan | Tepe MiB Δ% medyan | Karar |
|---|---|---|---|---|---|---|---|
| rest | 5 | 0.00 (0.00…14.29, 6.39) | 12.48 (-8.88…23.69, 12.82) | 33.33 | 0.00 | 0.96 | > %3 (sağlanmadı) |
| graphql | 5 | 0.00 (-12.50…33.33, 17.50) | 0.92 (-13.59…8.88, 8.86) | 11.11 | 0.00 | 0.50 | ≤ %3 (sağlandı) |
| grpc | 4 | 0.00 (0.00…16.67, 8.33) | 2.79 (-1.74…15.04, 7.28) | 31.82 | 0.00 | 1.31 | eksik (4/5 geçerli çift; karar verilmedi) |

Δ% = 100·(ON − OFF) / OFF; pozitif değer izlemenin ek yükünü gösterir.

## Çiftler
| Protokol | Çift | İlk mod | Deneme | p95 ON / OFF (ms) | CPU-s ON / OFF | p95 Δ% | CPU Δ% |
|---|---|---|---|---|---|---|---|
| rest | 1 | OFF | 1 | 6.00 / 6.00 | 21.8 / 21.9 | 0.00 | -0.08 |
| rest | 2 | OFF | 1 | 8.00 / 7.00 | 22.7 / 24.9 | 14.29 | -8.88 |
| rest | 3 | OFF | 1 | 6.00 / 6.00 | 24.4 / 21.3 | 0.00 | 14.43 |
| rest | 4 | OFF | 1 | 6.00 / 6.00 | 26.7 / 23.7 | 0.00 | 12.48 |
| rest | 5 | OFF | 1 | 6.00 / 6.00 | 28.6 / 23.2 | 0.00 | 23.69 |
| graphql | 1 | OFF | 1 | 12.00 / 9.00 | 32.2 / 30.2 | 33.33 | 6.45 |
| graphql | 2 | ON | 2 | 8.00 / 7.00 | 41.9 / 38.5 | 14.29 | 8.88 |
| graphql | 3 | ON | 1 | 7.00 / 7.00 | 35.9 / 36.9 | 0.00 | -2.77 |
| graphql | 4 | ON | 2 | 7.00 / 8.00 | 41.4 / 41.0 | -12.50 | 0.92 |
| graphql | 5 | OFF | 1 | 7.00 / 7.00 | 34.1 / 39.4 | 0.00 | -13.59 |
| grpc | 1 | - | - | geçersiz | - | - | - |
| grpc | 2 | ON | 1 | 6.00 / 6.00 | 25.8 / 26.2 | 0.00 | -1.74 |
| grpc | 3 | OFF | 2 | 7.00 / 6.00 | 25.3 / 24.3 | 16.67 | 4.07 |
| grpc | 4 | OFF | 1 | 6.00 / 6.00 | 24.9 / 24.6 | 0.00 | 1.50 |
| grpc | 5 | OFF | 2 | 6.00 / 6.00 | 27.5 / 23.9 | 0.00 | 15.04 |

## Geçersiz denemeler (8)
- `p1-grpc-OFF-a1-09d6db2e`: failureRate=0 dropped=493 integrity=0 started=23507/24000 successes=23507
- `p1-grpc-ON-a2-9864a8d0`: üretici guard veya k6 çıkışı, verdict.json
- `p2-graphql-ON-a1-79f6f460`: failureRate=0 dropped=0 integrity=0 started=23999/24000 successes=23999
- `p3-grpc-OFF-a1-7990738a`: failureRate=0 dropped=3 integrity=0 started=23997/24000 successes=23997
- `p3-grpc-ON-a1-4a89e89d`: failureRate=0 dropped=5 integrity=0 started=23995/24000 successes=23995
- `p4-graphql-OFF-a1-078a6df4`: failureRate=0 dropped=0 integrity=0 started=23999/24000 successes=23999
- `p5-grpc-OFF-a1-3f5275a1`: failureRate=0 dropped=1336 integrity=0 started=22664/24000 successes=22664
- `p5-grpc-ON-a1-effbaed5`: üretici guard veya k6 çıkışı, verdict.json
