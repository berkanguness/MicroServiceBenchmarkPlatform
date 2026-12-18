> 18 Aralık güncellemesi · [Son kabul matrisi ve gerçek pilotlar](FINAL-KABUL.md) önceki durum kayıtlarının önüne geçer. #61 ve #63–70 birleşti. #71 ayrı aday olarak sınandı. T09 açık. Resmî seri henüz başlamadı.

# QA doğrulama kayıtları

> **15 Aralık 2026 • Yerel çalışma kararı.** Docker Desktop ve Compose aynı bilgisayarda localhost üzerinden çalışır. Eski adres bekleme kayıtları tarihçedir. Ortam kabulü yerel kaynak, sürüm, veri ve yöntem kontrolüdür. IP veya uzak sunucu teslimi gerekmez.
>
> QA görevi, main sürümünden yerel PatientService (8085) ve LabResultService (8080, 8081, 9091) kurmak, mevcut PostgreSQL verisini korumak, Prometheus, cAdvisor ve Grafana ile doğrulamaktır. PatientService main'de hazırdır. Ekipten yalnız eksik sözleşme, özellik ve ölçüm desteği beklenir. Aynı makinedeki yük üreticisi kaynak rekabeti yaratabilir. RAM, paging, CPU ve düşen iterasyonları kaydetmeden kapasite sonucu çıkarmayın. Resmî deney izinleri geçerlidir.


## Kaynak guard'ı, final suite ve raporlama — 14 Aralık 2026

### Uygulama ve doğrulama

- `resource-guard.psm1`, tekil paging/CPU tepelerini tolere eder; eşik ancak ardışık örneklerle aşılırsa k6 sürecini durdurur. 12 denemede üç ardışık preflight-kararlı örnek bulunmazsa yük başlatılmaz. Container OOM/restart/unhealthy, readiness ve kaynak örnekleme hataları fail-closed koşullarıdır. K6 dışındaki container'lar, Hikari, Docker/WSL ve Windows ayarları değiştirilmez.
- `run.ps1` load öncesi, yükte ve yük sonrası host RAM/CPU/paging, k6 CPU/belleği, Docker stats/health, readiness ve erişilebilen Prometheus Hikari örneklerini zaman damgasıyla kaydeder. Yükte readiness sorgusu yapılmaz; guard'ın ölçülen isteklere ek trafik üretmesi önlenir. Guard yalnız k6 PID'sini durdurur ve 30 saniyeye kadar recovery penceresi alır.
- `report.mjs`, aynı workload/profil/VU/süre/ısınma/think-time/timeout/mix, QA SHA, dataset checksum'ı, environment SHA ve k6 sürümündeki run'ları gruplar; geçersiz/incomplete/safety-stopped/recovery-alert veya kanıtsız SHA içeren run'lar dışarıda tutulup listelenir. Run-level p90/p95/p99 ve başarılı RPS için tekrar medyanı, min–max, örnek SD/CV hesaplanır; n=1 değişkenlik uydurulmaz. Uygulama container'ı CPU-saniye, MiB-saniye ve ağ RX+TX değerleri yalnız en az üç geçerli zaman damgalı sayaç çifti varsa başarılı işlem başına normalize edilir.
- Recovery raporu Hikari active/pending ve ilk gözlenen readiness-UP örneğini ayrıca verir. Readiness-UP tek başına toparlanma kabulü değildir. S8 için 180 sn üst sınır, 60 sn hedefi, baseline'a göre p95/başarılı RPS sınırları, hata/Hikari/health koşulları ve 30 sn kesintisiz pencere otomatik değerlendirilir; bunlar araştırmayla gerekçelendirilmiş **ekip onayı bekleyen proje önerileridir**, onaylanmış gereksinim veya ölçüm sonucu değildir.
- `final-suite.json`/`run-final-suite.ps1` 30 sn ısınma, 120 sn ölçüm, 3 tekrar, sıfır think-time, 30 sn timeout ve tekrar başına döndürülen protokol sırasıyla **111 ardışık koşu** planlar. S1 200 VU zorunlu profildir; S2/S2b/S3/S5 50 VU; S4 için 1/5/10/25/50/100/200 VU kontrollü merdiveni, S8 için 5 VU baseline + 200 VU saturation ve protokol başına üç tekrar kullanılır. 500 VU varsayılan suite'e alınmamıştır. Guard veya geçersiz koşu suite'i durdurur; tamamlanan/yarım kalan ve kalan plan kayıt edilir. Koşu alt sınırı yaklaşık **6 saat 1 dakika 39 saniye**; başlangıç, servis toparlanması ve kontroller buna eklenir.
- `npm test --prefix tests/k6`: **36/36 geçti**. S8 faz eşiği/evaluator, fail-closed kanıt denetimi, CSV ve faz bazlı raporlamayı kapsar. İlgili Node syntax kontrolleri, PowerShell AST parser kontrolleri ve `git diff --check` temiz. Final suite plan-only çağrısı **111 koşu** gösterdi; bu test herhangi bir k6/backend yükü başlatmadı. S8 sentetik testleri gerçek backend toparlanma kanıtı değildir.

### Şu anki ortam ve koşu kararı

- Bu ortamda `k6` çalıştırılabilir dosyası bulunmadı (`Get-Command k6` sonuç vermedi); yalnız `environment.example.json` mevcut, doğrulanmış gerçek environment kaydı yok. Gereksinim gereği k6 kurulmadı ve resmi preflight/benchmark çalıştırılmadı. 14 Aralık 11:55'teki eski 1 VU koşusu yeni üç ardışık-kararlı örnek kapısından önceydi; yeni guard için doğrulama sayılmaz. Eski run'lar yeniden etiketlenmedi veya resmi sonuç gibi sunulmadı.
- 12:07:37–12:08:02 arası dört örnekte kullanılabilir RAM 1.072–1.185 MiB, `Pages/sec` 0/95/0/0, `PageReads/sec` 0/15/0/0, host CPU 5–19% (PerfOS toplam işlemci sayacı) ve readiness `UP` görüldü. Ayrı, tek bir önceki WMI okumasında `Pages/sec` 3.020, CPU `LoadPercentage` 83 görülmüştü. Bu kısa örnekler kalıcı paging/CPU doygunluğu kanıtlamaz; k6 mevcut olmadığı ve environment kaydı bulunmadığı için ölçüm başlatılmadı.
- Beş container çalışır, restart=0 ve OOM=false: LabResultService 2 CPU/1 GiB'de yaklaşık 544 MiB; PostgreSQL 1 CPU/768 MiB'de yaklaşık 87 MiB; Grafana ~59 MiB, Prometheus ~35 MiB, cAdvisor ~78 MiB. Uygulama readiness `UP`; Prometheus health ve `hikaricp_connections_pending` sorgu endpoint'i yanıt verdi. Sonuncusu yalnız sorgu başarısını doğrular, Hikari değerini veya run ile zaman eşlemesini değil. Container limitleri değiştirilmedi.
- **Bu turda gerçek benchmark veya pilot sonucu üretilmedi.** Yeni pilot için gereken k6 binary'si ve gerçek ortam kaydı mevcut değildir. Host RAM/paging serisi için veri, eski pilotların ham ölçümlerine eklenmedi; gelecekte çalıştırılacak run'lar yeni runId ve kendi raw/summary/monitor kayıtlarına sahip olmalıdır.

### Ekip bağımlılıkları ve devam kapıları

