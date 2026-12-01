# QA hazırlığı — 1 Aralık 2026

## Sorumluluk

Azra: k6 testleri, kalite kontrol, metrik analizi ve raporlama. Doruk: Docker/Compose ve Prometheus/Grafana. Docker teslimi beklenmeden test hazırlığı yapılır; gerçek koşu ortamı bekler. Berkay: veri/REST/GraphQL; Berkan: BFF/gRPC; Aylin: frontend. Bu değişiklik QA hazırlığı kapsamındadır.

## Tamamlanan hazırlık

- API sözleşmesinden S1/S2/S2b sorguları ve kontrol kuralları çıkarıldı.
- REST, GraphQL ve gRPC için doğru hasta, adet/sıra, boş sonuç, hata kodu, GraphQL HTTP 200 errors ve normalize edilmiş eşdeğerlik kontrolleri yazıldı.
- Isınmayı ayrı tutan yük testleri, 200 VU/120 saniye profili, 50/500 ve yapılandırılabilir spike desteği yazıldı.
- Ham çıktı/özet/sürüm kaydı ve CSV dönüştürme hazırlandı; eksik telemetri boş kalır.
- Test kodunun yerel sentetik verilerle doğrulanması ayrı tutuldu. Backend'e karşı başarı veya performans sonucu henüz yok.

## Şimdi yapılacaklar

1. Azra: `tests/k6/README.md` içindeki dosya ve akışı öğren; smoke ile load farkını, başarı/hatayı ve S2b ayrımını anlatabilecek hâle gel.
2. Doruk ortamı erişimi verdiğinde: servis/management/gRPC adresi, kaynak sınırları, image sürümleri, k6'nın çalışacağı makine, izleme ve zaman damgası eşleştirilir. Tam ortamı Azra'nın bilgisayarına kurmak zorunlu değil.
3. Ortam hazır olduğunda: `run.ps1 -Mode smoke -Protocol all` ile HTTP ve gRPC sözleşme/eşdeğerlik smoke'u çalıştırılır.
4. Smoke ve eşdeğerlik geçince: düşük yük, S1 200 VU, S2, yüksek yük/spike, tekrarlar, grafik/analiz.

## Sunumda gösterilebilecek kanıtlar

Kod dosyaları + test matrisi + sentetik sunucuda test altyapısı doğrulama kayıtları. Sunumda "REST/GraphQL test altyapısı hazırlandı; gerçek backend doğrulaması ve ölçümler ortam/servis teslimini bekliyor" durumu korunur. Sahte sunucunun süreleri proje performansı diye gösterilmez. Gerçek servis yetişirse yalnız gerçekten çalıştırılmış sonuç eklenir.

## Açık kararlar

- S1 adı: belgede vital bulgu, modelde hasta özeti/son tahlil. Danışmanla terminoloji uzlaştırılacak.
- Doğrudan LabResultService ölçümü: Azra/Berkan teyidi; BFF yoluyla karıştırılmayacak.
- Warmup/tekrar/spike süreleri, timeout, cache ve kaynaklar: ekip kararı, henüz resmî sabitler değil.
- %3 izleme ek yükü: kapalı kolun kapsamı Azra/Doruk ile belirlenecek; ölçümsüz sağlandı denmeyecek.
- UI tek tık test başlatma: runner API sahibi Aylin/Berkan/Azra arasında netleşecek.

## Test matrisi ve takip

19 maddelik ilk inceleme matrisi `docs/qa/test-matrix.md` dosyasında. Hazırlanan script ve gerçek test sonucu ayrı sütunlarda tutulur. CI, Docker, backend ve frontend bu değişiklikte değiştirilmez.

## QA ön kontrol akışı

1. `npm test --prefix tests/k6` ile QA-20..24 ve gRPC normalizasyonu dâhil Node kontrolleri çalıştırılır.
2. Backend gerçekse `/actuator/info` sürüm ve veri metadata'sı okunur; aktif Git SHA ile karşılaştırılır, dataset checksum 64 karakterlik SHA-256 olarak doğrulanır.
3. BaseUrl/ManagementUrl ve gRPC host:port doğrulanır; readiness, seçilen HTTP endpoint'i veya gRPC S1 sözleşme çağrısı ön kontrolden geçer.
4. Resmî olmayan `smoke`, `shakedown` veya `mock-only` sonuçları resmî yük olarak işaretlenmez; wrapper/özet/CSV üçünde ayrı kapılar uygulanır.
5. Yalnız tamamlanmış, threshold geçen ve tutarlı metrikleri olan `summary.json` dosyaları `summarize.mjs` ile CSV'ye geçirilir.
6. Resmî ortam kaydı koşu klasörüne kopyalanır; SHA-256 özeti koşu meta verisi ve karşılaştırma CSV'sinde korunur.
