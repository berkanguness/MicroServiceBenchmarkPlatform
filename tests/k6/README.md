# Azra — QA ve k6 hazırlığı

Talimat Rev.2 adım 5–11 ve implementation-contract §7 esas alınmıştır. REST, GraphQL ve gRPC test betikleri hazırdır; gerçek backend performans doğrulaması ortam erişimi bekliyor. Docker/Compose/Prometheus/Grafana Doruk'un görevidir. k6 v2.3.0; yardımcı öz kontroller için Node.js 20+ gerekir. npm bağımlılığı yoktur.

## Dosyalar

- `smoke.js`: S1/S2, boş hasta, protokol hata eşlemeleri, S2b ve REST/GraphQL/gRPC cevap eşdeğerliği. `PROTOCOL=all` üç protokolü smoke eder.
- `load.js` / `load-grpc.js`: S1/S2/S2b (S2b yalnız GraphQL) ve isteğe bağlı S3 karışık iş yükü; ayrı ısınma penceresi, ölçülen operasyon metrikleri, sabit 50/200/500 VU ve yapılandırılabilir spike.
- `run.ps1`: tarihli sonuç klasörü, ham k6 çıktısı, özet, konsol, çıkış kodu ve varsa `/actuator/info` kaydı.
- `summarize.mjs`: gerçek ölçüm özetlerini CSV'ye çevirir; mock, smoke ve shakedown kayıtlarını reddeder. `--compare` aynı iş yükü, commit, veri ve ortam kaydındaki tekrarlar için protokol başına p95/p99 medyanı ve aralığı üretir. CPU/RAM/ağ ölçülmeden sıfır yazılmaz.
- `unit/`: test kodunun doğrulanması için sentetik fixture ve loopback mock; proje verisi değildir.

## Şimdi, backend beklemeden

1. Repo kökünde `node --test tests/k6/unit/contract.test.mjs` çalıştırılabilir; Docker gerekmez.
2. k6 bilgisayarda varsa `node tests/k6/unit/runtime-check.mjs <k6-exe-yolu>` test paketini sahte yerel sunucuyla kontrol eder. Bu çıktılar sunumda yalnız "test altyapısı öz kontrolü" diye anlatılır.
3. Test kapsamı ve bekleyen kararlar için `docs/qa/HAZIRLIK.md` okunur.

## Berkay ilk REST uçlarını ve veriyi hazır ettiğinde

Önce Doruk ortam URL'lerini verir. `127.0.0.1` yalnız servis aynı makinedeyse doğrudur. k6 bir container içindeyse servis DNS adı kullanılır; Docker ağını Doruk belirler. Kurulum ve kaynak sınırları bu scriptin işi değildir.

Repo kökünde PowerShell:

```powershell
./tests/k6/run.ps1 -Mode smoke -Protocol rest -BaseUrl http://HOST:8080 -ManagementUrl http://HOST:8081
# REST ve GraphQL'i karşılaştır:
./tests/k6/run.ps1 -Mode smoke -Protocol both -BaseUrl http://HOST:8080 -ManagementUrl http://HOST:8081
# Üç protokolü, doğrudan LabResultService üzerinde doğrula:
./tests/k6/run.ps1 -Mode smoke -Protocol all -BaseUrl http://HOST:8080 -ManagementUrl http://HOST:8081 -GrpcUrl HOST:9091 -K6 'C:\Users\<user>\.copilot\tools\k6\v2.3.0\k6.exe'
```

`HOST` gerçek adresle değiştirilir. Smoke negatif testleri de gönderir; beklenen hata cevapları performans hata oranı değildir. gRPC, yerel `services/CommonProto/src/main/proto/lab.proto` dosyasını kullanır; reflection gerektirmez. Smoke performans ölçümünden ayrıdır ve hasta bilgilerini konsola basmaz. gRPC’de `abc` ve int64 taşma girdileri gönderilmez: bunlar sayı tipindeki Protobuf istek alanına kodlanamaz; ID 0/negatif ve bulunmayan ID sınanır.

macOS/Linux veya doğrudan k6 kullanımı: `k6 run -e BASE_URL=http://HOST:8080 -e PROTOCOL=both tests/k6/smoke.js`. PowerShell wrapper kullanılmıyorsa tarihli çıktı klasörü, `--out json=...`, `SUMMARY_PATH`, sürüm/ortam ve Actuator kayıtları ayrıca sağlanmalıdır. Doğrudan k6'nın çıkış kodu eksik işlemleri tek başına göstermez; load özetindeki `status` da kontrol edilir.