- **S6 Cold vs Warm Cache — Berkay + Doruk:** izole test DB/cache hazırlama ve cache-state'i kanıtlayan sayaç/prosedür; kullanıcı verisini silen veya sistem genelinde cache/pagefile değişikliği yapan adım yok.
- **S7 Payload Size — Berkay + Berkan + Doruk:** REST/GraphQL/gRPC için aynı kayıtlar/alanlar/limit/sayfalama, QA doğrulanabilir row-ID/checksum; gRPC Protobuf serialized length ve container RX/TX time-series. Bunlar olmadan S7 beklemede kalır; S2/S2b yerine geçmez.
- **S8:** Berkay'ın Hikari/DB incelemesi ve Doruk'un run penceresine eşlenmiş Hikari serisi ile birlikte recovery kabul eşiği gerekir. Mevcut guard ve report telemetry capture sağlar ama 200 VU havuz bulgusunu yeniden üretmez veya Hikari'yi ayarlamaz.
- **Resmi suite öncesi:** uygun k6 v2.3.0 binary'si, gerçek/doğrulanmış environment kaydı, backend QA SHA ve dataset checksum uyumu, seed/full verification, erişilebilir protokoller, ekibin resmi koşul onayı. İlk S1 200 VU protokol koşusu hata/guard/recovery kriterinde kesilirse kalan plan durur; kullanıcıya/suite kaydına başarısız koşu ve bekleyen işler görünür kalır.

## S4–S8 hazırlığı ve S5 düşük yük pilotu — 14 Aralık 2026

S4–S8 araştırma soruları, hipotezler, mevcut senaryolarla örtüşme, değişkenler, telemetri, başarı kapıları, ekip bağımlılıkları ve ekip sürümü geldiğinde tekrarlanacaklar `docs/qa/DENEY-PLANI.md` içine eklendi. Zorunlu S1 (200 VU/120 sn), S2, GraphQL-only S2b ve mevcut S3 davranışı değiştirilmedi.

### Uygulama ve test

- S4 için mevcut S1/S2 sorgularından ayrık, tek VU-basamağı koşan `PROFILE=capacity` eklendi. Resmî modda mevcut Actuator/SHA/dataset/ortam/readiness kapıları aynen çalışır; üst sınır 200 VU'dur, 500 VU gerekmez. Her VU seviyesi ayrı run/Run ID olarak karşılaştırılır.
- S5 için deterministik S1/S2 karışımı eklendi; varsayılan `S1:80,S2:20`, `S5_MIX` iki oranı pozitif tam sayı ve toplamı 100 olarak doğrular. S3'ün 50/50 davranışı değişmez. S5 oranı özet ve `--compare` anahtarına eklenir; farklı oranlar aynı grupta birleştirilemez. S2b, yalnız GraphQL olduğu için bu üç protokollü karışıma sokulmaz. S5 k6 metriklerinde sorgu türü etiketi de bulunur.
- Özet dışa aktarma testleri 200 VU sınırını, S5 karışım doğrulamasını ve iki farklı karışımın ayrı raporlanmasını sınar. `npm test --prefix tests/k6`: **19/19 geçti**. k6 v2.3.0 `inspect`, açık ortam değerleriyle HTTP ve gRPC S5 betiklerinde **2/2 geçti**; `node --check` ve `git diff --check` temiz.

### S5 1 VU pilotu

İlk S5 serisi yalnız toplam ölçümleriyle tamamlanmıştı; sorgu türü etiketleri sonradan eklendiğinden aşağıdaki ikinci, etiketli seri kanonik pilot kaydıdır. REST, GraphQL ve gRPC ayrı ayrı 5 saniye ısınma + 10 saniye ölçüm, 1 VU ve 30 saniye timeout ile çalıştı. Her seride 1 tekrar yapıldı. Ham k6 request metriklerindeki `query_type` etiketleriyle S1/S2 sayımları ve latency örnekleri ayrıştırıldı.

| Protokol | İşlem / başarı | Gözlenen S1 / S2 | Ort. / medyan | p90 (nearest-rank) | p95 / p99 | Başarılı RPS |
|---|---:|---:|---:|---:|---:|---:|
| REST | 201 / 201 | 160 / 41 (%79,60 / %20,40) | 4,73 / 3 ms | 10 ms | 12 / 15 ms | 20,1 |
| GraphQL | 150 / 150 | 118 / 32 (%78,67 / %21,33) | 7,59 / 5 ms | 17 ms | 20,55 / 28 ms | 15 |
| gRPC | 694 / 694 | 560 / 134 (%80,69 / %19,31) | 9,06 / 5 ms | 22 ms | 26 / 53 ms | 69,4 |

Tüm koşularda QA hatası ve yarım işlem sayısı 0; toplam 1.045/1.045 işlem başarılıdır. S1/S2 başına latency örnekleri de etiketli ham `qa_operation_ms` noktalarından hesaplandı: REST S1/S2 ortalaması 3,25/10,51 ms ve p95/p99 nearest-rank 4/5 ile 15/16 ms; GraphQL 4,46/19,16 ms ve 6/8 ile 28/59 ms; gRPC 4,71/27,28 ms ve 8/14 ile 53/102 ms. Sorgu türü p95/p99 nearest-rank; genel p95/p99 k6 summary yöntemidir.

Koşu başına izlenen minimum host RAM REST/GraphQL/gRPC için 1.250/996/700 MiB, örneklenmiş en yüksek host CPU %38/%45/%83, `Pages/sec` tepe değerleri 4.591/3/1.259 ve k6 host CPU tepe değerleri %19,9/%17,5/%9,9 idi. İzleme her koşuda yalnız 3–4 örnek ve recovery penceresinde 4 örnek içerdi; REST ve gRPC'deki paging tepeleri sürekli paging kanıtı değildir, fakat kaynak marjının sınırlı olduğunu gösterir. Son recovery örneklerinde readiness `UP`, en düşük RAM 1.371/899/887 MiB ve en yüksek `Pages/sec` 1.943/0/0 idi. Son ayrıca alınan host örneği yaklaşık 785 MiB kullanılabilir RAM, %31 CPU ve 0 `Pages/sec` gösterdi. OOM/restart görülmedi, beş konteyner çalışır/healthy kaldı.

Ölçümler 15 saniyelik tek pilotlardır; başarılı RPS ve gecikme değerleri protokoller arasında kıyas sonucu değildir. Doğrulanmış ortak cache/donanım koşulu ve Prometheus zaman penceresi dışa aktarımı yoktur. REST/GraphQL HTTP body ölçümleri vardır (ortalama 25.335/26.952 byte); bunlar gerçek ağ trafiği değildir. gRPC HTTP body metriği uygulanamaz ve serialized Protobuf boyutu ölçülmedi. JSON/CSV rollup'ları `tests/k6/results/pilot-s5-20261214.json/.csv` içindedir; ham run/monitor kayıtları `.gitignore` gereği yereldir. **Bunlar yalnız pilot ve ratio/işlev doğrulamasıdır; resmi benchmark veya performans sıralaması değildir.**

Kanonik etiketli run ID'leri REST `20261214-113233-739`, GraphQL `20261214-113335-639` ve gRPC `20261214-113432-606`'dır. QA runtime/test kaynak diff özeti `dfeee65523576ecce4498a61d53254c3e55bf2b939049c62449d882a11d8f6c5` SHA-256 ile rapor kapanışında kaydedildi; HEAD `1351e8f024a24283c555533984433d54762dda2e` üzerindeki ilgili QA kod diff'idir, commit değildir.

### S4/S6/S7/S8 durumu

