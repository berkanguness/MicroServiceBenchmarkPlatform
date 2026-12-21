# Azra — QA ve k6 hazırlığı

Talimat Rev.2 adım 5–11 ve implementation-contract §7 esas alınmıştır. REST, GraphQL ve gRPC test betikleri hazırdır; gerçek backend performans doğrulaması ortam erişimi bekliyor. Docker/Compose/Prometheus/Grafana Doruk'un görevidir. k6 v2.3.0; yardımcı öz kontroller için Node.js 20+ gerekir. npm bağımlılığı yoktur.

## Dosyalar

- `smoke.js`: S1/S2, boş hasta, protokol hata eşlemeleri, S2b ve REST/GraphQL/gRPC cevap eşdeğerliği. `PROTOCOL=all` üç protokolü smoke eder.
- `load.js` / `load-grpc.js`: S1/S2/S2b (S2b yalnız GraphQL), S3 50/50 ve S5 varsayılan 80/20 S1/S2 karışık iş yükü; ayrı ısınma penceresi ve ölçülen operasyon metrikleri.
- `run.ps1`: tarihli sonuç klasörü, ham k6 çıktısı, özet, konsol, çıkış kodu ve varsa `/actuator/info` kaydı. Yükten önce üç ardışık kararlı host örneği bekler; yük sırasında kalıcı kaynak baskısında yalnız ilgili k6 sürecini durdurur ve recovery örneklerini kaydeder.
- `resource-guard.psm1`: tekil paging/CPU tepelerini durdurma sebebi saymayan, ardışık kritik örneklerde fail-closed karar veren kaynak güvenlik kuralları.
- `run-final-suite.ps1` / `final-suite.json`: onaylı 30 sn ısınma, 120 sn ölçüm, 3 tekrar ve dengeli protokol sırasıyla S1/S2/S2b/S3/S5, S4'ün 1–200 VU basamakları ve S8 için 3 protokol × 3 tekrar planlar. Varsayılanı yalnız plan gösterimidir; gerçek koşu için `-Execute` ve doğrulanmış ortam kaydı gerekir.
- `report.mjs`: geçerli koşuları aynı commit/veri/ortam ve iş yükü altında gruplar; tekrar bazlı percentiller/değişkenlik, kaynak başına başarılı işlem ve SVG grafik üretir. Başarısız/eksik koşuları ayrıca listeler; recovery readiness ölçüsünü tam sistem toparlanması diye yorumlamaz.
- `lib/s8-recovery.mjs` / `s8-evaluate.mjs`: S8 baseline, saturation ve recovery fazlarını ayırır; kabul eşiklerini faz metrikleri ve Hikari/readiness/container telemetry üzerinden değerlendirir. Eksik telemetry `not-verified`, host kaynak güvenlik stop'u `invalid-experiment` olur. Kriterler `docs/qa/S8-METODOLOJI-VE-KAYNAKLAR.md`'de kaynak dayanağıyla açıklanan, ekip onayı bekleyen öneridir.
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

## Genişletilmiş senaryolar

