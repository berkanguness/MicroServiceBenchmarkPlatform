# YM491 final raporu • bölüm iskeleti ve doluluk durumu

20 Aralık 2026. Bölüm sırası [Kritik Teslim Planı](../../YM491-Kritik-Teslim-Plani.md) P1-rapor satırındaki şablonu izler. Her bölümde metnin kaynağı, durumu ve eksik kısım belirtilir. Ölçülmeyen değer yazılmaz. Gerçek ölçüm, pilot, birim, smoke ve mock kanıtı ayrı tutulur.

**Durum etiketleri.** HAZIR: metin mevcut, yalnız biçim ve son okuma gerekiyor. KISMİ: metin var, belirtilen kısım eksik. VERİ BEKLİYOR: resmî koşu sonucu olmadan yazılamaz. EKİP: ilgili ekip üyesinin teknik bölümü.

| # | Bölüm | Kaynak metin | Durum | Eksik / yapılacak |
|---|---|---|---|---|
| 1 | Özet | — | VERİ BEKLİYOR | Sonuç cümlesi resmî seri olmadan yazılamaz. Seri yoksa özet "altyapı ve doğrulama yöntemi tamamlandı, karşılaştırmalı sonuç elde edilemedi" çerçevesinde kalır. |
| 2 | Problem, amaç ve araştırma soruları | [FINAL-RAPOR-VE-DEMO § Giriş, Araştırma soruları](../FINAL-RAPOR-VE-DEMO.md) | HAZIR | — |
| 3 | Gereksinimler ve izlenebilirlik | [GEREKSINIM-IZLENEBILIRLIK-MATRISI](../GEREKSINIM-IZLENEBILIRLIK-MATRISI.md) | KISMİ | S1 vital kapsamı farkı açıkça yazılmalı. Danışman onayı yoksa onay varmış gibi gösterilmez. |
| 4 | İlgili çalışmalar ve kaynaklar | [BENCHMARK-ARASTIRMA-VE-KAYNAKLAR](../BENCHMARK-ARASTIRMA-VE-KAYNAKLAR.md), [S8-METODOLOJI](../S8-METODOLOJI-VE-KAYNAKLAR.md) | HAZIR | Kaynakça biçimi şablona çevrilmeli. |
| 5 | Sistem tasarımı | [infra.md](../../infra.md), `docs/backend-a`, `docs/backend-b`, `docs/rfc` | EKİP | Doruk (Compose/izleme), Berkay (LabResultService/REST/GraphQL), Berkan (Patient/BFF/gRPC), Aylin (frontend). |
| 6 | Uygulama | Ekip belgeleri, [EKIP-FINAL-TESLIM](../EKIP-FINAL-TESLIM.md) | EKİP | Sürüm: backend `f5230d9`, QA `674fcb4`. İmaj digest'leri [TEKNIK-KAPANIS](../TEKNIK-KAPANIS.md). |
| 7 | Test ve deney yöntemi | [FINAL-RAPOR-VE-DEMO § Metodoloji](../FINAL-RAPOR-VE-DEMO.md), [RAPOR-TEST-BOLUMU](../RAPOR-TEST-BOLUMU.md), [DENEY-PLANI](../DENEY-PLANI.md), [QA-DENEY-KABULU](../QA-DENEY-KABULU.md) | HAZIR | Geçmiş zamana çevrilmesi, yalnız gerçekten yapılan adımlarla sınırlanması. |
| 8 | Deney ortamı | [FINAL-RAPOR-VE-DEMO § Deney ortamı](../FINAL-RAPOR-VE-DEMO.md), [KAPANIS-20-ARALIK](../KAPANIS-20-ARALIK.md) | KISMİ | İki makineli düzen eklenmeli: denetleyici/servisler Merve (192.168.1.48), üretici Acer Nitro AN515-55 8 GB (192.168.1.36), k6 v2.3.0, `portproxy` 8080/9091. Ağ gecikmesi ölçümü yok. |
| 9 | Doğrulama ve eşdeğerlik sonuçları | [DOGRULAMA](../DOGRULAMA.md), [KANIT-KABUL-TABLOSU](KANIT-KABUL-TABLOSU.md) | KISMİ | Smoke 44/44 (tek ve iki makine), unit 131/131 (20 Ara, `674fcb4`), backend SHA eşleşmesi yazılabilir. Bunlar doğrulama kanıtıdır, performans sonucu değildir. |
| 10 | Performans sonuçları (S1, S2, S2b, kapasite, spike) | — | VERİ BEKLİYOR | Resmî kabul edilmiş koşu 0. [RAPOR-TEST-BOLUMU § Sonuç tabloları](../RAPOR-TEST-BOLUMU.md) şablonu boş kalır. Pilot değerleri bu bölüme taşınmaz. |
| 11 | Hata, toparlanma ve izleme maliyeti (S8, %3) | [QA-DENEY-KABULU § S8, Monitoring](../QA-DENEY-KABULU.md) | VERİ BEKLİYOR | Görev 9–11 canlı kanıt bekliyor. |
| 12 | Geçersiz koşular ve dışlama gerekçeleri | [KANIT-KABUL-TABLOSU](KANIT-KABUL-TABLOSU.md) | HAZIR | 20 geçersiz koşu ve kodları (host-cpu-saturated, sustained-paging, controller-heartbeat-lost, incomplete-smoke, backend-not-ready). |
| 13 | Sınırlamalar | [FINAL-RAPOR-VE-DEMO § Sınırlamalar](../FINAL-RAPOR-VE-DEMO.md) | KISMİ | Eklenecek: tek makinede üretici CPU doygunluğu, iki makinede üretici paging'i (8 GB RAM), ağ yönlendirme kesintisi, resmî seri tamamlanamadıysa bunun açık beyanı. |
| 14 | Tartışma ve sonuç | [FINAL-RAPOR-VE-DEMO § Tartışma, Sonuç](../FINAL-RAPOR-VE-DEMO.md) | VERİ BEKLİYOR | Protokol sıralaması yapılmaz. Seri yoksa katkı: eşdeğerlik doğrulaması, kaynak korumalı çalıştırıcı, iki makineli kanıt zinciri. |
| 15 | Kaynakça | [BENCHMARK-ARASTIRMA-VE-KAYNAKLAR](../BENCHMARK-ARASTIRMA-VE-KAYNAKLAR.md), [LISANS-ENVANTERI.csv](../LISANS-ENVANTERI.csv) | KISMİ | Tek biçime getirilmeli. |
| 8b, 13b | Taslak metin | [RAPOR-TASLAK-ORTAM-SINIRLAMALAR](RAPOR-TASLAK-ORTAM-SINIRLAMALAR.md) | TASLAK | Bölüm 8 ve 13 için doğrulanmış metin. |
| 16 | Ekler | [TESLIM-PAKETI](TESLIM-PAKETI.md) | KISMİ | Run envanteri, denetim çıktısı, sürüm ve checksum kayıtları hazır. Grafikler resmî seri bekliyor. |

## Rapor dilinde korunacak ayrımlar

- Birim, smoke, mock ve pilot başarısı benchmark sonucu değildir.
- Güvenlik durdurmasıyla biten koşu "başarısız benchmark" değil, "geçersiz deneme"dir. Ölçüm değeri raporlanmaz, dışlama gerekçesi raporlanır.
- Paging veya CPU doygunluğu belirli bir protokole veya uygulamaya atfedilmez.
- S2b, S2 ile eşdeğer iş yükü değildir.
- Eksik değer sıfır değildir. Boş hücre "ölçülmedi" demektir.

## Resmî seri gelirse doldurulacak yerler

1. Bölüm 10: üç protokol × üç tekrar, `report.md` ve `group-*/metrics.md` çıktılarından.
2. Bölüm 9 ve 12: kabul tablosu yeniden üretilir.
3. Bölüm 1, 13, 14: sonuç cümleleri, yalnız kabul edilen tekrar gruplarına dayanarak.