- **S4:** Kod profili ve karşılaştırma kapısı hazır. Önceden kaydedilmiş S1 kapasite koşuları keşif girdisi olarak kullanılabilir; REST/GraphQL 200 VU koşuları başarısız olduğundan S4 kapasite stabilitesi veya resmi eğri sonucu çıkarılmaz. Yeni S4 basamak kampanyası yapılmadı.
- **S6:** Cold-cache hazırlama/kanıtı uygulama izinli QA araçlarında yok. Uygulama restart'ı cold DB/OS cache demek değildir; senaryo ekip doğrulaması gelene kadar bloklu.
- **S7:** Mevcut API sabit S1/S2 şekilleri farklı sorgu ve veri miktarı içerir; S2b GraphQL-only. Eşdeğer protokol payload boyutları ve gRPC serialized bytes üretilemiyor; backend/adapter geliştirmesi gerektirdiği için bloklu.
- **S8:** Önceki 200 VU REST/GraphQL Hikari 20/20 ve >100 bekleyen istek bulgusu korunuyor. Bu oturumda Hikari'nin zaman serisi veya kesin recovery süresi ölçülmedi; konteyner limitleri ve Hikari ayarları değiştirilmedi. S8 için Berkay ile havuz/DB, Doruk ile Prometheus zaman eşlemesi ve recovery eşiği gerekir.
- Kaynak ön kontrolünde önceki pencerede beş ardışık örnekte `Pages/sec` 5.105–9.689 görüldüğü için ilk S5 denemesi güvenlik kapısında **yük başlamadan atlandı**. Sonraki kararlı pencereler sonrasında yalnız etiketli 1 VU pilotları çalıştırıldı. Koşul içi düşük RAM ve seyrek paging tepeleri nedeniyle 5 VU'ya veya 50/100/200 VU S4/S5 koşularına geçilmedi; daha fazla yük öncesi host kaynak marjı ve örnekleme penceresi yeniden değerlendirilmelidir.

Yeni kod ve dokümantasyon henüz bu çalışma ağacında; commit/push yapılmadı. Kaydedilen kısa pilotlar `tests/k6/results/pilot-s5-20261214.json/.csv` içindedir; ham kayıtlar `.gitignore` gereği yerel kalır. Yeni senaryo ekleri resmi benchmark sonucu değildir.

## S8 metodoloji araştırması ve otomatik değerlendirme — 14 Aralık 2026

S8 recovery ölçütleri ve dayanakları, erişim tarihi, ilgili bölümler ve her eşiğin kaynakta doğrudan bulunup bulunmadığı `docs/qa/S8-METODOLOJI-VE-KAYNAKLAR.md` içinde kaydedildi. Grafana k6 resmi recovery/threshold kaynakları ve commit'e sabitlenmiş açık kaynak GitHub örnekleri incelendi. Yalnız Grafana'nın 10% response-time bandı ile 30 sn/3 dk recovery sınıfları kaynakta örneklenen sezgilerdir; bunların p95'e uyarlanması, 60 sn hedefi, 90% successful throughput, `<1%` QA error rate ve Hikari/health/restart/data eşikleri proje önerisidir, sektör standardı değildir. Öneri final S8 ölçümünden önce ekip onayı gerektirir.

- `lib/s8-recovery.mjs`, warm-up, baseline, ramp-up, saturation, ramp-down ve altı 30 sn recovery penceresini ayırır. Baseline 5 VU/60 sn; saturation 200 VU/60 sn; recovery en çok 180 sn olarak konfigüre edilir. Recovery saati ramp-down tamamlanıp yük baseline değerine indiğinde başlar.
- Otomatik değerlendirme her 30 sn penceresinde same-protocol baseline'a göre p95 ≤ +10%, successful RPS ≥ %90, QA error rate `<1%`, zero data-integrity errors; Hikari pending 0 ve timeout counter deltası 0; readiness UP, restart/OOM yok ve en az 30 sn'lik telemetry kapsaması ister. Saturation hataları recovery oranına dahil edilmez. İlk tam geçen pencerenin sonu recovery süresidir; hedef ≤60 sn, kabul üst sınırı ≤180 sn.
- Host/k6 güvenlik nedeniyle kesilen run `invalid-experiment`; backend/container kararsızlığı `failed`; gerekli telemetry veya run kanıtı eksikse `not-verified`. Doğrulama mekanizması başarısız/incomplete k6 summary veya exit code'u da başarı saymaz. Üç ayrı protokol tekrarının campaign validator'ı farklı run ID gerektirir.
- S8 final suite'e protokol başına üç tekrar olarak eklendi. Önceki 102 plana 9 koşu eklendi: **111 koşu**, S8 koşu alt süresi ~55 dk 39 sn ve toplam plan alt sınırı ~6 sa 1 dk 39 sn; setup, kaynak toparlanması ve kontroller dahil değildir. 500 VU suite'te zorunlu değildir.
- Doğrulama: `npm test --prefix tests/k6` **34/34 geçti**; S8 fail-closed ve kampanya testleri dahil. Node syntax kontrolleri, PowerShell AST parser ve `git diff --check` temiz. Final-suite plan-only çıktısı **111** koşu verdi. `environment.example.json` ile `-Execute` denemesi eksik tarihli S8 ekip onayında durdu; k6/backend yükü başlatılmadı.
- Bu çalışma güncellemesi sırasında canlı backend S8 koşusu yapılmadı ve ölçüm sonucu eklenmedi. Kriterlerin uygulanabilirliği kaynak/recovery pencereli otomatik testlerle doğrulanır; gerçek Prometheus Hikari, readiness ve container zaman serileri olmadan run `not-verified` kalır. Ekip imzalı `s8RecoveryApproval` ile ortam kaydı ve k6 v2.3.0 bulunan doğrulanmış çalışma ortamı resmi koşu önkoşullarıdır.

## Kapasite pilotları ve 200 VU backend bulgusu — 14 Aralık 2026

Bu kayıt, yerel Docker ortamında yapılan kısa kapasite pilotlarını özetler. Bütün koşular `shakedown` profiliyle 5 saniye ısınma + 10 saniye ölçüm ve tek tekrardır; **resmî benchmark değildir** ve onaylı 30 saniye ısınma / 120 saniye ölçüm / üç tekrar yönteminin yerine geçmez.

### Sonuçlar

1, 5, 10 ve 50 VU seviyelerinde REST, GraphQL ve gRPC ayrı ayrı çalıştırıldı: 12 pilotta toplam **39.491 işlem başarılı**, QA hatası ve yarım kalan işlem yok. 200 VU’da protokol başına tek pilot çalıştırıldı:

| Protokol | İşlem | Başarılı / hatalı | Ort. / medyan | p95 / p99 | Başarılı RPS |
|---|---:|---:|---:|---:|---:|
| REST | 4.492 | 4.488 / 4 | 396 / 296 ms | 1.018 / 1.486 ms | 448,8 |
| GraphQL | 1.952 | 1.937 / 15 | 1.082 / 785 ms | 2.867 / 4.959 ms | 193,7 |
| gRPC | 6.590 | 6.590 / 0 | 302 / 289 ms | 616 / 785 ms | 659 |

Tüm 15 pilot birlikte **52.525 ölçülen işlem, 52.506 başarı, 19 hata ve 0 yarım kalan işlem** içerir. Ham HTTP sayaçları ısınmayı da kapsar: REST'te ham çıktıda görülen beş HTTP 503'ün biri ısınma penceresindedir; QA ölçüm penceresindeki dört hata ayrı sayılmıştır. GraphQL HTTP 200 yanıtlarındaki `errors` alanını hata sayar.

REST ve GraphQL'deki 200 VU hataları backend günlükleriyle PostgreSQL bağlantı havuzu baskısına bağlandı: Hikari havuzu 20 bağlantının tamamını kullanıyor, bağlantı alma yaklaşık 2 saniye sonra zaman aşımına uğruyor ve bekleyen istek sayısı 100'ü aşıyordu. REST ölçüm penceresindeki dört HTTP 503, JSON olmayan hata içeriği nedeniyle QA hata etiketinde `incorrect_content_type` görünür; asıl durum HTTP 503 ve bağlantı havuzu tükenmesidir. GraphQL'de 15 işlem HTTP 200 olsa da `UNAVAILABLE` hataları içerir. gRPC'nin tek kısa 200 VU koşusu 6.590/6.590 başarılıdır. Bu tek ve kısa koşular protokoller arasında performans sıralaması çıkarmaya yetmez.