- **S4 Scalability:** aynı S1 iş yükünü her VU seviyesinde ayrı koş; `PROFILE=capacity`, `VUS=1..200`, `DURATION_SECONDS`, `WARMUP_SECONDS` ayarlanır. Bu profil resmî yükte de SHA/dataset/ortam/readiness kapılarına tabidir ve `summarize.mjs` tarafından doğrulanır. 200 üzeri VU kapalıdır; 500 VU zorunlu değildir. Basamaklar arası host/container/readiness toparlanmasını gözle.
- **S5 Mixed Workload:** deterministik iterasyon seçimiyle hem S1 hem S2 kullanır. Varsayılan `S5_MIX='S1:80,S2:20'`; iki oran pozitif tam sayı olmalı ve toplam 100 olmalıdır. S1/S2 yanıtları ayrı ayrı mevcut contract validator'ıyla doğrulanır. Oran summary'ye yazılır ve `--compare` gruplamasına dahil edilir. S3 sabit 50/50 olarak değişmeden kalır; S2b yalnız GraphQL olduğu için S5'e dahil edilmez.
- **S6 Cold vs Warm Cache:** QA runner uygulama/DB/OS cache'ini cold yapmaz. Uygulama restart'ı cold DB/OS cache kanıtı değildir. Berkay/Doruk doğrulanabilir ve güvenli cache hazırlama/kanıt sağlamadan cold-vs-warm koşusu başlatılmaz.
- **S7 Payload Size:** var olan S1/S2 farklı sorgu ve veri miktarı içerdiğinden payload-only kıyası değildir; S2b yalnız GraphQL'dir. HTTP body bytes mevcut ölçüdür, Protobuf serialized size veya gerçek ağ trafiği değildir. Üç adapter için aynı alan/limit semantiği sağlanana kadar senaryo blokludur.
- **S8 Saturation & Recovery:** 200 VU'daki Hikari tükenme kaydı mevcut QA bulgusudur; eşzamanlı Prometheus Hikari verisi olmadığı için recovery zamanı bilinmiyor. 5-VU baseline / 200-VU saturation ve faz-bazlı 180-saniye recovery profili ile p95, başarılı RPS, hata oranı, Hikari, readiness ve container kapıları öneri olarak tanımlandı; ekip onayı ve eşlenmiş telemetry olmadan resmi S8 çalıştırılmaz. Eşik gerekçeleri ve kaynakça: `docs/qa/S8-METODOLOJI-VE-KAYNAKLAR.md`.

Deney soruları, hipotezler, bağımsız/bağımlı/kontrol edilen değişkenler, örtüşmeler ve ekip sürümü geldiğinde tekrarlanacaklar `docs/qa/DENEY-PLANI.md` içindeki S4–S8 ekindedir. Hazırlanan kod ve plan tek başına canlı senaryo sonucu veya benchmark kanıtı değildir.

## Kaynak güvenliği, toplu final koşusu ve rapor

Guard her yükten önce en çok 12 örnek içinde üç ardışık kararlı örnek ister. Tek seferlik paging tepesi yükü durdurmaz; RAM ≤600 MiB veya `Pages/sec` ≥1000 için üç, host CPU ≥%95 için dört, k6 CPU host toplamının ≥%70'i için üç ardışık örnek durdurma eşiğidir. Container OOM/restart/unhealthy, readiness veya kaynak örnekleme hatası anlık durdurulur. Sonrasında altı adet beş saniyelik recovery örneği alınır. K6 PID'si dışında servisler, Windows/WSL ayarları, Docker limitleri ve Hikari değiştirilmez.

Önce final suite'i yalnız inceleyin; bu komut k6 başlatmaz:

```powershell
./tests/k6/run-final-suite.ps1
```

Manifest 111 sıralı koşu içerir: S1 (200 VU), S2/S2b/S3/S5 (50 VU), S4'ün 1/5/10/25/50/100/200 VU basamakları ve S8 için protokol başına üç tekrar. 500 VU varsayılan plana dahil değildir. Her koşu öncesi S1/S2 sözleşmesi, backend/QA SHA, dataset ve environment kapıları tamamlanmalı; S8 için tarihli ekip onayı da gerekir. 102 mevcut koşunun alt süresi yaklaşık 5 saat 6 dakika, S8'in dokuz koşusunun tahmini alt süresi 55 dakika 39 saniyedir; toplam yaklaşık 6 saat 1 dakika 39 saniye olup setup/recovery overhead'i ayrıca gelir. Guard, geçersiz sonuç veya recovery uyarısında suite durur ve kalan planı `final-suite-<id>.json` içine yazar. `run-final-suite.ps1` yalnız plan modu varsayılanında test başlatmaz.

