# YM491 gereksinim izlenebilirliği • 14 Aralık 2026

G = Gereksinim Analiz Belgesi Rev.2, T = Talimat Rev.2 (adım), İ = İlerleme Raporu (Kasım). Kaynaklar yerel DOCX asıllarıdır. P0 teslim gereği veya güvenlik kapısı, P1 ek araştırma. Durum QA dalına aittir. [Pilot kayıtları](DOGRULAMA.md) ve [deney yöntemi](DENEY-PLANI.md) birlikte okunmalıdır. Hiçbir satır resmî performans sonucu değildir.

|Kaynak|Bölüm|Gereksinim|Sorumlu|Senaryo|Durum|Kanıt|Eksik|Çözüm ve kabul|Öncelik|
|---|---|---|---|---|---|---|---|---|---|
|G, T|3.2 İG1, 4.3 / 3,5|Aynı veri ve işlem|Berkay, Berkan, Azra|S1–S3|Kısmi|Seed ve 44/44 smoke|Hedef sürüm ve tam alan kanıtı|Aynı SHA, sıralama, null, birim, ID ve normalize değer özeti üç adaptörde eşleşsin|P0|
|G, T|4.1 / 7|Vital sorgusu, 200 VU, 120 s|Berkay, Berkan, Azra|S1|Uyumsuz|final-suite.json ve smoke, hasta 3 rapor 101, 10 kalem|Hasta özeti vital alanı sağlamıyor|Vital sözleşmesi veya yazılı kapsam kararı, 30 s ısınma dışarıda, 3 bağımsız tekrar|P0|
|G, T|4.1 / 8|Tam alanlı 1000 kalem|Berkay, Berkan, Azra|S2|Pilot|Hasta 1, 100 × 10|Sayı tek başına yetersiz|Şema alanlarını ve değerleri karşılaştır, eksik alanı reddet|P0|
|G, T|4.1 / 8|Seçili alanlar|Azra, Berkay|S2b|Pilot|GraphQL testName ve resultValue|Ayrı resmî seri|Aynı 1000 kayıtta S2 GraphQL ile ayrı tablo|P0|
|G, T|3.2 İG2 / 6|50 ve 500 VU, spike|Doruk, Azra, Berkay|S4, spike|Riskli|50 pilotu, 200 hata kaydı|Güvenli kapasite|Önce havuz baskısını incele, alt basamaklar ve üretici sağlığı geçsin|P0|
|G, T|1.3, 3.2 İG3–4 / 9|p95/p99, RPS, CPU, RAM, RX/TX, Grafana|Doruk, Azra|S4/S8/S12/S17|Kısmi|Üç hedef UP|JVM, Hikari, PostgreSQL ve panel sürekliliği|Pencere başı ve sonu sayaçları, scrape boşluğu ve reset kontrolü, panel dışa aktarımı|P0|
|G, T|3.3 / 10|İzleme maliyeti ≤ %3|Doruk, Azra|ON/OFF|Bloklu|Manifest 30 koşu|Geçiş ve birincil ölçüt kararı|Aynı işte 5 rastgele sıralı çift/protokol, önceden onaylı formül|P0|
|G, İ|3.3 / 6|5xx ve gRPC hata kodları, DB kesintisi ve iptal|Berkay, Berkan, Doruk, Azra|S8 fault|Bloklu|503 ve UNAVAILABLE pilot kayıtları|İzole hata enjeksiyonu|İstek kimliği ile log, iptal yayılımı, bağlantı iadesi, yeniden bağlanma, readiness ve aynı checksum|P0|
|G, T|1.3, 4.1 / 9|Gövde, Protobuf, ağ ve serileştirme|Berkan, Berkay, Doruk|S2/S7/S13|Kısmi|HTTP gövde ölçüsü|Encode süresi ve bağımsız baytlar|Aynı nesnede JSON ve proto encode zamanla, mesaj boyutu ve RX/TX ayrı kaydet|P0|
|G, T|3.2 İG5, 4.5 / 4|Arayüzden protokol seçimi ve yük başlatma|Aylin, Berkan, Azra|UI|Kabul bekliyor|CLI smoke|Uçtan uca kayıt|Üç protokolde gecikme/boyut, tek tık, run ID, durum, sonuç ve hata ekranı|P0|
|G, T|3.1, 3.3 / 1–2|Monorepo, tek Compose, sürümler|Doruk ve servis sahipleri|Kurulum|Kısmi|Yerelde çalışan 5 konteyner|Temiz kurulum kanıtı|Temiz klondan tek komut, Java 21, Boot 4.1.1, Maven, PostgreSQL, React/TS/Tailwind ve imaj limitlerini kaydet|P0|
|G|3.3, 4.4|Genişletilebilirlik, dinamik seçim, API ve lisans|Berkan, Berkay, Aylin|Sözleşme|Açık|Üç adaptör smoke|Belge ve bağımlılık denetimi|Swagger/Postman örneklerini çalıştır, yeni adaptör sınırını göster, transitif lisansları Apache 2.0 uyumu için incele|P0|
|T, İ|11–12 / 4.2, 5|Tekrar, ham kayıt ve rapor|Azra|Tümü|Altyapı hazır|report.mjs, eski 14 kontrol tarihsel|Resmî tekrarlar|SHA, ortam, seed, komut, zaman, özet ve ham çıktı hash listesiyle arşivle|P0|
|QA planı|Ek araştırma|Karma yük, cache, bağlantı, BFF, ağ, yazma, nested|Azra ve ilgili sahipler|S3, S5–S7, S9–S11, S14–S16, soak|Koşullu|final-suite.json|Aşağıdaki teslimler|Deney planındaki kapıları ayrı değerlendir|P1|

## Ders belgelerinin sınırı

Yerel YM-491-492 arşivindeki “1- 2026 Bahar Bilgilendirme” 15 Haziran tarihini içeriyor. Güz takvimini doğrulamıyor. “2- Notlandırma” dönem sonu sunumuna 10 ve ürüne 30 jüri puanı, rapora 20 danışman puanı ayırıyor. Güz 2020 El Kitabı II.10 demo hazırlığını destekliyor. Güncel dönem için ayrıca teyit gerekli. 21 Aralık planlama hedefidir. Demo için temiz açılış, aynı hasta verisi, üç protokol, panel ve kayıtlı sonuç zincirini prova et.
