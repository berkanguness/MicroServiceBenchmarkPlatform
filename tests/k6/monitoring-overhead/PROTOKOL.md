# İzleme açık/kapalı ek yükü — önceden kayıtlı deney protokolü

Kaynak gereksinimler:
- Gereksinim Analiz Rev.2 §3.3 Performans: "Ölçüm araçlarının (Prometheus agent/Actuator) kendisi sistem performansına %3'ten fazla ek yük bindirmemelidir."
- Talimat Rev.2 adım 10: "İzleme açık ve kapalı eş koşullu deneylerle izleme kaynaklı ek yük hesaplanır… en fazla %3 ek yük sınırı ölçümle kontrol edilir ve kullanılan hesap yöntemi kaydedilir."
- DENEY-PLANI.md: en az 5 rastgele sıralı ON/OFF çifti; guard iki kolda da açık.

Bu belge, karşılaştırma ölçütünü ve karar kuralını **ilk deneme koşulmadan önce** sabitler. Commit zamanı bunun kanıtıdır. Deneme sonrası hiçbir eşik ya da metrik değiştirilmez.

## Neden ayrı akış
Resmî kampanya (`campaign.mjs`/`run.ps1`) iki nedenle OFF kolunu koşamaz:
1. Ölçüm sırasında dağıtımın değişmesini reddeder.
2. Her koşuda Prometheus'tan Hikari metrikleri ister; OFF kolunda `/actuator/prometheus` 404 döner.

Bu yüzden ayrı bir çalıştırıcı (`run-pairs.ps1`) kullanılır. Resmî kampanyalara ve kayıtlarına dokunmaz; sonuçları resmî kampanya satırı olarak gösterilmez.

## Sabit koşullar
- **Backend:** `f5230d9`, aynı imaj (`ym491local-lab-result-service`), aynı CPU/RAM limitleri (2 CPU, 1 GiB).
- **Veri kümesi:** checksum `a6d4e0a7…`, `full` doğrulama.
- **Yük üreticisi ve betikler:** Acer, `dc6d73a` checkout'u, `load.js`/`load-grpc.js` hash'leri Merve ile aynı.
- **Kollar:**
  - **ON:** `SPRING_PROFILES_ACTIVE=bench,seed`, yani resmî ölçümlerin yapılandırması.
  - **OFF:** `bench,bench-nomon,seed`. Gözlemler ve metrikler kapalı, Prometheus dışa aktarımı yok.
  - Mod her denemede iki şeyle doğrulanır: profil ortam değişkeni ve `/actuator/prometheus` (ON 200, OFF 404).
- **Kapsam dışı:** Prometheus, cAdvisor ve Grafana konteynerleri iki kolda da çalışır. OFF kolunda Prometheus'un kazıma isteği 404 alır. Ölçülen şey uygulama içi izlemenin (Actuator/Micrometer) ek yüküdür; harici izleme konteynerlerinin host yükü bu deneyin konusu değildir.
- **Yük:**
  - S1 (hasta özeti), açık model, sabit 200 istek/s.
  - `ramping-arrival-rate` yürütücüsü (S9 profili): ilk 10 s'de 1'den 200'e çıkar. 50 VU önceden ayrılır, en fazla 100.
  - 30 s ısınma ölçüm dışıdır, ardından 120 s ölçüm. Düşünme süresi 0.
  - Açık model, iki kolda da aynı istek sayısını garanti eder.
- **Her deneme:** `lab-result-service` istenen modda aynı imajdan yeniden oluşturulur (`--force-recreate --no-deps --no-build`). Sağlıklı hale gelmesi beklenir, mod doğrulanır.
- **Sıra:**
  - 5 çift × 3 protokol.
  - Çift içinde ON/OFF sırası kriptografik rastgele seçilir. Protokol sırası çiftten çifte kaydırılır.
  - Plan çalıştırmadan önce `schedule.json` olarak yazılır ve hash'i günlüğe düşer.
- **Guard:** İki makinede de değiştirilmemiş `resource-guard.psm1` kullanılır, eşikler aynıdır.
- **Acer bakım penceresi:** Depolama iyileştiricisi tek saatlerde xx:49'da çalışıyor. Bu yüzden tek saatlerde xx:42–xx:53 arasında deneme başlatılmaz.

## Ölçütler
- **p95:** `qa_operation_ms` (k6, yalnız ölçüm penceresi), ms.
- **CPU-s:** `lab-result-service` cgroup `cpu.stat usage_usec`, ölçüm penceresi başı ve sonu arasındaki fark (5 s örneklerden doğrusal ara değer), CPU-saniye.
- **İkincil:** p99, başarılı işlem/s, tepe bellek (cgroup `memory.current`, MiB).
- **Çift farkı:** Δ% = 100·(ON − OFF)/OFF.

## Geçerlilik
Bir deneme geçersiz sayılır ve sonuçlara alınmaz, eğer şunlardan biri olursa:
- mod doğrulanamazsa;
- k6 çıkış kodu 0 değilse;
- herhangi bir makinede guard durdurursa;
- başlayan işlem 24.000'den farklıysa;
- başarılı işlem 24.000'den azsa;
- hata oranı, düşen iterasyon ya da veri bütünlüğü hatası 0 değilse.

Geçersiz denemesi olan çift, seri sonunda **bir kez** baştan (iki kolu birlikte) koşulur. Yine geçersizse çift "geçersiz" kalır.

## Karar kuralı (önceden sabit)
- **Protokol bazında:** 5 geçerli çiftin medyan Δ%'si hem p95 hem CPU-s için ≤ %3 ise "≤ %3 (sağlandı)". İkisinden biri > %3 ise "> %3 (sağlanmadı)".
- **Gereksinim:** Üç protokolde de "sağlandı" ise gereksinim karşılanmış sayılır.
- **Eksik çift:** Bir protokolde 5 geçerli çift yoksa o protokol için karar verilmez.
- **Raporlama:** Her ölçütün çift farkları, medyanı, ortalaması, SD'si ve aralığı raporlanır. Negatif Δ (OFF daha yavaş) gürültü olarak yorumlanır; bundan "izleme hızlandırır" sonucu çıkarılmaz.

## Sınırlar
- Tek donanım çifti, tek yük seviyesi (200 istek/s, S1). Doyuma yakın yükte ek yük farklı olabilir.
- Her denemede konteyner yeniden başlatıldığı için JIT ısınması 30 s ısınma ile sınırlıdır. Bu durum iki kolda eşittir.