S6 için Berkay/Doruk'tan güvenli ve kanıtlanabilir cache-state hazırlama/telemetri; S7 için Berkay/Berkan'dan eşdeğer kayıt/alan/limit sözleşmesi ve Protobuf serialized length, Doruk'tan zaman eşlemeli ağ sayaçları gerekir. DB kesintisi, istemci iptali, UI kabulü ve monitoring ON/OFF kampanyası bu suite'e dahil değildir.

Geçerli ve tamamlanmış run klasörlerini raporlayın; bunlar resmi ve pilot profillerini ayrı gruplar:

```powershell
node tests/k6/report.mjs --output-dir tests/k6/results/report tests/k6/results/<run-1> tests/k6/results/<run-2>
```

Çıktı `report.md` ve `latency-*.svg` dosyalarıdır. Rapor farklı SHA/checksum/environment koşullarını birleştirmez; başarısız, yarım, guard ile durdurulmuş, recovery uyarılı veya eksik SHA'lı run'ları karşılaştırmadan çıkarıp listeler. Hikari recovery serisi ve ilk readiness-UP gözlemi görünür; tek başına readiness-UP, Hikari'nin normale döndüğünü veya tam toparlanma süresini kanıtlamaz. Kaynak normalizasyonu en az üç zaman damgalı load örneği ve geçerli container sayaçları gerektirir; yoksa değer `—` kalır.

Doğrulama kayıtları test matrisinde QA-20..24 olarak izlenir:

- QA-20: timeout/connection status 0
- QA-21: eksik GraphQL data
- QA-22: 2xx/3xx anomalileri
- QA-23: yanlış content-type
- QA-24: bozuk özet/metadata

## İki bilgisayarlı k6 üreticisi

`run.ps1` varsayılanı `-Generator local` olarak kalır. İki makineyi kullanmak için onay kaydına `executionTopology` eklenir; biçimi `lib/execution-topology.mjs` içindeki `twoMachineTopology` ile tam eşleşmelidir. Campaign bu alana göre üreticiyi seçer ve onay dosyasını/parmak izini koşu kanıtına bağlar. Eski, topoloji alanı olmayan onaylar yalnız tek makine sayılır; bu ölçümler iki makineli sonuçlarla birleştirilmez.

Kontrolcü Merve `192.168.1.48`, Acer üreticisi `192.168.1.36` üzerindedir. Üretici kaynak kodu `%LOCALAPPDATA%\YM491\Remote-Generator-fa1416f`, worker `%LOCALAPPDATA%\YM491\remote-k6.ps1`, kalıcı uzak sonuçlar `%LOCALAPPDATA%\YM491\Remote-Runs` konumundadır. Depodaki `remote-k6.ps1` worker'ın kaynak kopyasıdır; controller SHA-256 eşleşmesini arar ve üreticide yalnız temiz, aynı Git SHA'sındaki izlenen dosyaları çalıştırır. Uzak komut isteği Base64 taşımalı PowerShell kodu, k6 argümanları ise .NET `ArgumentList` üzerinden aktarılır; shell metniyle argüman birleştirilmez.

Her uzak çalıştırmada kontrolcü ve üretici kendi kaynak eşiği/stabilite kapısını çalıştırır. Controller her beş saniyede heartbeat yeniler; 25 saniyelik heartbeat kaybı, explicit cancellation veya üretici/denetleyici kaynak stop'u gerçek uzak k6 PID'sini sonlandırır. Uzak ham JSON, summary, worker kayıtları ve üretici telemetrisi SFTP ile kopyalanır; SHA-256 değerleri, run ID ve yerel/uzak zaman sıralaması doğrulanmadan koşu geçerli olmaz. Bir stop ile tamamlanan deneme geçerli benchmark değildir.

Heartbeat watchdog testi yalnız `PROFILE=shakedown`, `VUS=1`, uzak load koşusu için açıktır; `-SimulateHeartbeatLossAfterSeconds 8` kasıtlı olarak heartbeat'i keser ve geçersiz sonuç üretmelidir. Bu testte `generator-run.json` içindeki `safetyStop.code` `controller-heartbeat-lost` olmalı; aynı runId'nin başarıyla tamamlandığını raporlamayın. Bu anahtar official kampanya tarafından kullanılmaz.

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