### Kaynaklar ve karar

200 VU REST/GraphQL/gRPC koşularında en düşük host kullanılabilir RAM sırasıyla 822/1.021/687 MiB; host CPU tepe örnekleri %93/%82/%79 ve `Pages/sec` tepe örnekleri 167/1.632/179 oldu. Seyrek k6 örneklerinde yük üreticisi CPU'su host kapasitesinin en çok %42/%24/%15'iydi; yük üreticisi darboğazı gözlenmedi, ancak örnek sayısı kesin dışlama için sınırlıdır. Servis ve PostgreSQL CPU kullanımı REST/GraphQL sırasında yükseldi. Host CPU için sürekli %95 üzeri durum, OOM veya konteyner restart'ı gözlenmedi.

gRPC koşusu sonrası 30 saniyelik toparlanma penceresinde kullanılabilir RAM 897–1.012 MiB, CPU en çok %57 ve `Pages/sec` en çok 26 oldu; son kontrolde readiness UP, kullanılabilir RAM 1.019 MiB ve paging sıfırdı. Beş konteyner sağlıklı/çalışır durumdaydı; OOM ve restart yoktu. Kaynak limitleri değiştirilmedi: LabResultService 2 CPU / 1 GiB, PostgreSQL 1 CPU / 768 MiB, izleme konteynerlerinin her biri 0,5 CPU / 512 MiB. İşlemci sıcaklığı okunabilir bir sensör üzerinden doğrulanamadı.

REST ve GraphQL'de hata görüldüğü için 200 VU seviyesi tüm protokoller açısından kararlı kabul edilmedi; **500 VU'ya geçilmedi**. Bu, daha yüksek yük seviyelerinin güvenli veya başarılı olduğu anlamına gelmez.

### Kayıtlar, doğruluk sınırları ve kalan işler

- Toplu makinece okunur sonuçlar `tests/k6/results/pilot-capacity-20261214.json` ve `.csv` dosyalarındadır. Her koşunun `raw.json`, `summary.json`, `run.json` ve mevcut host/container örnekleri kendi tarihli sonuç klasöründe korunur. İlgili 200 VU backend hata satırları `pilot-200vu-backend-diagnostics.log` dosyasındadır.
- `tests/k6/.gitignore` altındaki `results/` kuralı ham sonuç klasörlerinin tamamını dışlar. 15 `raw.json` dosyası toplam 286,56 MiB, en büyüğü 41,06 MiB olduğu için Git'e eklenmedi; bunlar yerel ve ignore kapsamındadır. Yalnızca 27 KiB JSON ve 5,33 KiB CSV toplu sonuçları yayımlandı. Ham k6 çıktıları metrik/zaman etiketi içerir, yanıt gövdesi içermez. Ham JSON'larda e-posta, Bearer token, JWT ve `tcNo` alan/değer örüntüsü taraması eşleşme bulmadı; bu tarama diğer olası hassas biçimler için tam güvence değildir.
- Host ve Docker kaynak örnekleri koşu klasörlerinde saklandı. Prometheus/cAdvisor erişilebilir olsa da bu koşular için ölçüm penceresiyle eşleştirilmiş ağ/CPU/RAM telemetrisi dışa aktarılmadı; k6 taşıma baytları gerçek toplam ağ trafiği olarak yorumlanmamalıdır. P90 özeti üretilmedi.
- Koşul kodunun bulunduğu QA dalı `0ffbd751342a4f0b05ab42ae9bb848a8f5b988cb`, çalışan backend build SHA'sı `520fd2d9ba83c45ba9e3cacbd9f9c99b12b6f090` idi; birbirleriyle eşleşmiyor. Koşu metadata'sında ortam kaydı SHA-256 alanı null. Resmî runner'ın sürüm/ortam kapıları nedeniyle resmî benchmark başlatılmadı.
- **Bekleyen QA:** eşleşen QA/backend SHA ve doğrulanmış ortam kaydı; ekipçe onaylı protokol sırası/cache/tekrar koşulları; 50/200/500 VU resmî koşuları; S1 200 VU/120 saniye üç tekrar; S2, GraphQL-only S2b ve varsa S3; spike; Prometheus/cAdvisor verisinin k6 pencerelerine eşlenmesi; izleme açık/kapalı %3 ek yük değerlendirmesi; DB kesintisi, istemci iptali ve toparlanma; frontend protokol/benchmark akışı; sonuç grafikleri, son kabul ve final raporu/sunum kanıtları.
- **Ekip bağımlılıkları:** Berkay — 200 VU Hikari/DB havuz tükenmesinin incelenmesi ve REST/GraphQL; Berkan — gRPC sözleşmesi ve eşdeğer iş yükü; Doruk — ortak ortam, limitler ve zaman eşlemeli telemetri; Aylin — frontend kabul akışı. Yeni resmî ölçüm, bu bulgular ve ekipçe kesinleştirilecek koşullar ele alınmadan başlatılmamalıdır.

## Docker ve QA kodu denetimi — 13 Aralık 2026

Bu ek, 9 Aralık kaydından sonra aynı proje verisiyle çalışan `doruk-qa` Compose ortamında yapılan doğrulamaları kaydeder. Eski kayıt tarihsel olarak korunmuştur; buradaki başarılı fonksiyonel kontroller de performans benchmark'ı değildir.

### Ortam ve backend kanıtı

- Çalışan Compose projesi `ym491local`; tanımlar `.codex/worktrees/ym491-20261209/doruk-qa/docker-compose.yml` ve `docker-compose.override.yml` içindedir. Ekip altyapısı değiştirilmedi.
- `lab-result-service`, `lab-postgres`, `lab-prometheus`, `lab-grafana`, `lab-cadvisor` çalışıyor. Uygulama, PostgreSQL ve cAdvisor `healthy`; servis ve PostgreSQL konteynerlerinde OOM veya restart gözlenmedi.
- Docker Desktop 4.102.0, Engine 29.10.1, Compose 5.8.1, WSL2 v2; container Java 21.0.13.1 ve PostgreSQL 17.12. Uygulamanın build SHA'sı `520fd2d9ba83c45ba9e3cacbd9f9c99b12b6f090`; image ID `sha256:666261b63c906c5d36d4cfb3fa24d1cd7aa25c23253b73a6ac4f04ad5e82b385`.
- `bench,seed` profilleri ve `full` dataset doğrulaması görüldü. DB sayıları: 1.000 patient, 10.080 lab_report, 100.800 lab_test_item. Actuator dataset checksum ve DB checksum eşleşti: `a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d`.
- Prometheus scrape targets `cadvisor`, `lab-result-service`, `prometheus` UP; cAdvisor CPU/RAM ve container network RX/TX sayaçları, ayrıca JVM memory ve Hikari metrik sorguları veri döndürdü. Network series `ym491local` Compose projesi ve `lab-result-service` etiketiyle uygulamaya eşlendi. Grafana 11.3.0 `/api/health` OK; Prometheus datasource health ayrıca `OK` ve “Successfully queried the Prometheus API” verdi. Bunlar mevcut konteyner sayaçları/telemetrisidir, benchmark penceresine eşlenmiş sonuç değildir.
- Docker imaj/servis sağlık ve readiness kontrolleri geçti. `tests/k6/results/20261213-225221-197-smoke-all/` kaydında canlı backend smoke **44/44 check, 0 fail, exit 0**. Bu fonksiyonel/sözleşme smoke'udur.
- Önceki kısa S1/S2/S2b/S3 protokol varyantlarının k6 shakedown kaydı **129/129 başarılı işlem** ve tamamlanmamış işlem olmadığını gösterir; 5 saniyelik ölçüm pencereleri nedeniyle bunlar yalnız pilot/teknik shakedown'dır. Smoke ve shakedown çıktıları önceki QA worktree'sindeki `tests/k6/results` altında tutulur; mock/unit, smoke, shakedown ve benchmark ayrı kanıt sınıflarıdır.
- Test envanteri: 4 farklı mantıksal iş yükü (S1, S2, GraphQL-only S2b, isteğe bağlı S3); 10 protokol/iş yükü execution varyantı (S1×3, S2×3, S2b×1, S3×3). Bunlar 10 ayrı araştırma sorusu değildir. QA-01..24 test matrisi satırları da execution veya assertion adediyle karıştırılmamalıdır.

