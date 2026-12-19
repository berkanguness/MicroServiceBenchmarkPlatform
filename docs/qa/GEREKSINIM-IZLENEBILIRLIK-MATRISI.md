> 18 Aralık güncellemesi · [Son kabul matrisi ve gerçek pilotlar](FINAL-KABUL.md) önceki durum kayıtlarının önüne geçer. #61 ve #63–70 birleşti. #71 ayrı aday olarak sınandı. T09 açık. Resmî seri henüz başlamadı.

# YM491 gereksinim izlenebilirliği • 14 Aralık 2026

> **15 Aralık 2026 • Yerel çalışma kararı.** Docker Desktop ve Compose aynı bilgisayarda localhost üzerinden çalışır. Eski adres bekleme kayıtları tarihçedir. Ortam kabulü yerel kaynak, sürüm, veri ve yöntem kontrolüdür. IP veya uzak sunucu teslimi gerekmez.
>
> QA görevi, main sürümünden yerel PatientService (8085) ve LabResultService (8080, 8081, 9091) kurmak, mevcut PostgreSQL verisini korumak, Prometheus, cAdvisor ve Grafana ile doğrulamaktır. PatientService main'de hazırdır. Ekipten yalnız eksik sözleşme, özellik ve ölçüm desteği beklenir. Aynı makinedeki yük üreticisi kaynak rekabeti yaratabilir. RAM, paging, CPU ve düşen iterasyonları kaydetmeden kapasite sonucu çıkarmayın. Resmî deney izinleri geçerlidir.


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

## İkinci denetim • 14 Aralık

|Kaynak|Bölüm|Gereksinim|Sorumlu|Senaryo|Durum|Kanıt|Eksik|Çözüm ve kabul|Öncelik|
|---|---|---|---|---|---|---|---|---|---|
|G, T|3.3 / 1–2|Teknoloji ve sürüm beyanı|Azra, ekip|Kurulum|Statik kontrol tamam|Kök pom.xml Boot 4.1.1 ve Java 21, CommonProto/LabResultService/PatientService modülleri. frontend/package.json React ^19.3.1, TS ~7.0.2 ve Tailwind ^4.3.3|Çalışan imaj teyidi|Doruk imaj digest ve derleme kayıtlarını eşlesin|P0|
|G, T|3.1, 3.3 / 2|Tek komut|Doruk|Tümü|Açık|QA dalında docker compose config --no-interpolate --services dört altyapı servisi döndürüyor. Normal doğrulama GRAFANA_ADMIN_PASSWORD eksikliğinde durdu, LAB_DB_PASSWORD uyarısı verdi.|Bu kopyada backend tanımı ve yerel ortam kaydı yok|Onaylı sürümde gizli değerleri paylaşmadan temiz kurulum gösterilsin|P0|
|G|3.3|API ve lisans|Azra, ekip|S1/S2/S2b|Envanter tamam|Postman koleksiyonunda 11 REST ve 7 GraphQL örneği. Kök LICENSE Apache 2.0. Frontend lock dosyasında 103 paket girdisi, MIT 64, Apache-2.0 23, ISC 2, BSD-3-Clause 1, MPL-2.0 12, CC-BY-4.0 1.|Postman çalıştırma, Swagger, Maven geçişli bağımlılıklar ve dağıtım koşulları|Envanter tek başına lisans uygunluğu kanıtlamaz. Paket bildirimleri ve API çıktısı teslimde kontrol edilsin.|P0|
|G, T|3.3 / 10|İzleme maliyeti|Azra, Doruk|ON/OFF|Şablon ve hesap hazır|evidence.mjs, 30 satır|Doğrulanmış geçiş yok|Pilot ve mock veriyi dışla, beş çifti tamamla|P0|
|İ|6|Arıza ve geri dönüş|Azra, servis sahipleri|S8a–d|Çevrimdışı hazırlık tamam|[Kabul sözleşmesi](QA-DENEY-KABULU.md) ve unit/evidence.test.mjs|Yetkili tatbikat|İki olay ailesinde bütünlük ve servis kanıtı|P0|
|T|11–12|Rapor, devam ve izlenebilirlik|Azra|Tümü|Araçlar hazır|campaign.mjs, pilot-audit.mjs ve [rapor](FINAL-RAPOR-VE-DEMO.md)|Resmî kampanya doğrulaması|Temiz QA sürümü ve ortam onayıyla aşamalı çalıştır|P0|

## 15 Aralık • güncel main ve QA ayrımı

|Kaynak|Bölüm|Gereksinim|Sorumlu|Senaryo|Durum|Kanıt|Eksik|Çözüm ve kabul|Öncelik|
|---|---|---|---|---|---|---|---|---|---|
|G, T|3.1, 3.3 / 1–3|Compose ve sürüm|Doruk, Azra|Kurulum|Main kodu güncel|#58 ve #62 birleşti. 4f497f8 Compose altı servis tanımlıyor.|Yerel SHA 520fd2d ve PatientService yok|Onaylı kurulumda GIT_SHA ile derle, verify-deployment ve smoke çalıştır|P0|
|G, T|3.2 İG1 / 5|Üç protokol, BFF|Berkan, Azra|S1, S2, S11|Route main'de var|DashboardController, üç istemci ve DTO karşılaştırma testleri|Canlı BFF eşleşmesi ve trace|Aynı S1/S2 yanıtlarını verify-deployment --bff ile karşılaştır, bağımsız zaman izini doğrula|P0|
|G, T|3.2 İG3–5 / 4,9|Payload, UI, kaynaklar|Berkay, Aylin, Doruk|S7, S11|PR aşamasında|#60 eşdeğerlik ve Protobuf boyutu, #63 frontend, #64 k6 ve limitler|Hedef sürüme alınma ve çalıştırma|#64 REST smoke kapsamını üç protokolden ayrı tut. S7 için üç limit hâlâ gerekli.|P0|

## 15 Aralık 2026 • ikinci denetim

[18 satırlık durum](DENEY-PLANI.md) ve [kanıtlar](DOGRULAMA.md) birlikte okunmalı. G 4.1 için vital kararını, 200 VU ve ısınma dışı 120 saniyeyi ayrıca doğrulayın. G 1.3 ve T 9 kapsamında izlemenin en çok %3 etkisi için birincil metriği önceden onaylatın. ON/OFF zamanları çakışırsa eşleştirmeyi reddedin. İlerleme Raporu kapsamındaki 18 hata deneyi için izolasyon ve izin hâlâ gerekli. #60 tek başına S13 encode süresini karşılamaz. S11 için iki farklı trace gerekir. Harici S6/S7/S11/S14/S15/S16 kayıtlarında p95, başarılı işlem/s ve hata oranı birlikte aranır.

## 16 Aralık 2026 • yerel doğrulama

T 5/9 için yerel BFF yanıt eşleşmesi ve izleme erişimi geçti. G 4.1 vital kapsamı, 200 VU ve 120 sn ölçüm henüz açık. T05, T06 ve diğer UI bulguları için [yeniden sınama](UI-BULGULARI.md) geçerli.