Diğer profiller: `low` = 50 VU, `high` = 500 VU; her ikisinde `DURATION_SECONDS` açıkça girilir. S4 için `capacity` profili `VUS` 1–200 aralığında tek sabit VU basamağı çalıştırır; her basamak ayrı `runId`/run klasörüdür. S1 de REST/GraphQL/gRPC ile, S2b yalnız GraphQL ile çalışır. `spike` için başlangıç `VUS`, toplam `DURATION_SECONDS` ve `SPIKE_STAGES='[{"seconds":...,"target":...},...]'` gerekir; toplam süre tutarsızsa kod durur. Spike profili kararlaştırılmadan sayı uydurulmaz. `s1-200`, `low`, `capacity` ve `shakedown` sıfır işlem hatası ister; high/spike yalnız işlem oluşmasını ister, doyma hataları raporda değerlendirilir. Mutlak p95 hedefi belgede yoktur, eklenmedi.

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

## 14 Aralık revizyonu • yük başlatmadan denetim

Depo kökünde PowerShell ile çalıştırın.

```powershell
npm.cmd --prefix tests/k6 test
pwsh -NoProfile -File tests/k6/run-final-suite.ps1
$dirs = (Get-ChildItem tests/k6/results/20261214-00*-load-*/summary.json).DirectoryName
if ($dirs) { node tests/k6/report.mjs --output-dir tests/k6/results/audit-14 @dirs }
```

Son komut yalnız mevcut yerel pilotları denetler. Resmî rapor için ayrı bir çıktı klasörü ve açıkça seçilmiş koşu dizinleri kullanın. report.md tabloları ve geçerli grupların SVG dosyaları yanında run-audit.json tüm koşuların durumunu gösterir. Tekrarlanan runId reddedilir. Mock, shakedown ve eksik kanıtlar karşılaştırmaya girmez. Ortam onayı ayrıca kontrol edilir.

qa_timeout_rate ölçüm içindeki HTTP 1050 veya gRPC durum 4 yanıtlarını sayar. Bağlantı kurulmadan kesilen iterasyonları ayrıca inceleyin. S10 bağlantı ölçüsünden ısınma çıkarılır. S9 wholeRunDroppedRate = dropped / (iterations + dropped), ısınma dahil tüm koşuyu kapsar. S8 için faz tablolarını kullanın. Eksik ölçü null kalır. Ham kayıtlar ve ortam bilgileri yerelde tutulur.

[330 koşuluk plan](../../docs/qa/DENEY-PLANI.md) · [Gereksinim matrisi](../../docs/qa/GEREKSINIM-IZLENEBILIRLIK-MATRISI.md) · [Kaynaklar](../../docs/qa/BENCHMARK-ARASTIRMA-VE-KAYNAKLAR.md)

## Aşamalı QA çalıştırma • 14 Aralık, ikinci revizyon

Depo kökünde Node ve pwsh kullanılır. Aşağıdaki komutlar yük üretmez. Şablon için yeni bir çıktı adı kullanın.

```powershell
pwsh -NoProfile -File tests/k6/run-final-suite.ps1
node tests/k6/campaign.mjs core all
node tests/k6/campaign.mjs recommended S10
node tests/k6/campaign.mjs full S4
node tests/k6/evidence.mjs --template tests/k6/results/blank-evidence.json
```

Üç plan için doğrudan satır sayısı 48/156/156, dış koşul sayısı 48/48/174. Plan üretiminde 96/204/330 toplamları doğrulanır. S4 etiketi 200 ve 500 VU noktalarını da seçer. S8a için S8, soak ve spike için küçük harfli etiket kullanılır. S12/S17 ek yük oluşturmaz. S8d bütünlük kontrolü S8b ve S8c denemelerinin içindedir.

