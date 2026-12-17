# Benchmark araştırması ve kaynak değerlendirmesi

14 Aralık 2026 • [Gereksinimler](GEREKSINIM-IZLENEBILIRLIK-MATRISI.md) deneylerin kapsamını belirler. Dış kaynakların eşikleri dersin kabul ölçütlerine aktarılmaz.

## Akademik dayanak

- [Śliwa ve Pańczyk, JCSI, 2021, DOI 10.35784/jcsi.2744](https://ph.pollub.pl/index.php/jcsi/article/view/2744) üç yaklaşımı karşılaştırır. S1/S2 için aynı veri, işlem ve alanları sabitliyoruz. S2b’de farklı alan seçiminin etkisini yalnız GraphQL içinde karşılaştırıyoruz.
- [A Comparative Analysis of Communication Efficiency: REST vs. gRPC in Microservice-Based Ecosystems, IEEE 10664091](https://ieeexplore.ieee.org/abstract/document/10664091) için özet düzeyinde doğrulama yapıldı. Ağ ve serileştirme etkilerini ayırmak için S7, S13 ve S15’te boyut, encode süresi ve gecikmeyi ayrı tutuyoruz. GraphQL hakkında bu kaynaktan çıkarım yapılmaz.

## Resmî teknik kaynaklar

- [k6 constant-arrival-rate](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/constant-arrival-rate/) S9 başlangıç hızını yanıt süresinden ayırır. Hedef iterasyon/s, gerçek başlangıç, başarı ve drop ayrı gösterilir. Bir iterasyonun bir işleme denk geldiği kontrol edilir.
- [k6 thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/) başarısız eşikleri çıkış durumuyla ilişkilendirir. İş kuralı kontrollerini, kodu ve kaynak durdurmalarını raporda saklıyoruz.
- [Grafana recovery](https://grafana.com/docs/learning-paths/k6-spike-testing/measure-recovery/) ile S8’de yük azaldıktan sonra baseline'a dönüş izlenir. Altı 30 saniyelik pencerede ilk kalıcı dönüşü ve pencere çözünürlüğünü bildir. Dönüş gözlenmezse 180 s içinde gözlenmedi yaz. [Yerel karar kuralları](S8-METODOLOJI-VE-KAYNAKLAR.md) ekip onayına tabidir.
- [gRPC performans rehberi](https://grpc.io/docs/guides/performance/) kanal tekrar kullanımını önerir. S10’da fresh/reuse ayrı tutulur. Bağlantı kurma, TLS ve RPC süresinin ölçüm sınırları kayda geçer.

## Copilot incelemesindeki sabit sürümler

|İncelenen dosya|Yönteme katkısı ve sınırı|
|---|---|
|[grafana/skills](https://github.com/grafana/skills/blob/8fb72a527961f05e708f53d2a0500709e12d7970/skills/grafana-k6/k6-perf-test-website/references/test-types.md)|Smoke, sürekli yük ve spike amaçlarını ayırır. Smoke başarısı kapasite kanıtı sağlamaz.|
|[grafana/interactive-tutorials](https://github.com/grafana/interactive-tutorials/blob/dde1d003d43fd9782c5eb6982a9b534448113b58/k6-spike-testing-lp/measure-recovery/content.json)|Toparlanma rehberinin kaynak sürümüdür. Aynı rehber ikinci bağımsız kanıt sayılmaz.|
|[sargismm/k6-load-testing](https://github.com/sargismm/k6-load-testing/blob/93f847feca3b5ac33d3d77747e3feff82442104b/README.md)|Spike ve Grafana/Influx çıktı akışı örneğidir. Projede Prometheus korunur.|
|[FelipeAlmadaa/performance-testing-k6-api](https://github.com/FelipeAlmadaa/performance-testing-k6-api/blob/9b30ab8666bd47bc2a1eb64e14f3aadaea5f0195/README.md)|Ayrı test profilleri ve yüzdelik eşikleri için örnektir. Demo API süreleri SLA olarak alınmaz.|

## Rapor üretim sırası

1. Hipotez, tek değişken, onay, SHA, seed, donanım ve zaman penceresini kaydet. Aynı cihazda k6 ve servislerin kaynak rekabetini sınırlılık olarak bildir.
2. Protokol sırasını üç tekrarda döndür. Her tekrarı ayrı göster. p95 tekrar medyanı tüm isteklerin havuzlanmış p95’i değildir. Tekrarlar arası standart sapma ve CV ile aralığı sun. Üç tekrardan istatistiksel üstünlük çıkarma.
3. [Rapor aracından](../../tests/k6/README.md) tablo, denetim JSON’u ve uygun grupların SVG’lerini al. Başarısız denemeleri ve dışlama nedenlerini ekle. Yüksek hata ile hızlanan yanıtları başarılı RPS’den ayrı yorumla.
4. CPU saniyesi / başarılı işlem ve RX+TX farkı / başarılı işlem için aynı ölçüm aralığını kullan. Sıfır başarı, sayaç sıfırlanması veya eksik örnek varsa oranı boş bırak. Bellek tepe değerini ayrıca göster. Hikari bekleme, JVM GC ve DB kuyruklarını zaman ekseninde eşleştir. Nedensellik için kontrollü deney gerekir.
5. ON/OFF için öneri, sabit yükte her çift için 100 × (p95_ON / p95_OFF − 1). Protokol başına beş çiftin tamamı ve medyanı raporlanır. OFF sırasında bağımsız istemci ölçümü sürer. Ölçüt ve %3 karar kuralı önceden onaylanmadan geçti denmez.

## Yöntemin uygulamadaki karşılığı • 14 Aralık

S9 pilotundaki geçici 3 iterasyon/s, k6 sabit geliş hızını sınamak için seçildi. Doygunluk veya ortak final RPS değeri çıkarılamaz. S10 bağlantı kurulumu ısınma dışında izlenir. Sürekli bağlantıda ölçüm sırasında yeni bağlantı kurulmadıysa kurulum süresi eksik kalabilir. S5 deterministik dağılımı kısa örneklemlerde iki türün de görülmesi için 100 konum üzerinde 21 adımla dolaşır. 21 ve 100 aralarında asaldır. Bir tam tur her konumu bir kez ziyaret eder. Kısmi turda gözlenen dağılım ham olay etiketlerinden raporlanır. Bu seçimler proje yöntemidir.

[Ölçüm sözleşmesi ve ON/OFF kararı](QA-DENEY-KABULU.md) ile [rapor ve sunum taslağı](FINAL-RAPOR-VE-DEMO.md) kaynaklardaki genel önerileri YM491 kararlarından ayırır.

## 15 Aralık • uygulama kanıtı

[LabResultService Compose değişikliği](https://github.com/berkanguness/MicroServiceBenchmarkPlatform/pull/58) GIT_SHA bilgisini build argümanı olarak geçirir. Değer verilmediğinde unknown kullanılabildiği için çalışma anındaki Actuator kimliği ayrıca denetlenir. [PatientService entegrasyonu](https://github.com/berkanguness/MicroServiceBenchmarkPlatform/pull/62) S11 için ayrı BFF sağlık kontrolünü mümkün kılar. [DashboardResponse](https://github.com/berkanguness/MicroServiceBenchmarkPlatform/blob/4f497f84a0073628c7045f3d0dc920b4df55518f/services/PatientService/src/main/java/com/benchmark/patient_service/dto/DashboardResponse.java) mesaj boyutunu ve ölçüm türünü ayrı verir. Bu alan gerçek ağ sayacını veya izole serileştirme süresini temsil etmez.

## 15 Aralık 2026 • ikinci denetim

[Śliwa ve Pańczyk (2021)](https://ph.pollub.pl/index.php/jcsi/article/view/2744) eş işlevli üç uygulamada k6 ile okuma ve ekleme sürelerini, işlem hacmini ve veri miktarını karşılaştırır. Bu, eş işlev ve ayrı bayt ölçümü için dayanak sağlar. [IEEE 10664091](https://ieeexplore.ieee.org/abstract/document/10664091) için yalnız özet incelendi. REST ve gRPC gecikmesinin görev ve ağ koşullarıyla birlikte ele alınması S15 için gerekçedir. Hiçbiri bu projenin protokol sıralamasını belirlemez.

[k6 açık model](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/constant-arrival-rate/) başlangıç hızını düzenler. S9'da ek uyku kullanmadan hedef, düşen başlangıç ve başarılı işlem hızını ayrı sunun. [gRPC performans rehberi](https://grpc.io/docs/guides/performance/) kanal yeniden kullanımını önerir. S10'da kanal ömrü kontrolü fiziksel bağlantı sayısını tek başına kanıtlamaz.