## Ön kontrol ve CSV kapısı

Resmî `-Mode load` koşusunda wrapper önce BaseUrl/ManagementUrl'nin mutlak HTTP(S) adresleri olduğunu; Evidence'nin `backend` olduğunu; `/actuator/info` sürüm/veri metadata'sını; Git SHA'nın aktif depo SHA'sıyla uyumunu; 64 karakterlik veri checksum'ını; ortam kaydının zorunlu alanlarını; readiness uç noktasını; ve seçilen REST/GraphQL uç noktasının 200 + JSON content-type yanıtını doğrular. `mock-only`, `smoke` ve `shakedown` kayıtları resmî ön kontrolün kapsamına girmez ve CSV kapısından geçmez.

Yeni koşular `summary.json` şema v2 üretir; completed durumu, thresholdsPassed=true, sıfır incomplete işlem, pozitif toplam işlem, tutarlı sayaçlar, geçerli Git SHA/dataset checksum/ortam kaydı SHA-256/k6 sürümü ve bozulmamış `qa_*` metrikleri zorunludur. Eski v1 özetler tekil CSV'ye aktarılabilir, ancak ortam/sürüm metadatası bulunmadığından karşılaştırma gruplamasına alınmaz. Resmî gRPC koşusunda Actuator/readiness yanında k6 ile S1 sözleşme çağrısı yapılır.

Resmî wrapper aynı `summarize.mjs --validate <summary.json>` yolunu koşudan sonra çalıştırır. Dolayısıyla wrapper'ın başarı kararı, CSV aktarıcısının özet kurallarıyla aynı tutarlılık kontrolünü kullanır. Ön kontrol, `tests/k6/preflight.mjs` üzerinden mevcut `decode`/`validate` sözleşme tanımlarını kullanarak REST gövdesini ve GraphQL errors/null-root/kök alan şeklini doğrular.

Tekrarları aynı koşullarda özetleyen karşılaştırma CSV'si:

```powershell
node tests/k6/summarize.mjs --compare .\results\run-1\summary.json .\results\run-2\summary.json
```

Karşılaştırma yalnız workload/profile/VU/süre/ısınma/think-time/timeout/spike aşamaları, commit, veri checksum'ı, k6 sürümü ve kaydedilmiş ortam SHA-256'sı aynı olan koşuları gruplar; her protokol için tekrar bazındaki p95/p99 medyanı ve min–max aralığını verir. Yüzdelikler ham örneklerden birleştirilmez; başarısız koşular review CSV'ye girmez, ham çıktıları saklanır. Protokol sırası gibi CSV'de olmayan kararlar yine deney kaydında doğrulanmalıdır.

Şema v2 ayrıca resmî profilin VU/süre tanımını, warmup/think-time/timeout değerlerini ve spike aşamalarının toplam süresini doğrular. REST/GraphQL ölçümlerinde başarılı işlemler varsa HTTP cevap gövdesi bayt metriği sayısal ve sıfırdan büyük/eşit olmalı; gRPC özetinde bu HTTP metriği bulunmamalıdır. Karşılaştırma girdilerindeki `runId` değerleri benzersiz olmalıdır; yinelenen kimlikler tekrar sayısını yapay olarak büyütebileceğinden reddedilir.

Doğrulama kayıtları test matrisinde QA-20..24 olarak izlenir:

- QA-20: timeout/connection status 0
- QA-21: eksik GraphQL data
- QA-22: 2xx/3xx anomalileri
- QA-23: yanlış content-type
- QA-24: bozuk özet/metadata

## İlk kısa deneme — benchmark değildir

```powershell
$env:PROFILE='shakedown'
$env:WORKLOAD='S1'
$env:VUS='1'
$env:WARMUP_SECONDS='5'
$env:DURATION_SECONDS='10'
$env:THINK_TIME_SECONDS='0'
./tests/k6/run.ps1 -Mode load -Protocol rest -BaseUrl http://HOST:8080
```

Bu 5/10 saniye yalnız kısa teknik deneme örneğidir; resmî deney yöntemi değildir. Isınma, tekrar, cache, timeout ve think-time gerçek ölçümden önce ekipçe sabitlenir. Varsayılan istek timeout'u 10 saniyedir; ortam için gözden geçirilir.