- Yerel pilot için ayrı bir pwsh sürecinde local-pilots.ps1 çalışır. Cases parametresi S3, S5, S9, reuse ve fresh değerlerini, Protocols ise rest, graphql ve grpc değerlerini alır. Varsayılan her birini sırayla çalıştırır. Yalnız Windows'ta yerel 8080/8081/9090/9091 uçları ve çalışan lab-result-service için kullanın. S9 geçici 3 iterasyon/s, 1 ayrılmış ve en çok 2 VU. S10 1 VU. S3/S5 1/2 VU ve 150 ms bekleme. Hepsinde 2 s ısınma ve 10 s ölçüm. S5 her 100 işlemde 80/20 dağılımını koruyan 21 adımlı permütasyon kullanır. Kısa pencerelerde gerçek sayıları yazın.
- pilot-audit.mjs çıktı.json koşuDizini ... komutu gerçek pilotların kaynak örneklerini ve S5 dağılımını denetler. Kabul edilen pilotların da official alanı false kalır. Ayrı smoke çıktısındaki protokol eşleşmesi aynı SHA ve checksum'a ait olmalıdır.
- unit/guard-child.ps1 -K6 k6 yalıtılmış uyku betiğiyle gerçek alt süreç sonlandırmasını sınar. Ağ isteği yoktur. Düşük RAM ve paging üç, CPU dört, üretici CPU üç ardışık örnekte tetiklenir. OOM, restart ve izleme arızası bekletilmez. Toparlanma altı örnektir. Son üç örnek kararsızsa kalıcı alarm olmadığı sürece en fazla üç ek örnek alınır. Alarm halinde seri durur. Örnekleme işleminin kendisi zaman aldığı için gerçek aralık zaman damgalarından hesaplanır.
- Dış deneylerde blank-evidence içinden tek senaryoyu ayrı bir JSON dizisine alın. [Sözleşmedeki](../../docs/qa/QA-DENEY-KABULU.md) alanları gerçek kayıtlardan doldurun. `node tests/k6/evidence.mjs kayıt.json yeniDizin` tablo ve SVG üretir. Girdi eksik veya tutarsızsa rapor verilmez. Bu araç hiçbir hata enjekte etmez ve monitoring modunu değiştirmez.

### Onaylı ortamla devam etme

campaign.mjs için plan komutunun sonuna yalnız ortam kabulünden sonra ortam JSON yolu ve --execute eklenir. all ile çalıştırmaya izin verilmez. run.ps1 ortam alanlarına ek olarak qaSha, backendSha, dataset, approved, approvedBy, approvedAt, approvalRef, allowed (etiket dizisi), profileApprovals (profil başına kanıt), 200 VU ve S8 için safetyApproved ve lowerLoadEvidence, 500/spike için ayrıca highLoadApproved ve generatorCapacityEvidence gerekir. S9 için s9.rate, s9.pre ve s9.max, S8 için s8RecoveryApproval sağlanır. QA_K6 isteğe bağlı yürütülebilir dosya yoludur. Ortam imzası tüm dosyanın SHA-256 değeridir. Değişen ortam yeni kampanya sayılır. Tekrar ve gerçek sıra için JSONL satırındaki row alanı kullanılır.

Aynı dosya ve etiketle tekrar çalıştırıldığında results altındaki JSONL günlüğü taranır. verified satırları ham dosya ve özet parmak izi, ortam, kimlik, zaman aralığı ve toparlanma yeniden doğrulanarak atlanır. failed ve invalid satırları korunur. Önceki geçerli koşular yeniden yazılmaz. Bir süreç kesilirse campaign.lock ve .pending dosyaları devamı engelleyebilir. Çalışan süreç ve yarım denemenin kanıtları incelenmeden kilit kaldırılmamalıdır. Farklı ortam dosyaları arasında kayıt aktarılmaz. Kampanya tamamlandığında report.mjs seçili geçerli klasörler üzerinde otomatik çalışır.