### QA audit düzeltmeleri

| Önem | Bulgu ve düzeltme |
|---|---|
| Medium | Content-Type alt dize araması `application/jsonp` ve `text/plain; application/json` gibi geçersiz tipleri kabul edebilirdi. `contract.mjs` artık parametre öncesi media type'ı tam eşitlikle kontrol ediyor; regresyonlar eklendi. |
| Medium | Şema v2 özeti zorunlu yük profili parametrelerini yeterince doğrulamıyordu; `s1-200` için 200 VU/120 saniye, low/high VU, warmup, think-time, timeout ve spike stage toplamı kapıları eklendi. |
| Medium | HTTP body-byte metriği sayısal ve protokole uygun değilse özet geçebiliyordu; HTTP başarılı run'larında metriği zorunlu/tutarlı, gRPC'de anahtarın hiç bulunmaması zorunlu kılındı. |
| Low | Aynı `runId` karşılaştırmada iki kez verildiğinde tekrar sayısını şişirebilirdi; yinelenen ID artık reddediliyor. |

`npm test --prefix tests/k6`: **17/17 başarılı** (15 Node kontrolü ve 2 Windows PowerShell wrapper regresyonu); k6 v2.3.0 ile `smoke.js`, `load.js`, `load-grpc.js` static inspect ve PowerShell parser/`git diff --check` de geçti. Bu testler QA kodu/sentetik fixture doğrulamasıdır; canlı endpoint erişimini veya performansı ölçmez. Değişen dosyalar yalnız QA kodu ve ilgili dokümantasyondur.

### Benchmark için kalan güvenlik kapısı

Host'ta son kontrolde 7.84 GiB fiziksel RAM'in yalnız **0.67 GiB**'ı boştu; Compose servisleri de bellek kullanıyordu. Bu nedenle bu oturumda 50/200/500 VU veya uzun soak koşusu başlatılmadı. CPU sıcaklığı Windows'tan okunabilir değildi. Önceki shakedown kayıtlarıyla bu karar çelişmez; bu oturumda yeni bir performans sonucu üretilmedi. Resmî tekrarlar için onaylı ve değişmez ortam kaydı, test sırası/tekrar politikası ve ekipçe ayrılmış kaynaklar hâlâ gereklidir.

Azra'nın bağımsız işi: test kodu denetimi, k6 script/static checks, backend smoke/equivalence, kontrollü pilot, sonuç analizi ve raporlama. Ekip bağımlılıkları: Doruk — ortak Compose, resource limits, metric mapping, Grafana/Prometheus; Berkay — DB/data/REST/GraphQL; Berkan — gRPC/BFF/proto sözleşmesi; Aylin — UI akışı. UI benchmark başlatma ve izleme açık/kapalı %3 karşılaştırması da ekip entegrasyonu ve onayı bekler.

## 9 Aralık 2026 güncel inceleme

Bu bölüm bu oturumda yeniden doğrulanan durumu gösterir. Aşağıdaki eski tarihli kayıtlar tarihsel kanıttır. Gerçek backend smoke, eşdeğerlik, shakedown veya resmi yük testi yapılmadı; performans ölçümü üretilmedi.

### Depo ve mevcut PR

