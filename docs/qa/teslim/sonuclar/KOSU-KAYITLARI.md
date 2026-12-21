# Kampanya koşu kayıtları (kampanya günlüklerinden üretildi)

Bu tablo `kampanyalar/*.jsonl` günlüklerinin son durumudur; elle değer girilmemiştir. Yalnız `verified` koşuların dosyaları `kosular/` altına kopyalandı. raw.json dosyaları boyut nedeniyle Git'e eklenmedi; SHA-256 değerleri `RAW-SHA256.txt` içinde.

| Kampanya | QA | Koşu | İş yükü | Profil | Protokol | Tekrar | VU (plan) | Düşünme s | Durum | İşlem | Başarılı | Başarılı/s | Eşikler | Eksik | Geçersizlik nedeni |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 714aeb2c | 974c54a (yeniden yazılmış karşılığı 9c25e74) | 1ab8b808 | S2 | capacity | rest | 1 | 50 | 0 | verified | 22903 | 22903 | 190.9 | true | 0 |  |
| 714aeb2c | 974c54a (yeniden yazılmış karşılığı 9c25e74) | 2b1c8317 | S2 | capacity | graphql | 1 | 50 | 0 | verified | 15367 | 15367 | 128.1 | true | 0 |  |
| 714aeb2c | 974c54a (yeniden yazılmış karşılığı 9c25e74) | e3680cbd | S2 | capacity | grpc | 1 | 50 | 0 | failed |  |  |  |  |  | Expected values to be strictly equal: |
| 714aeb2c | 974c54a (yeniden yazılmış karşılığı 9c25e74) | 268def7d | S2 | capacity | grpc | 1 | 50 | 0 | failed |  |  |  |  |  | Expected values to be strictly equal: |
| 714aeb2c | 974c54a (yeniden yazılmış karşılığı 9c25e74) | 95b88e57 | S2b | capacity | graphql | 1 | 50 | 0 | verified | 28688 | 28688 | 239.1 | true | 0 |  |
| 714aeb2c | 974c54a (yeniden yazılmış karşılığı 9c25e74) | 6c0d35cd | S2b | capacity | graphql | 2 | 50 | 0 | verified | 29131 | 29131 | 242.8 | true | 0 |  |
| 714aeb2c | 974c54a (yeniden yazılmış karşılığı 9c25e74) | 9a60796a | S2b | capacity | graphql | 3 | 50 | 0 | verified | 30125 | 30125 | 251.0 | true | 0 |  |
| 6e689e36 | 974c54a (yeniden yazılmış karşılığı 9c25e74) | 28e92301 | S1 | capacity | rest | 1 | 50 | 0 | failed |  |  |  |  |  | Expected values to be strictly equal: |
| 07b20776 | 2c30cc8 | 16d41c80 | S1 | capacity | rest | 1 | 50 | 0.5 | verified | 11802 | 11802 | 98.3 | true | 0 |  |
| 07b20776 | 2c30cc8 | 932e8252 | S1 | capacity | graphql | 1 | 50 | 0.5 | verified | 11800 | 11800 | 98.3 | true | 0 |  |
| 07b20776 | 2c30cc8 | 76c7a502 | S1 | capacity | grpc | 1 | 50 | 0.5 | failed |  |  |  |  |  | Expected values to be strictly equal: |
| 07b20776 | 2c30cc8 | 880e0316 | S1 | capacity | grpc | 1 | 50 | 0.5 | verified | 11800 | 11800 | 98.3 | true | 0 |  |
| 07b20776 | 2c30cc8 | 6510403f | S1 | capacity | graphql | 2 | 50 | 0.5 | verified | 11800 | 11800 | 98.3 | true | 0 |  |
| 07b20776 | 2c30cc8 | 4fba5847 | S1 | capacity | grpc | 2 | 50 | 0.5 | verified | 11797 | 11797 | 98.3 | true | 0 |  |
| 07b20776 | 2c30cc8 | 36c331f7 | S1 | capacity | rest | 2 | 50 | 0.5 | verified | 11810 | 11810 | 98.4 | true | 0 |  |
| 07b20776 | 2c30cc8 | 1828666a | S1 | capacity | grpc | 3 | 50 | 0.5 | verified | 11795 | 11795 | 98.3 | true | 0 |  |
| 07b20776 | 2c30cc8 | f5855b3e | S1 | capacity | rest | 3 | 50 | 0.5 | verified | 11840 | 11840 | 98.7 | true | 0 |  |
| 07b20776 | 2c30cc8 | 68f245bb | S1 | capacity | graphql | 3 | 50 | 0.5 | verified | 11761 | 11761 | 98.0 | true | 0 |  |
| 07b20776 | 2c30cc8 | 91e71124 | S2 | capacity | graphql | 1 | 50 | 0 | verified | 17216 | 17216 | 143.5 | true | 0 |  |
| 07b20776 | 2c30cc8 | a93dfe2e | S2 | capacity | graphql | 2 | 50 | 0 | verified | 17367 | 17367 | 144.7 | true | 0 |  |
| 07b20776 | 2c30cc8 | 7450a2c1 | S2 | capacity | graphql | 3 | 50 | 0 | verified | 17092 | 17092 | 142.4 | true | 0 |  |
| 07b20776 | 2c30cc8 | 2f18ba51 | S2 | capacity | rest | 1 | 50 | 0 | failed |  |  |  |  |  | Expected values to be strictly equal: |
| 07b20776 | 2c30cc8 | 4713e496 | S2 | capacity | rest | 1 | 50 | 0 | verified | 20362 | 20362 | 169.7 | true | 0 |  |
| 07b20776 | 2c30cc8 | 8f71d836 | S2 | capacity | rest | 2 | 50 | 0 | verified | 19594 | 19594 | 163.3 | true | 0 |  |
| 07b20776 | 2c30cc8 | 01ed8ef0 | S2 | capacity | rest | 3 | 50 | 0 | verified | 18921 | 18921 | 157.7 | true | 0 |  |
| 07b20776 | 2c30cc8 | ed1e0adc | S9 | arrival-rate | rest | 1 | 20 | 0 | invalid |  |  |  |  |  | The expression evaluated to a falsy value: |
| b30256ac | 2c30cc8 | 9f43db55 | S1 | s1-200 | rest | 1 | 200 | 0.5 | verified | 47230 | 47230 | 393.6 | true | 0 |  |
| b30256ac | 2c30cc8 | 5883e2db | S1 | s1-200 | graphql | 1 | 200 | 0.5 | verified | 47200 | 47200 | 393.3 | true | 0 |  |
| b30256ac | 2c30cc8 | 27a62ffa | S1 | s1-200 | grpc | 1 | 200 | 0.5 | verified | 47083 | 47083 | 392.4 | true | 0 |  |
| b30256ac | 2c30cc8 | 764c7c54 | S1 | s1-200 | graphql | 2 | 200 | 0.5 | verified | 47085 | 47085 | 392.4 | true | 0 |  |
| b30256ac | 2c30cc8 | 8dc68ccf | S1 | s1-200 | grpc | 2 | 200 | 0.5 | verified | 47176 | 47176 | 393.1 | true | 0 |  |
| b30256ac | 2c30cc8 | 332baa0a | S1 | s1-200 | rest | 2 | 200 | 0.5 | verified | 46963 | 46963 | 391.4 | true | 0 |  |
| b30256ac | 2c30cc8 | 814b26fb | S1 | s1-200 | grpc | 3 | 200 | 0.5 | verified | 46850 | 46850 | 390.4 | true | 0 |  |
| b30256ac | 2c30cc8 | fe9d3d64 | S1 | s1-200 | rest | 3 | 200 | 0.5 | verified | 47250 | 47250 | 393.8 | true | 0 |  |
| b30256ac | 2c30cc8 | 0355591b | S1 | s1-200 | graphql | 3 | 200 | 0.5 | verified | 47063 | 47063 | 392.2 | true | 0 |  |
| b30256ac | 2c30cc8 | 5cbb9e22 | S9 | arrival-rate | rest | 1 | 20 | 0 | invalid |  |  |  |  |  | The expression evaluated to a falsy value: |
| 2cb9171a | aac2df6 | 5fa46528 | S1 | spike | rest | 1 | 50 | 0.5 | failed |  |  |  |  |  | Expected values to be strictly equal: |
| 2cb9171a | aac2df6 | 72f60457 | S1 | high | rest | 1 | 500 | 0.5 | failed |  |  |  |  |  | Expected values to be strictly equal: |
| 2cb9171a | aac2df6 | dd658fb3 | S1 | high | rest | 1 | 500 | 0.5 | verified | 117997 | 117997 | 983.3 | true | 0 |  |
| 2cb9171a | aac2df6 | 6d2d082f | S1 | high | graphql | 1 | 500 | 0.5 | verified | 117374 | 117374 | 978.1 | true | 0 |  |
| 2cb9171a | aac2df6 | 869f13e6 | S1 | high | grpc | 1 | 500 | 0.5 | verified | 117259 | 117259 | 977.2 | true | 0 |  |
| 2cb9171a | aac2df6 | c662d899 | S1 | high | graphql | 2 | 500 | 0.5 | verified | 115970 | 115970 | 966.4 | true | 0 |  |
| 2cb9171a | aac2df6 | 15bfbb43 | S1 | high | grpc | 2 | 500 | 0.5 | verified | 117410 | 117410 | 978.4 | true | 0 |  |
| 2cb9171a | aac2df6 | 57b49962 | S1 | high | rest | 2 | 500 | 0.5 | verified | 116954 | 116954 | 974.6 | true | 0 |  |
| 2cb9171a | aac2df6 | 3dc7a758 | S1 | high | grpc | 3 | 500 | 0.5 | verified | 117740 | 117740 | 981.2 | true | 0 |  |
| 2cb9171a | aac2df6 | 7b0a2382 | S1 | high | rest | 3 | 500 | 0.5 | verified | 117264 | 117264 | 977.2 | true | 0 |  |
| 2cb9171a | aac2df6 | 1e9990a6 | S1 | high | graphql | 3 | 500 | 0.5 | verified | 117664 | 117664 | 980.5 | true | 0 |  |
| 0acb6c87 | 2697fa9 | 68a6da71 | S9 | arrival-rate | rest | 1 | 20 | 0 | invalid |  |  |  |  |  | The expression evaluated to a falsy value: |
| 28026415 | dc6d73a | adeda24b | S9 | arrival-rate | rest | 1 | 20 | 0 | verified | 6000 | 6000 | 50.0 | true | 0 |  |
| 28026415 | dc6d73a | 0ad76531 | S9 | arrival-rate | graphql | 1 | 20 | 0 | verified | 6000 | 6000 | 50.0 | true | 0 |  |
| 28026415 | dc6d73a | 4d7c0f4d | S9 | arrival-rate | grpc | 1 | 20 | 0 | verified | 6000 | 6000 | 50.0 | true | 0 |  |
| 28026415 | dc6d73a | 69e07473 | S9 | arrival-rate | graphql | 2 | 20 | 0 | verified | 6000 | 6000 | 50.0 | true | 0 |  |
| 28026415 | dc6d73a | d3027150 | S9 | arrival-rate | grpc | 2 | 20 | 0 | verified | 6000 | 6000 | 50.0 | true | 0 |  |
| 28026415 | dc6d73a | bac136a7 | S9 | arrival-rate | rest | 2 | 20 | 0 | verified | 6000 | 6000 | 50.0 | true | 0 |  |
| 28026415 | dc6d73a | b7400308 | S9 | arrival-rate | grpc | 3 | 20 | 0 | verified | 6000 | 6000 | 50.0 | true | 0 |  |
| 28026415 | dc6d73a | 7994bf8f | S9 | arrival-rate | rest | 3 | 20 | 0 | verified | 6000 | 6000 | 50.0 | true | 0 |  |
| 28026415 | dc6d73a | 775357af | S9 | arrival-rate | graphql | 3 | 20 | 0 | verified | 6000 | 6000 | 50.0 | true | 0 |  |
| 28026415 | dc6d73a | 67945697 | S1 | spike | rest | 1 | 50 | 0.5 | verified | 47531 | 47531 | 396.1 | true | 0 |  |
| 28026415 | dc6d73a | d9e37206 | S1 | spike | graphql | 1 | 50 | 0.5 | verified | 46951 | 46951 | 391.3 | true | 0 |  |
| 28026415 | dc6d73a | c18d1b9d | S1 | spike | grpc | 1 | 50 | 0.5 | verified | 47475 | 47475 | 395.6 | true | 0 |  |
| 28026415 | dc6d73a | a45b473d | S1 | spike | graphql | 2 | 50 | 0.5 | verified | 47383 | 47383 | 394.9 | true | 0 |  |
| 28026415 | dc6d73a | aff7e9d4 | S1 | spike | grpc | 2 | 50 | 0.5 | verified | 47534 | 47534 | 396.1 | true | 0 |  |
| 28026415 | dc6d73a | 5ea729f6 | S1 | spike | rest | 2 | 50 | 0.5 | verified | 47595 | 47595 | 396.6 | true | 0 |  |
| 28026415 | dc6d73a | 56777d9a | S1 | spike | grpc | 3 | 50 | 0.5 | verified | 46722 | 46722 | 389.4 | true | 0 |  |
| 28026415 | dc6d73a | ff4d9393 | S1 | spike | rest | 3 | 50 | 0.5 | verified | 47354 | 47354 | 394.6 | true | 0 |  |
| 28026415 | dc6d73a | 1d1257fa | S1 | spike | graphql | 3 | 50 | 0.5 | verified | 47450 | 47450 | 395.4 | true | 0 |  |