group-* altındaki metrics.md ve grafikler koşu bazındadır. scale-* grafikleri aynı ortamda üç geçerli tekrarın medyanını kullanır. Ayrı seçimleri birleştirmek için report.mjs aracına yalnız ilgili doğrulanmış klasörleri verin. Kaynak tahminleri için ölçüm aralığının tamamı örneklerle çevrelenmelidir. Aralığı kesen iki örnek arasındaki gerçek süre en fazla 20 saniyedir. Rapor klasörünü her üretimde yenileyin.

## 15 Aralık • dağıtım ve BFF ön kontrolü

Depo kökünde `git fetch origin main` ile uzak referansı güncelleyin. `node tests/k6/verify-deployment.mjs --bff` yerelde 8081 üzerinden sürüm, readiness ve veri kimliğini, 8085 üzerinden PatientService sağlığını, 9090 üzerinden üç izleme hedefini kontrol eder. Mevcut seed 4912026, sayılar 1000/10080/100800 ve sabit SHA-256 ile full doğrulama kaydı gerekir. Bu kontrol veritabanını yeniden taramaz. Onaylı veri değişirse beklenen değer ve test gözden geçirilmelidir.

Sürüm origin/main ile eşleşirse --bff ayrıca S1 ve S2 için 8080 doğrudan REST yanıtlarını 8085 üzerinden REST, GraphQL ve gRPC ile alınan yanıtlarla karşılaştırır. BFF critical alanını isCritical ile eşler. Mesaj boyut birimini, kimlikleri, değerleri ve sıralamayı denetler. Hasta içerikleri dosyaya yazılmaz. Çıkış 2 eksik ön koşul, 0 smoke aşamasına hazır anlamına gelir. Resmî yük izni vermez. QA ve backend SHA farklı olabilir. Sürüm onayı kampanya kaydında ayrıca gereklidir.

QA smoke betiği HTTP modlarında lab.proto açmaz. grpc/all modlarında CommonProto dizini okunabilir olmalı ve konteyner ağında GRPC_URL doğru servisi göstermelidir. #64'te incelenen REST komutu üç protokolü kapsamıyor. Gerçek dağıtım değişince host üzerinden run.ps1 -Mode smoke -Protocol all ile yeniden doğrulayın.

## 15 Aralık teknik denetimi • geçerli çalışma sırası

Aşağıdaki akış eski tekil resmî yük komutlarının yerini alır. Windows üzerinde Node, Git, Docker CLI, PowerShell 7 ve k6 v2.3.0 kullanılır. PowerShell 5.1 tekil ön kontrol için test edilir. Kampanya sürücüsü pwsh gerektirir. Proje kökünde ilk iki komut yerel servisleri salt okunur sorgular. Kurulum yapmaz.

```powershell
git fetch origin main
node tests/k6/verify-deployment.mjs --template
```

Çıkış 2 ise issues alanına bakın. Bu durumda taslak yalnız teşhis içindir. Çalışan servislerde değişiklik yapmayın. Doğru sürüm hazır olduğunda komutu tekrarlayın. Yeni taslak tests/k6/results altında üretilir. Altı konteynerin Docker image ID değerleri yerel SHA-256 config digest değerleridir. Registry manifest digest ile karıştırmayın. resourceLimits içinde memory bayt, nanoCpus milyarda bir CPU birimidir. Sıfır sınırsız ayar anlamına gelebilir. Onay veren kişi gerçek cihaz, imaj, limit ve seed kanıtlarını kontrol etmelidir. Taslakta hiçbir onay otomatik verilmez. Ham ortam kayıtlarına parola veya token koymayın.

Ekip onayı geldikten sonra temiz QA dalında onaylanan dosya yolunu aşağıdaki gibi kullanın. Yetkili kayıt QA ve backend SHA, cachePolicy, protocolOrder, repetition, monitoringMode, approvedBy, approvedAt, approvalRef, equivalenceEvidence ve fullVerificationEvidence içerir. approved ve shakedownApproved açıkça true, allowed seçilen etiketlerin dizisi olmalıdır. Örnekte S2 yalnız izinliyse çalıştırılır. İkinci komut gerçek yük üretir.

