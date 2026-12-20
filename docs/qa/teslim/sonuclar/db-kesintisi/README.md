# DB kesintisi ve toparlanma (resmî olmayan dayanıklılık denemesi)

**Kapsam:** Resmî benchmark satırı değildir ve S8 doygunluk deneyinin yerine geçmez. Merve'de yerel, hafif yük: her protokol için sabit 5 istek/s (S1, hasta 3), 120 s. `lab-postgres` ~30. saniyede `docker stop -t 10` ile durduruldu, 20 s sonra `docker start` ile başlatıldı. QA kodu `dc6d73a`, backend `f5230d9`. Tarih: 20 Aralık 2026, 22:40–22:42 (yerel).

## Zaman çizelgesi (UTC, `timeline.txt`)
| Olay | Saat |
|---|---|
| DB durdurma komutu | 19:41:06.13 |
| DB durdu | 19:41:06.70 |
| DB başlatma komutu | 19:41:26.72 |
| DB sağlıklı | 19:41:32.36 |

## Sonuç (`analysis.json`, `summary.json`)
| Protokol | İstek | Başarılı | Hata | İlk hata (durdurmadan sonra) | Son hata (başlatmadan sonra) | 10 ardışık başarı (başlatmadan sonra) | Hata türü |
|---|---|---|---|---|---|---|---|
| REST | 595 | 504 | 91 | 0,6 s | 0,9 s | 0,9 s | HTTP 503 |
| GraphQL | 595 | 504 | 91 | 0,6 s | 0,9 s | 0,9 s | `Service temporarily unavailable` |
| gRPC | 594 | 503 | 91 | 0,6 s | 0,9 s | 0,9 s | gRPC durum 14 (UNAVAILABLE) |

- Kesinti öncesinde ve toparlanmadan sonra hata yok.
- Üç protokol de kesinti sırasında kontrollü hata döndürdü (503 / UNAVAILABLE). 5xx dışında beklenmeyen hata, asılı kalan istek ya da zaman aşımı yok; en uzun yanıt 2,02 s.
- Servisler DB'yi yeniden bağlanmak için yeniden başlatma gerektirmedi: `lab-result-service` ve `patient-service` yeniden başlama sayısı 0, başlangıç zamanları değişmedi.
- Toparlanma, DB'nin sağlık kontrolü "healthy" olmadan önce, başlatma komutundan 0,9 s sonra gerçekleşti.
- Deneme sonrası dağıtım doğrulaması temiz ve veri kümesi checksum'ı aynı (`deployment-after.json`).

## Sınırlar
- Tek deneme, düşük yük; yük altındaki (doygunluk) toparlanma ölçülmedi.
- Bağlantı havuzu ve yeniden deneme ayarları incelenmedi; sonuç bu dağıtımın varsayılanlarıyla geçerlidir.