- GitHub main: `5edef0c92ae4dbfe9fb0fdbf833a5f9545f56195`, son commit 30 Kasım 2026. 1–9 Aralık aralığında main'e yeni commit yok.
- QA [PR #61](https://github.com/berkanguness/MicroServiceBenchmarkPlatform/pull/61): açık, remote head `678bfb6dc469d84de2c2ca132262aee6b643fdbe`; main'i içeriyor, dört QA commit'i ileride. GitHub `mergeable=true`, `mergeable_state=blocked` bildiriyor. Çakışma yok; birleşme engelinin politika nedeni bu incelemede doğrulanmadı.
- QA head için check-run ve commit status kaydı yok. Tek review, Copilot'un kota nedeniyle inceleyemediğini bildiren yorum; başarılı kod incelemesi değildir.
- Main'de #53 BFF/proto, #54 gRPC adaptörü, #55 gRPC executor ve #56 frontend birleşmiş. #60 gRPC entegrasyon eşdeğerlik kanıtı, #57 izleme sıkılaştırma, #58 uygulama Compose entegrasyonu ve #59 env örneği açık.
- #58'in tabanı main değil, #57'nin dalı `doruk/izleme-sikilastirma`. Doruk'un yerel çalıştırma beyanları var; bunlar Azra tarafından canlı olarak yeniden doğrulanmadı.
- Yeni düzeltmeler #61 head'inden açılan yerel `azra/qa-audit-20261209` dalında. Bu oturum remote PR'ı güncellemedi, push veya merge yapmadı. Backend, frontend ve altyapı dosyaları değiştirilmedi.

### QA düzeltmeleri ve doğrulama

1. Smoke'un kullandığı `PATIENT_NOT_FOUND` gRPC adı durum 5'e eşlendi. Önceden yardımcı yalnız `NOT_FOUND` adını tanıyor, doğru sunucu cevabı smoke'ta başarısız sayılıyordu. Bilinmeyen ad ve eksik durum da artık yanlışlıkla başarılı sayılamaz.
2. Ortam JSON SHA-256 hesabı doğrudan .NET ile kaydedilen dosyanın baytları üzerinden yapılıyor. İlk çalıştırmada çocuk Windows PowerShell oturumunda `Get-FileHash` bulunamadığı için 15/16 kontrol geçmişti; modül bağımlılığı kaldırıldı. DOWN regresyonu artık yalnız erken durmayı değil, gerçek readiness hata nedenini de denetliyor.
3. CSV kabul kapısı S2b için REST özetini de reddediyor; S2b yalnız GraphQL. REST/gRPC red ve GraphQL kabul regresyonları eklendi.

| Bu oturumdaki kontrol | Sonuç | Sınır |
|---|---|---|
| `npm test --prefix tests/k6` | 17/17 başarılı, atlanan yok | 15 Node kontrolü + 2 Windows wrapper kontrolü; sentetik veri |
| k6 v2.3.0 `runtime-check.mjs` | 11/11 başarılı | REST/GraphQL loopback mock; gRPC backend/runtime kanıtı değil |
| S3 REST, GraphQL, gRPC script inspect | 3/3 başarılı | Betik yükleme, bağlantı veya RPC yapılmadı |
| Tüm protokollü smoke inspect | Başarılı | Betik yükleme |
| PowerShell parser ve `git diff --check` | Başarılı | Sözdizimi ve whitespace |

İlk `inspect` denemesinde shell ortamı aktarılmadığından WARMUP_SECONDS kapısı betiği durdurdu; açık `-e` parametreleriyle tekrar yükleme başarılı oldu. Mock'taki kasıtlı GraphQL hata koşularında exit 99 beklenen sonuçtur. Kesilen istek koşusunda k6 exit 0 verse de özetin eksik koşuyu işaretlediği doğrulandı.

Taşınabilir k6 arşivi resmi GitHub release asset SHA-256 değeriyle doğrulandı: `112276d495e5741c968e2bc09ea6196099c1275bd6db9ee0875d173c7148ce43`. Global kurulum yapılmadı. Mock kayıtları gitignore kapsamındaki `tests/k6/results/runtime-check/verification.json` ve yanındaki loglardadır; kayıt zamanı `2026-12-09T20:43:34.029Z`.

### Kaynaklarla karşılaştırma

Yerel proje referansları: `ym491_review_notes/YM491 Araştırma Projesi - Gereksinim Analiz Belgesi - Rev.2.txt`, `ym491_review_notes/Talimat Şablonu - Rev.2.txt`, `ym491_report_20261122/İlerleme Raporu.docx`. İlk ikisi mevcut metin kopyalarıdır; ilerleme raporunun paragraf ve tabloları DOCX içeriğinden okundu. Kaynaklar değiştirilmedi.

| Kaynak / talimat adımı | Güncel bulgu | Kalan kabul kanıtı / sorumlu |
|---|---|---|
| 1 sürüm ve ortam | Java 21 / Boot 4.1.1 repo pom'unda; gerçek image ve donanım kaydı yok | Doruk: kaynak limitleri, digest, çalışan tam SHA |
| 2 tek komutla bileşenler | Main Compose uygulama servislerini içermiyor; #58 LabResultService ve scrape ekliyor | Doruk: #57/#58 entegrasyonu; BFF/UI tüm sistem kurulumu hâlâ ayrıca gerekli |
| 3 veri bütünlüğü | Deterministik seed/verifier kodu var | Berkay: çalışan veride full verification ve checksum |
| 4 / İG-5 arayüz | Main performans ekranı localhost:8080'e iki REST yolu üzerinden ardışık 5/10/25 istek gönderiyor | Aylin + Berkan: üç protokol seçimi, payload gösterimi, VU/süre/k6 tetikleme ve sonuç akışı; mevcut ekran gereksinimin tamamı değil |
| 5 / İG-1 eşdeğerlik | Üç adaptör main'de; QA smoke hazır; #60 açık | Berkay + Berkan: ortak veriyle canlı üçlü eşdeğerlik |
| 6 / İG-2 yük profilleri | 50/500/spike QA kodu hazır | Ekip: süre, tekrar, ısınma, sıra, timeout onayı |
| 7 S1 | 200 VU / 120 sn sabit | Azra: onaylı ortamda gerçek koşu; belgedeki vital sorgusu ile uygulamadaki hasta/son tahlil farkı danışmanla netleştirilmeli |
| 8 S2/S2b | 1000 kalem ve ayrı GraphQL dar alan sorgusu hazır | Azra: gerçek doğrulama; protobuf/HTTP gövdesi/ağ baytları ayrı raporlanmalı |
| 9 / İG-3 metrikler | QA gecikme/RPS/hata kaydı hazır; CPU/RAM/ağ ölçülmedi | Azra + Doruk: aynı zaman penceresine ait telemetri |
| 10 / İG-4 izleme | #58 scrape hedefi ekliyor; uygulama/DB kaynak limitleri ve build GIT_SHA argümanı Compose'ta yok | Doruk: sınırlar ve doğru SHA ile kurulum; protokol başına izleme açık/kapalı deney, %3 ölçütünün onayı |
| 11 sonuç kayıtları | Özet v2, CSV ve koşul gruplaması hazır | Azra: gerçek ham kayıtlar, tekrarlar, grafikler ve hata analizi |
| 12 teslim | Kasım raporu gRPC/UI gelişmelerinden önceki durumu anlatıyor | Ekip: final raporunda kod ilerlemesini güncelle; ölçülmemiş sonuçları boş bırak |

Kasım raporundaki 14 kontrol tarihsel olarak korunmalı. 1 Aralık PR beyanındaki 16 kontrol ile bu oturumun 17 kontrolü farklı sürümlerdir. S3 kodlandı; S2 soak mevcut runner ile uygulanabilir; sıcak/soğuk cache hâlâ ortam kontrolü ve onay bekler. Üç ek senaryonun belirlenmesi üçünün de canlı çalıştırıldığı anlamına gelmez.

### Erişim ve başlatma kapıları

- 9 Aralık kontrolünde 127.0.0.1 üzerindeki 8080, 8081, 9091, 9090, 3000 ve 5432 portlarına TCP bağlantısı kurulamadı. Kullanıcı uzak ortam adresinin gelmediğini doğruladı. Bu sonuç ekip bilgisayarlarındaki servislerin kapalı olduğu anlamına gelmez.
- Docker ve k6 PATH üzerinde bulunmadı; mock için yalnız doğrulanan taşınabilir k6 kullanıldı. Backend/veritabanı kurulmadı ve ekip ortamı değiştirilmedi.
- #58 portları 127.0.0.1'e bağlıyor. Bir IP paylaşılması tek başına yeterli değildir; QA'nın ortam makinesinde çalışması veya ekipçe sağlanan kontrollü erişim yolu gerekir.
- #58 build args içinde GIT_SHA geçmiyor; Dockerfile varsayılanı `unknown`. Gerçek override olup olmadığı bilinmiyor. Doruk doğru build argümanını ve Actuator çıktısını sağlamalı; QA sürüm kapısı gevşetilmedi.
- Ortam kaydı tümüyle hash'lenir. Aynı tekrar grubunda aynı koşul kaydı kullanılmalı; `repetition` ve `protocolOrder` kampanya planını tanımlamalı, tek koşunun sıra numarası runId ile ayrı eşlenmeli. Dosya değişirse CSV bilinçli olarak ayrı grup üretir.
- Erişim geldiğinde sıralama: info/readiness ve veri kanıtı → tek protokol smoke → üçlü smoke/eşdeğerlik → 1 VU kısa shakedown → onaylı resmi deneyler. Full verification, SHA, kaynak limitleri ve deney onayı yoksa resmi yük başlatılmaz.

### Kalan süre ve bağımlılıklar

Azra için planlama tahmini: ortam/kanıt kontrolü 1–2 saat, canlı smoke/eşdeğerlik/shakedown 1–2 saat, kampanya yönetimi ve QA kabul kontrolleri 2–3 saat, analiz/grafikler 3–4 saat, final raporu/sunum katkısı 2–3 saat; toplam 9–14 saat, planlama payıyla yaklaşık 10–15 aktif saat (3–4 çalışma günü). Ekip beklemesi, uzun otomatik koşular ve yeni entegrasyon hataları bu tahmine dahil değildir. Cache deneyi kapsamı netleşirse ayrıca süre ayrılmalıdır.

Saf koşu süresi onaylı matristen hesaplanır. Yalnız örnek olarak 30 sn ısınma ve 3 tekrar kabul edilirse üç protokolde S1 22 dk 30 sn; 120 sn S3 22 dk 30 sn; 600 sn S2 soak 94 dk 30 sn sürer. Bunlar başlangıç/yeniden hazırlama/tekrar maliyetlerini ve diğer zorunlu profilleri içermez; onaylanmış takvim değildir.

## QA hazırlığının doğrulaması — 2 Kasım 2026

Dal: `azra/qa-http-preparation`, temel commit: `30d3cd5`. Bu kayıt QA kodunun doğrulamasıdır; backend kabul veya benchmark sonucu değildir.

## Çalıştırılan kontroller

| Kontrol | Sonuç | Kanıtın sınırı |
|---|---|---|
| Node yardımcı kod testleri | 9/9 başarılı | İçerik, hatalar, ID normalizasyonu, UTF-8, yapılandırma ve CSV kabul/red kontrolleri |
| k6 smoke, doğru sentetik cevaplar | 34/34 check; exit 0 | Proje backend'i değil, yerel mock |
| k6 kısa yük denemeleri | REST S1/S2 ve GraphQL S1/S2/S2b: sıfır hata, exit 0 | Yalnız yük betiğinin çalışma kontrolü |
| k6 smoke, HTTP 200 içinde kasıtlı GraphQL hatası | Beklenen exit 99 | Hatalı cevabın başarı sayılmadığı doğrulandı |
| k6 load, aynı GraphQL hatası | Beklenen exit 99, başarısızlık oranı 1 | İşlem başına hata sayımı doğrulandı |
| PowerShell wrapper + mock | 34 check; ham/özet/konsol/run kayıtları oluştu | Evidence mock-only, eksik actuator kaydı açık |
| Mock sonucu CSV'ye aktarma | Beklendiği gibi reddedildi | Sahte sonuç gerçek benchmark tablosuna girmiyor |
| Ölçüm sırasında yanıtı geciktirilip kesilen istek | Başlatılan/tamamlanan sayaç farkı kaydedilir; özet failed-or-incomplete olur | k6 exit 0 bile olsa wrapper ve CSV kontrolü eksik koşuyu reddeder |

Araç: Grafana k6 v2.3.0, resmî GitHub sürümünden taşınabilir Windows binary; yayımlanan SHA256 listesiyle doğrulandı. Global kurulum veya Docker değişikliği yapılmadı. Yerel mock işlem sonunda kapatıldı.

Ham öz kontrol kayıtları (gitignore kapsamında): `tests/k6/results/runtime-check/`. Tekrar komutu: `node tests/k6/unit/runtime-check.mjs <k6-exe-yolu>`.

## Henüz doğrulanmayanlar

Gerçek REST/GraphQL uçları, seed/checksum, gRPC, Docker ortamı, gerçek protokol eşdeğerliği, 50/200/500 kullanıcı kapasitesi, CPU/RAM/ağ ve %3 izleme ek yükü, UI ve runner API. Hazırlanan koda sahip olmak bu gereksinimlerin sağlandığı anlamına gelmez.

## Sonraki QA aşaması — ön kontrol ve özet kapısı

Node birimleri QA-20..24 kontrollerini sentetik olarak kapsar: timeout/bağlantı (status 0), eksik GraphQL data, HTTP 2xx/3xx anomalisi, yanlış content-type ve bozuk summary/metadata. Bunlar gerçek servis veya benchmark kanıtı değildir.

Resmî yük koşusu, çalıştırılmadan önce Actuator metadata, aktif Git SHA, 64 karakterlik dataset checksum, mutlak base/management URL'leri, ortam kaydı, readiness ve seçilen HTTP protokolünün gerçek contract gövdesini kontrol eder. REST JSON'ı; GraphQL errors, null root ve S1 patient3 şekli mevcut sözleşme tanımlarıyla doğrulanır. Wrapper mock evidence veya metadata eksikliğiyle resmî çalışma açmaz.

CSV dönüştürücüsü yalnız `schemaVersion=1`, backend evidence, official config, completed, threshold başarı, sıfır incomplete işlem, tutarlı sayaçlar ve geçerli metrikleri kabul eder. Smoke, mock, shakedown, failed veya incomplete özetleri reddeder.

Tekrar doğrulama komutları:

```powershell
npm test --prefix tests/k6
node tests/k6/unit/runtime-check.mjs <k6-exe-yolu>
```

`runtime-check.mjs` yalnız loopback mock kullanır; gerçek backend çalıştırması değildir.

## İlk gerçek koşu

Güncel işlem sırası yerel Compose kontrolü, sürüm ve veri doğrulaması, ardından izinli smoke ve eşdeğerlik testleridir.


## 21 Kasım ön kontrol düzeltmesi

GraphQL ön kontrolü yalnız id seçerken tam S1 doğrulaması yaptığı için geçerli cevapları reddediyordu. Sorgu artık preflight.mjs --graphql-body üzerinden ortak queries.S1 kullanır. Yeni preflight-runner.test.mjs gerçek Windows PowerShell 5.1 çalıştırıcısını loopback sunucusuyla sınar; UP durumunda tam sorgu geçer, DOWN durumunda API/k6 aşamasına geçilmez. k6 yerine bilinçli duran bir test komutu kullanılır; bu test performans üretmez.

Öneri ve toplantı dosyaları, ekip onayı veya gerçek benchmark sonucu sayılmaz.

21 Kasım doğrulaması: 14/14 Node testi geçti (12 birim kontrolü + 2 Windows wrapper regresyonu). PowerShell sözdizimi ve git diff --check temiz. Gerçek backend veya k6 benchmark çalıştırılmadı.

## 14 Aralık 2026 • QA revizyonu ve yerel kanıt

- Başlangıç QA 2b54e07549efb768b00453430ba0deecc9efbb51, main 5edef0c92ae4dbfe9fb0fdbf833a5f9545f56195. Readiness UP. Servisin bildirdiği SHA 520fd2d9ba83c45ba9e3cacbd9f9c99b12b6f090. Bu sürümün hedef sürümle eşleştiği doğrulanmadı.
- Seed 4912026, 1000 hasta / 10080 rapor / 100800 kalem, checksum a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d. Prometheus, cAdvisor, lab-result-service hedefleri UP.
- Yerel tests/k6/results/20261214-135147-485-smoke-all üç protokolde 44/44 kontrol. Bu sonuç sorgu sözleşmesinin tüm alanlarını veya kapasiteyi tek başına doğrulamaz.
- Eski 15 S1 pilotunun 20261214-00*-load-*/summary.json kayıtlarında 52525 deneme, 52506 başarı. 200 VU REST 4/4492 HTTP 503, GraphQL 15/1952 HTTP 200 içinde UNAVAILABLE, gRPC 6590/6590 başarılı. Hikari baskısı gözlendi. Kısa pilotlardan üstünlük çıkarılamaz. Yeni rapor denetimi 15 kaydın tamamını dışladı, 0 karşılaştırma grubu.
- Son regresyon npm 41/41, REST ve GraphQL mock 11/11 (beklenen hata ve kesinti dahil), PowerShell ayrıştırma ve JS sözdizimi geçti. k6 v2.3.0 inspect S9 ve S10 fresh/reuse üç protokolde 9/9. Plan-only 156 + 174 = 330. [Süre hesabı ve kabul koşulları](DENEY-PLANI.md).
- Ortam onayı, veri eşdeğerliği ve düşük basamaklarda güvenlik teyidi olmadan resmî koşu yok. Sürekli CPU, RAM veya paging baskısı, OOM, yeniden başlama ya da k6 darboğazında durdur, kayıtları sakla ve koşuyu geçersiz işaretle. 500 VU, spike, soak, hata enjeksiyonu ve ON/OFF başlatılmadı. Kaynak limitleri ve havuz ayarları değiştirilmedi.

## 15 Aralık 2026 • 14–15 Aralık yerel pilot denetimi

Kaynaklar yerel run.json, summary.json, raw.json ve resource-monitor.json kayıtlarıdır. Backend 520fd2d9ba83c45ba9e3cacbd9f9c99b12b6f090, seed 4912026 ve önceki checksum değişmedi. 2 s ısınma ve 10 s ölçüm uygulandı. S3 bir, S5 iki, S10 bir VU. S9 yalnız pilot için saniyede 3 başlangıç, 1 ayrılmış ve en çok 2 VU. S10 reuse ve fresh aynı cihazda ayrı koşuldu. QA araçları geliştirilirken yapılan bu denemeler farklı günleri ve kod revizyonlarını içerir.

|Koşu|İş|Protokol|Başarı/toplam|p95 ms|Başarı/s|CPU %|Boş MiB|Pages/s|Pilot kararı|
|---|---|---|---:|---:|---:|---:|---:|---:|---|
|20261214-140327-465|S9|rest|30/30|14.55|3.00|25|813|438|Geçti|
|20261214-140517-823|S9|graphql|30/30|26.20|3.00|11|745|0|unstable-recovery|
|20261214-140730-179|S3|rest|33/33|50.00|3.30|29|816|0|Geçti|
|20261214-140858-367|S5|rest|89/89|66.60|8.90|22|977|87|Geçti|
|20261214-141034-645|reuse|rest|1195/1195|8.00|119.50|66|740|82|Geçti|
|20261214-141202-097|fresh|rest|1202/1202|7.00|120.20|39|686|289|Geçti|
|20261214-141329-226|S9|grpc|30/30|17.55|3.00|8|644|49|Geçti|
|20261214-141456-561|S9|graphql|30/30|41.80|3.00|10|937|0|Geçti|
|20261214-141632-233|S3|graphql|32/32|85.00|3.20|34|893|0|Geçti|
|20261214-141759-361|S3|grpc|53/53|41.40|5.30|20|884|0|Geçti|
|20261214-141926-640|S5|graphql|94/94|30.00|9.40|16|783|61|Geçti|
|20261214-142055-288|S5|grpc|117/117|37.60|11.70|11|864|7|Geçti|
|20261214-142222-269|reuse|graphql|1323/1323|6.00|132.30|20|647|281|host-memory-low|
|20261215-150934-237|reuse|graphql|1161/1161|8.00|116.10|41|742|249|Geçti|
|20261215-151103-983|reuse|grpc|2213/2213|5.00|221.30|60|792|473|Geçti|
|20261215-151231-429|fresh|graphql|1139/1139|7.00|113.90|53|883|75|Geçti|
|20261215-151358-759|fresh|grpc|1123/1123|9.90|112.30|74|945|11548|Geçti|

15 geçerli pilotta 8541/8541. S3 118, S5 300, S9 90 ve S10 8033 başarılı işlem. S5 dağılımı S1/S2 için REST 72/17, GraphQL 76/18, gRPC 94/23. S9 GraphQL ilk koşusu kararsız toparlanma, S10 GraphQL reuse ilk koşusu üç düşük RAM örneği (584/588/597 MiB) nedeniyle dışlandı. Başarılı tekrarlar ayrı kimlikle saklandı. Rapor aracı 17 pilotu da dışladı, resmî karşılaştırma grubu sıfır.

Kaynak sütunları ölçüm sırasındaki kısa host örnekleridir. Tek örnek sürekli davranışı göstermez. gRPC fresh sırasında 11548 Pages/s görüldü. Toparlanma örnekleri 268, 3382, 255, 192, 60, 19 şeklindeydi. Kalıcı alarm oluşmadı. Bu kayıt kapasite onayı sağlamaz. Üç protokolün eşdeğerlik kanıtı eski sürümün ayrı smoke kontrolüdür.

İzole koruma testi ağ isteği göndermeyen k6 alt sürecini kullandı. Tek sentetik düşük bellek örneği tetiklemedi. Üç ardışık örnekte süreç sonlandı (PID 5636, çıkış -1). Gerçek uygulamaya kesinti uygulanmadı.

15 Aralık dağıtım kontrolünde hedef 4f497f84a0073628c7045f3d0dc920b4df55518f, çalışan 520fd2d. Readiness, üç Prometheus hedefi ve mevcut full seed kaydı geçti. Sürüm ve PatientService health geçmedi. Yeni main için 44/44 iddiası yok.

### 15 Aralık regresyonu

Node seri paket 57/57, mock 11/11. İlk 7 kontrolün ardından kaynak baskısı nedeniyle sekizinci k6 alt süreci elle durduruldu. Kararlı pencere bulamayan ilk yeniden başlatma yük üretmedi. Üç kararlı örnekten sonra yalnız kalan 4 kontrol geçti. GraphQL hata örneklerinde beklenen çıkış 99 doğrulandı. PowerShell ve JS ayrıştırma geçti. k6 inspect 15 yük ve 5 smoke profili geçti. HTTP smoke modları erişilemeyen PROTO_DIR ile de açıldı. Plan-only doğrudan 48/156/156, dış şablon 174 satır. Testler, live yeni main ve resmî kampanya kabulü sağlamaz. Sonradan görülen paging dalgalanmaları nedeniyle bu cihaz için yüksek yük izni önerilmiyor.

## 15 Aralık 2026 • ikinci denetim

QA başlangıcı a0b550c. Seri Node regresyonu 61/61 geçti. S8 fazları bellek içi k6 çalıştırmasında 8/8, k6 inspect yük 18/18 ve smoke 5/5. PowerShell 5.1 ve 7.6.9 ayrıştırma ve plan kontrolü geçti. Önceki 57/57 ve mock 11/11 tarihsel kayıttır. Mock tekrarlanmadı. 17 eski pilot rapor filtresinde 17 dışlama ve 0 resmî grup. Önceki 15 kabul edilen pilotun 8.541/8.541 işlemi korunuyor.

Main Compose altı servis tanımlıyor. Yerelde beş servis, 520fd2d ve seed 4912026 için 1.000/10.080/100.800 ve beklenen checksum bildirildi. Üç hedef, yedi seri ve Grafana erişilebilir. Sürüm, PatientService health ve konteyner kontrolleri başarısız. Eski 44/44 yeni sürümü doğrulamaz. 985 MB boş bellek ve önceki paging baskısı nedeniyle canlı yük yok. Yeni hazırlık ve kesinti kurtarma akışının onaylı ortamda uçtan uca kabulü bekliyor.

## 16 Aralık 2026 • yerel doğrulama

Backend 4f497f84a0073628c7045f3d0dc920b4df55518f, yerel k6 çalışması sırasındaki QA HEAD 07f5665e519bfb411b01de2d0d44df4b492d2677. Altı servis, gerçek PatientService, S1/S2 BFF karşılaştırmaları, üç Prometheus hedefi, yedi telemetri serisi ve Grafana geçti. PostgreSQL mevcut volume üzerinde 1000 / 10080 / 100800. Seed 4912026 ve full checksum a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d.

Smoke 44/44. S1, tek kullanıcı, 2 sn ısınma + 10 sn ölçüm. REST 37/37, GraphQL 36/36, gRPC 37/37. İlk gRPC denemesi toparlanmada art arda 1484, 6208 ve 1887 sayfa/sn nedeniyle dışlandı. Tekrarı geçti. 110/110 işlem yalnız kabul edilen kısa denemelerden gelir. Resmî grup yok. UI ayrı çalıştırıldı, [bulgular](UI-BULGULARI.md) geçerli.

## 16 Aralık 2026 • telemetri ve kaynak tahminleri

QA başlangıcı 477b5e5. 87/87 Node regresyonu, 11/11 loopback mock ve sekiz sentetik S8 fazı geçti. 48 JS/MJS dosyası ve 8 PowerShell dosyası (5.1 ve 7.6.9) sözdizimi denetiminden geçti. Düzensiz zaman aralıkları, iki sınırda kırpma, eksik uçlar, yinelenen ve ters zamanlar, 20 s sınırı, konteyner değişimi ve yön bazında sayaç sıfırlanması test edildi.

48 gerçek backend özeti resmî olmayan kayıt olarak incelendi. Raporlayıcı 48 kaydı dışladı, karşılaştırma grubu ve kaynak tahmini sayısı sıfır. Başarılı çıkış, tamamlanma, eşik geçişi, alarm yokluğu ve okunabilir yük örnekleriyle süzülen 20 kısa kaydın tamamında ilk örnek geç, son örnek erken geldi. Her birinde yalnız bir veya iki yük örneği vardı. Eski veriler değiştirilmedi. S2 GraphQL toparlanma alarmı geçersiz kalır. Yeni örnekleme zamanlaması canlı yük altında henüz doğrulanmadı.