```powershell
node tests/k6/campaign.mjs core all tests/k6/results/approval.json --prepare
node tests/k6/campaign.mjs core S2 tests/k6/results/approval.json --execute
```

Hazırlık aşaması altı servisi, Grafana sağlık durumunu, üç Prometheus hedefini, Hikari, JVM, CPU, bellek ve ağ serilerinin güncelliğini kontrol eder. Doğrudan REST ile BFF varyantlarını karşılaştırır, üç protokollü smoke ardından her protokolde S1 için 1 VU, 2 s ısınma, 10 s ölçüm, 250 ms bekleme kullanır. Sonuçlar yalnız hazırlık kanıtıdır. Her resmî satır öncesi ve sonrasında imaj, limit, sürüm ve restart bilgisi yeniden denetlenir. S8, 200/500 VU, spike ve soak için güvenlik kanıtı, ilgili profil izinleri ve gerekirse s8RecoveryApproval zorunludur. S9 hızı boş bırakılmıştır.

Normal hatadan sonra aynı dosya ve seçimle --execute çağrısını yineleyin. Kampanya süreci aniden kapanmışsa önce ilişkili PowerShell, Docker ve k6 işlerinin bittiğini kontrol edin. Ardından `node tests/k6/campaign.mjs core all tests/k6/results/approval.json --recover` yalnız dosya durumunu uzlaştırır. Aktif kilit sahibi veya k6 varsa durur. Kayıtsız denemeyi interrupted işaretler. SHA veya dosya uyuşmuyorsa elle inceleme gerekir. Sonucu doğrulanmış bir deneme yeniden kullanılmadan önce ham veri ve kayıt parmak izi denetlenir. Bir onay dosyası değişirse yeni kampanya başlar.

S6/S7/S11/S14/S15/S16 harici kayıtlarında ayrıca p95Ms, successfulRps ve 0–1 aralığında errorRate gerekir. S11 iki farklı traceId ile BFF p95 eksi doğrudan p95 farkını raporlar. Bu fark bağımsız serileştirme süresi değildir. İzleme çiftleri örtüşemez.

`k6 run tests/k6/unit/phase-runtime.js` yalnız bellek içi sentetik metrik üretir. Servise istek göndermez. S8'in iki ana fazını ve altı toparlanma penceresini sınar.

### External evidence integrity

Every external trial must provide an artifacts array containing
relative file paths and SHA-256 hashes. Paths are relative to the
input JSON directory. Missing, empty, modified, reused or external
files are rejected before report generation.

Use Get-FileHash -Algorithm SHA256 to calculate artifact hashes.
File integrity does not establish scientific validity. Experiment
content, approval and measurement provenance require separate review.
Synthetic fixtures are never official experiment results.

## 16 Aralık 2026 • telemetri ve kaynak tahminleri

report.mjs, uygun koşular için estimated-resources.csv, run-audit.json, report.md ve grup grafiklerini üretir. CPU core-second ve RAM MiB-second, Docker göstergelerinin ölçüm sınırlarında doğrusal ara değerleri ve trapez integraliyle tahmin edilir. Docker RX+TX bayt tahmini iki yöndeki kümülatif sayaç farklarının ilgili zaman payıdır. Her değer aynı aralıktaki başarılı işlem sayısına bölünür. Konteyner trafiği izleme, bağlantı ve protokol ek yüklerini de içerir. HTTP gövde ve Protobuf mesaj boyutunu ayrı değerlendirin.