## Gerçek ölçüme geçiş

Ön koşullar: doğru seed + full verification kanıtı, çalışan API, smoke başarısı, eşdeğerlik kanıtı, Doruk'un kaynak limitleri ve telemetrisi, kaydedilmiş protokol sırası/tekrar/cache politikası. `environment.example.json` ayrı bir ortam kaydına kopyalanıp gerçek bilgilerle doldurulur. Uygulama her protokol/tekrar öncesinde Doruk ile yeniden başlatılır; veri silinmez. PostgreSQL/OS cache'in aynı kaldığı ayrıca belirtilir.

```powershell
$env:PROFILE='s1-200' # S1 için 200 VU, 120 saniye sabit
$env:WORKLOAD='S1'
$env:WARMUP_SECONDS='<ekibin belirlediği saniye>'
$env:THINK_TIME_SECONDS='0' # seçim kaydedilir, bütün protokollerde aynı
$env:READY_FOR_MEASUREMENT='yes' # ön koşulları gerçekten kontrol ettikten sonra
./tests/k6/run.ps1 -Mode load -Protocol rest -BaseUrl http://HOST:8080 -ManagementUrl http://HOST:8081 -EnvironmentRecord ./environment.actual.json
```

Diğer profiller: `low` = 50 VU, `high` = 500 VU; her ikisinde `DURATION_SECONDS` açıkça girilir. S2 de REST/GraphQL/gRPC ile, S2b yalnız GraphQL ile çalışır. `spike` için başlangıç `VUS`, toplam `DURATION_SECONDS` ve `SPIKE_STAGES='[{"seconds":...,"target":...},...]'` gerekir; toplam süre tutarsızsa kod durur. Spike profili kararlaştırılmadan sayı uydurulmaz. `s1-200`, `low`, `shakedown` sıfır işlem hatası ister; high/spike yalnız işlem oluşmasını ister, doyma hataları raporda değerlendirilir. Mutlak p95 hedefi belgede yoktur, eklenmedi.

Tek protokol bir seferde çalıştırılır. Ana hedef doğrudan LabResultService'tir; BFF/UI ayrı deneydir. S2b yalnız GraphQL'dir; S2 tam alanlarla aynı sonuç tablosunda eşdeğer deney diye karıştırılmaz.

## İsteğe bağlı ek senaryo — S3 karışık okuma

S3 resmi gereksinimlerin dışındadır. Her k6 senaryo iterasyonu küresel sıra numarasına göre S1/hasta 3 ve S2/hasta 1 arasında dönüşümlü seçim yapar; REST, GraphQL ve gRPC aynı 50/50 isteği alır. S1/S2 sonuçları kendi sözleşmeleriyle doğrulanır, fakat ana p95/RPS özetleri karışık iş yükünün toplamıdır. Aynı profil, veri, süre ve bekleme politikasıyla protokol başına ayrı koşu yapılır.

```powershell
$env:PROFILE='low'
$env:WORKLOAD='S3'
$env:DURATION_SECONDS='120' # süre ekip/danışman onayıyla belirlenmeli
$env:WARMUP_SECONDS='<onaylanmış saniye>'
$env:THINK_TIME_SECONDS='<onaylanmış değer>'
$env:READY_FOR_MEASUREMENT='yes'
./tests/k6/run.ps1 -Mode load -Protocol rest -BaseUrl http://HOST:8080 -ManagementUrl http://HOST:8081 -EnvironmentRecord ./environment.actual.json
```

GraphQL ve gRPC kolları için aynı komut `-Protocol graphql` veya `-Protocol grpc -GrpcUrl HOST:9091` ile sırayla çalıştırılır. S3 henüz canlı backend'de doğrulanmadı; S1/S2 smoke/eşdeğerlik giriş kapıları yine geçerlidir.

## İsteğe bağlı ek senaryo — S2 soak

10 dakikalık 50 VU soak yalnızca süre önerisidir; danışman/ekip onayı olmadan resmi sabit sayılmaz. Mevcut `low` profili ve yük betikleri ek backend kodu olmadan çalıştırabilir:

```powershell
$env:PROFILE='low'
$env:WORKLOAD='S2'
$env:DURATION_SECONDS='600'
$env:WARMUP_SECONDS='<onaylanmış saniye>'
$env:THINK_TIME_SECONDS='<onaylanmış değer>'
$env:READY_FOR_MEASUREMENT='yes'
./tests/k6/run.ps1 -Mode load -Protocol rest -BaseUrl http://HOST:8080 -ManagementUrl http://HOST:8081 -EnvironmentRecord ./environment.actual.json
```

GraphQL ve gRPC koşuları aynı ortam politikasıyla ayrı çalıştırılır. Amaç uzun süreli kararlılık ve telemetri eğilimidir; kısa yük testleriyle aynı sonuç olarak değerlendirilmez.

## Metrikleri doğru okuma

- `qa_operation_ms`: çağrı başlangıcından gövde alınmasına kadar istemci süresi; JSON parse ve doğrulama bu süreye dahil değil. İstemcinin doğrulama maliyeti yine üretebildiği RPS'yi etkileyebilir; k6 kaynakları izlenmelidir.
- `qa_operations`, `qa_successes`, `qa_failure_rate`: sadece ölçüm penceresinde BAŞLAYAN işlemler. Toplam/başarılı RPS, ölçüm saniyesine bölünür. Son isteğin tamamlanması pencereyi aşabilir; kayıt bunun içindir.
- Dahili `http_*` metrikleri ısınmayı da içerir. Ana karşılaştırmada `qa_*` kullanılır. Ham JSON ayrıca saklanır.
- Graceful stop 15 saniye; spike düşüşünde gracefulRampDown 0 saniyedir. `qa_started` ile tamamlanan `qa_operations` arasındaki fark `incompleteOperations` olarak kaydedilir. Eksik işlem varsa özet `failed-or-incomplete` olur; wrapper başarılı sonuç döndürmez ve CSV dönüştürücü koşuyu reddeder. Log incelenir, yöntem gözden geçirilir. Bu ilk sürüm, drop/abort metrikleri için sunucu telemetrisi yerine geçmez.
- Payload: `averageHttpResponseBodyBytes` yalnız başarılı REST/GraphQL cevaplarının UTF-8 gövde bayt ortalamasıdır; gRPC'de boş kalır. Protobuf serialized size backend `payload-sizes.json` tablosundan alınır; ikisi ağ trafiği değildir. Ağ I/O cAdvisor/Prometheus telemetrisinden gelir.
- CPU/RAM/ağ ve serileştirme özette `null`; ölçülmediler. Doruk'un aynı zaman aralığındaki telemetrisiyle tamamlanacak.
- Çıkış 0 tek başına deneyin geçerli olduğunu kanıtlamaz. Ortam, sürüm, veri, kesilen istekler ve eşdeğerlik kayıtları incelenir.

## Bekleyen işler

gRPC k6 istemcisi artık `lab.proto` ile VU başına bağlantı açar; S1/S2 doğrulaması, hata kodları ve üçlü cevap eşdeğerliği smoke kapsamındadır. gRPC protokol mesaj boyutu k6 tarafından hesaplanmaz. İzleme açık/kapalı %3 deneyi, DB kesintisi/iptal ve toparlanma, UI kontrolü ve runner API hâlâ ortak ortam/ekip teslimi bekler.

Resmî k6 başvuruları: [lifecycle](https://grafana.com/docs/k6/latest/using-k6/test-lifecycle/), [thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/), [custom summary](https://grafana.com/docs/k6/latest/results-output/end-of-test/custom-summary/).


## Güncel çalışma planı

- [Deney planı](../../docs/qa/DENEY-PLANI.md): talimattaki sabitler, ekipçe kesinleşecek öneriler ve gerçek koşu kapıları.
- [Ekip görüşmesi ve kod inceleme](../../docs/qa/GORUSME-VE-KOD-INCELEME.md): sahipler, teslim soruları ve gösterilecek kod.
- [Final raporu test bölümü](../../docs/qa/RAPOR-TEST-BOLUMU.md): yöntem taslağı ve boş sonuç tabloları.

Tüm Node kontrolleri: `npm test --prefix tests/k6`. Windows'ta iki ek kontrol gerçek PowerShell wrapper'ını yalnız loopback stand-in ile çalıştırır. Windows dışındaki ortamlarda bu iki kontrol atlanır ve ayrıca Windows'ta doğrulama gerekir.