En az üç ölçüm içi yük örneği, artan zamanlar ve normalizasyon için kesintisiz tek konteyner kimliği gerekir. Ön kontrol ve toparlanma noktaları kullanılmaz. Uçların dışında kalan zamanlar için tahmin yapılmaz. Sayaç geri giderse ağ tahmini boş kalır. Markdown'da çizgi, CSV'de boş hücre ve JSON'da null eksik kanıtı gösterir. S8 fazları topluca normalize edilmez. Ölçüm fazları 60 + 60 + 180 saniye, geçişler 10 + 1 saniyedir. Isınma hariç gözlem 311 saniyedir.

run.ps1 ilk örneği hemen ister. Normal koşularda beş saniyelik takvim ölçüm sonunu atlayacaksa, k6 hâlâ çalışıyorsa o sınırı da hedefler. Docker zamanının tahmini komutun orta anıdır. Eski kayıtlarda örnek zamanı kullanılır. Çalışan süreç erken biterse garanti yoktur. Koruma ve toparlanma eşikleri değişmedi.



## Yerel Tarayıcı Üzerinden k6 Çalıştırma

Yerel çalıştırıcı, tarayıcı demosundan bağımsız olarak gerçek k6
performans testlerinin arayüz üzerinden başlatılmasını sağlar.
Yalnızca yerel bilgisayar üzerinden erişilebilir.

### Ön Koşullar

- Node.js
- PowerShell 7
- PATH üzerinde k6
- Çalışır durumdaki Docker Desktop servisleri
- Kurulmuş frontend bağımlılıkları

### Başlatma

Proje ana dizininden birinci terminalde:

```sh
cd frontend
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

İkinci terminalde, proje ana dizininden:

```sh
node tests/k6/web-runner.mjs
```

Tarayıcıda http://127.0.0.1:5180 adresini açın ve Performans Testi
sayfasına gidin.

### Test Kuralları

- Pilot senaryosu: S1.
- Protokoller: REST, GraphQL ve gRPC.
- Sanal kullanıcı seçenekleri: 1, 5 ve 10.
- Isınma süresi: 6 saniye.
- Ölçüm süresi seçenekleri: 30, 45 ve 60 saniye.
- Pilot sonuçları resmî benchmark sonuçları değildir.
- Başarısız veya kaynak koruması tarafından durdurulan koşular geçersizdir.
- Resmî deneyler geçerli ekip onayı gerektirir.
- Yük testleri sırasında trace modu kapalı olmalıdır.
- Test kanıtları ve günlükler tests/k6/results altında saklanır.
- Yerel çalıştırıcı dış ağ erişimine açılmamalıdır.

### Trace ve İstek Kimliği Doğrulaması

docker-compose.trace-local.yml dosyası, LabResultService üzerinde
istek kimliği günlüklerinin etkinleştirilmesini sağlar.

Trace yapılandırmasını içeren backend imajı önceden derlenmelidir.
Docker servisleri çalışır durumda, grpcurl PATH üzerinde ve yük
testleri durdurulmuş olmalıdır.

Trace modu etkinleştirildikten sonra:

```sh
node tests/k6/verify-web-trace.mjs
```

Doğrulayıcı, S1 ve S2 senaryolarında REST, GraphQL ve gRPC
protokollerini hem doğrudan hem de BFF üzerinden kontrol eder.

Toplam 12 istek korelasyonu doğrulanır.

Performans deneylerinden önce trace modu kapatılmalı ve normal
backend yapılandırması geri yüklenmelidir.


### Arayüzde Veri Boyutu Ölçümleri

Protokol yanıt yükü, REST ve GraphQL için HTTP yanıt gövdesini,
gRPC için serileştirilmiş Protobuf mesajını ifade eder.

Tarayıcı HTTP transferi, Resource Timing API üzerinden ölçülen
tarayıcıya gelen HTTP aktarım boyutudur. Ölçüm bulunmadığında
tahminî bir değer gösterilmez.

Bu iki ölçüm BFF ile LabResultService arasındaki toplam ağ
trafiğinin yerine kullanılmaz. Resmî ağ karşılaştırmaları
ayrı deney ve konteyner telemetrisi üzerinden yapılır.
