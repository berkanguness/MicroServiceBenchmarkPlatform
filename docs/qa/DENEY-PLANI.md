# QA deney planı — 1 Aralık 2026

> **15 Aralık 2026 • Yerel çalışma kararı.** Docker Desktop ve Compose aynı bilgisayarda localhost üzerinden çalışır. Eski adres bekleme kayıtları tarihçedir. Ortam kabulü yerel kaynak, sürüm, veri ve yöntem kontrolüdür. IP veya uzak sunucu teslimi gerekmez.
>
> QA görevi, main sürümünden yerel PatientService (8085) ve LabResultService (8080, 8081, 9091) kurmak, mevcut PostgreSQL verisini korumak, Prometheus, cAdvisor ve Grafana ile doğrulamaktır. PatientService main'de hazırdır. Ekipten yalnız eksik sözleşme, özellik ve ölçüm desteği beklenir. Aynı makinedeki yük üreticisi kaynak rekabeti yaratabilir. RAM, paging, CPU ve düşen iterasyonları kaydetmeden kapasite sonucu çıkarmayın. Resmî deney izinleri geçerlidir.


Durum: ekip görüşmesine sunulan öneri. Aşağıdaki öneri değerler onaylanmış deney koşulları değildir; backend benchmark sonucu üretilmedi. Takip: #29, #31, #32, #33.

## Sabit kapsam ve ölçüm sınırı

- Talimat Rev.2: S1 her protokol için 200 VU ve 120 saniye; ısınma dışarıda. S2 hasta 1 için 100 rapor / 1000 sonuç. S2b yalnız GraphQL testName/resultValue alanlarıyla ayrı deney.
- Backend sözleşmesi: S1 hasta 3 / son rapor 101 / 10 kalem; hasta 2 boş; 1001 bulunamadı. Seed 4912026, 1000 hasta / 10080 rapor / 100800 kalem; kampanya öncesinde full verification gerekir.
- k6 doğrudan LabResultService'i ölçer. BFF/UI zamanları ayrı tutulur. REST/GraphQL/gRPC başarı durumları ve içerik doğruluğu ortak ağaçta kontrol edilir.
- Ana gecikme `qa_operation_ms` p90/p95/p99; toplam/başarılı RPS ve hata oranı ayrı raporlanır. Isınmayı içerebilen `http_*` metrikleriyle karıştırılmaz. Her tekrarın percentilleri ayrı tutulur; tekrarlar arası medyan, min–max, örnek standart sapma, IQR ve CV yalnız n≥2 olduğunda raporlanır. Üç tekrar bu projedeki başlangıç hedefidir, yüksek güvenli istatistiksel çıkarım iddiası değildir.
- HTTP yanıt gövdesi baytı, protobuf serileştirilmiş mesaj boyutu ve ağ giriş/çıkışı farklı büyüklüklerdir. Serileştirme süresi ayrıca ölçülmeden çıkarılamaz.

## Görüşmede kesinleştirilecek öneriler

| Parametre | Öneri | Karar sahibi |
|---|---|---|
| Isınma | Her koşu öncesi 30 saniye; kararlılık gözlenmezse uzatıp tüm kollarda aynı uygula | Azra + backend |
| Tekrar | Her protokol/iş yükü/yük seviyesi için 3 tekrar | Ekip |
| Sıra | Tekrar 1 REST→GraphQL→gRPC; 2 GraphQL→gRPC→REST; 3 gRPC→REST→GraphQL | Azra |
| Düşük/yüksek süre | 50 ve 500 VU için 120 saniye ölçüm | Ekip |
| Think time | 0 saniye, bütün protokollerde aynı; kapalı VU modeli olduğu açık belirtilir | Ekip |
| İstek timeout | Başlangıç önerisi 30 saniye; 5 saniyelik DB read-inactivity süresi toplam çağrı bütçesi değildir | Berkay + Berkan + Azra |
| Spike | 50 VU başlangıç; 10 sn 50, 10 sn 500'e çıkış, 30 sn 500, 10 sn 50'ye dönüş, 60 sn 50; toplam 120 sn | Azra + Doruk |
| Cache | Her tekrar öncesi uygulamayı yeniden başlat; DB/OS cache temizlendi iddiası yok; aynı politika ve ısınma | Doruk + backend |
| Ortam | Aynı makine, image sürümleri, heap/CPU/RAM sınırları; k6 ile sunucu kaynak rekabetini kaydet | Doruk |

S1'in resmî 200/120 profili değiştirilmez. Diğer öneriler kabul edilmeden environment kaydına gerçek karar diye yazılmaz. Yük koşuları eşzamanlı değil sırayla çalıştırılır. 500 VU öncesinde düşük yükte servis sağlığı kontrol edilir; kontrolsüz kaynak tüketiminde koşu durdurulur ve başarısızlık kaydı korunur.

## Çalıştırma sırası ve giriş kapıları

1. Yerel origin/main sürümünü ve QA HEAD değerini ayrı kaydet. LabResultService tarafından bildirilen SHA, seçilen backend ile eşleşmelidir.
2. Seed ve full verification kanıtı, readiness UP ve ortam bilgisi kaydedilir. environment.example.json içindeki null alanlar tahminle doldurulmaz.
3. Önce REST smoke; GraphQL geldikçe iki protokol eşdeğerliği. gRPC adaptörü ve istemcisi hazır olunca üçlü eşdeğerlik. Boş/olmayan/geçersiz hasta kontrolleri ölçüm koşularından ayrı.
4. Kısa shakedown; benchmark tablosuna eklenmez.
5. Isınma + düşük yük + S1 200/120 + S2 + yüksek yük + ayrı spike; tekrarlar. S2b ayrı tablo.
6. runId ile ham k6 çıktısı, summary, ortam/commit, seed ve aynı zaman aralığındaki telemetri eşleştirilir.
7. Başarısız/eksik koşular başarı CSV'sine sokulmaz; doygunluk/hata bulguları ayrı tabloda korunur. p90/p95/p99 ham örnekleri tekrarlar arasında birleştirilmez; önce her run için hesaplanır, sonra aynı koşulun run-level medyanı/aralığı/standart sapması/CV'si verilir. n=1 için değişkenlik `null` kalır; sıfır olarak yazılmaz.

## İzleme ek yükü ve hata senaryoları

En az 5 rastgele sıralı açık/kapalı çift önerilir. bench/bench-nomon yanında Prometheus/cAdvisor host yükünün kapalı kolda ne olacağı Doruk ile yazılı belirlenmelidir. Aynı donanım, iş yükü ve cache politikası kullanılır.

Gecikme farkı = 100 × (p95_açık / p95_kapalı − 1). Kapasite kaybı = 100 × (başarılıRPS_kapalı − başarılıRPS_açık) / başarılıRPS_kapalı. Sıfır payda varsa oran raporlanmaz. Hangi ölçütün %3 gereksinimini temsil ettiği danışman/ekiple belirlenir. Her çift, değişkenlik ve örnek sayısı gösterilir; tek koşuyla %3 sağlandı denmez.

Ek kaynak ölçüleri, aynı ölçüm penceresindeki başarılı işlem sayısına normalize edilir: backend CPU-core-seconds/başarılı işlem; container çalışma belleği MiB-seconds/başarılı işlem; ölçülen container network RX+TX byte/başarılı işlem. Başlangıç ve bitiş sayaç farkı ile sample timestamp'leri yoksa değer `null` kalır. Toplam bellek veya Docker `NetIO` değerleri tek başına artımlı kullanım/gerçek hat trafiği diye sunulmaz. Run başına kaynak penceresi düşük örnekli ise integral/normalize ölçü güvenilir kabul edilmez.

%3 monitoring-overhead çifti için guard iki kolda da açık kalır; deneysel monitoring modu ve cAdvisor/Prometheus bileşenlerinin gerçek durumu environment kaydında eşleştirilir. En az beş rastgele sıralı ON/OFF çiftinin p95, başarılı RPS, CPU-core-seconds, bellek MiB-seconds ve ağ byte farkları ayrı hesaplanır. Her ölçütün çiftli farkı, SD/CV ve aralığı sunulur; %3 kabulünün hangi metriğe uygulandığı önceden ekipçe sabitlenmeden pass/fail verilmez. Guard'ın host/container sağlık örneklemesi ON/OFF deneyinde aynı tutulur.

## S6/S7 için ekipten gereken teknik teslimler

| Senaryo | Sahip | Gerekli backend/ortam değişikliği | QA kabul kanıtı |
|---|---|---|---|
| **S6 — Cold vs Warm Cache** | Berkay (DB/servis), Doruk (izole test ortamı/telemetri) | Kullanıcı verisini silmeyen, yalnız izole benchmark veritabanında tekrarlanabilir cold-state hazırlama/kanıtlama yolu; cache katmanı açıkça seçilmeli (PostgreSQL shared buffers, OS page cache veya uygulama cache'i birbirine karıştırılmaz). Uygun yol güvenli biçimde sağlanamıyorsa izole, ephemeral test DB/container ve sabit seed ile cold startup prosedürü tanımlanmalı. Warm kolu için deterministik priming sorguları. `pg_stat_database`/uygun Prometheus cache hit-read sayaçları ve cache state'i kanıtlayan zaman damgalı örnekler sağlanmalı. OS cache için sistem geneli `drop_caches`/sayfa dosyası değişikliği kabul edilmez. | Aynı dataset checksum'ı, protokol/sorgu, kaynak/image ve veri setiyle ayrı cold/warm kanıt dosyaları; her eşli run'ın state geçişi ve telemetry penceresi. Kanıtlanmayan cache state'iyle deney başlamaz. |
| **S7 — Payload Size** | Berkay (ortak veri/servis sözleşmesi), Berkan (REST/GraphQL/gRPC adapter ve proto) ve Doruk (network telemetry) | Üç adapter için aynı kayıtları ve aynı alan kümesini döndüren, sınırlandırılmış small/medium/large `limit`/sayfalama sözleşmesi; hasta, rapor/result filtresi ve sıralama semantiği aynı olmalı. GraphQL resolver, REST ve Protobuf istek/yanıtı aynı mantıksal payload'ı sağlamalı; test datasetinde her boyut için beklenen kimlik/satır sayısı doğrulanmalı. k6 gRPC istemcisi Protobuf serialized length'i ayrı kaydetmeli; Prometheus/cAdvisor RX/TX sayaçları pencere başı/sonu ile alınmalı. | Üç protokolde aynı row IDs/fields/count, limit ve checksum kanıtı; HTTP body bytes, serialized Protobuf bytes ve container network delta ayrı kolonlar. Payload varyantı mevcut backend'de yoksa S7 beklemede tutulur; S2 ve S2b S7 yerine geçmez. |

DB kesintisi ve istemci iptali izole ortamda backend/Doruk koordinasyonuyla, normal benchmark dışında yapılır. Beklenen hata kodu, hata süresi, bağlantı/havuz toparlanması ve sonraki başarılı istek kaydedilir. Veri silme/reset komutu QA planının parçası değildir.

## Danışman talebi: ek senaryo adayları

Bu adaylar zorunlu kabul ölçütlerinden ayrıdır. Süre, tekrar ve cache kararları onaylanmadan resmi ölçüm sayılmaz.

| Aday | Amaç ve karşılaştırma | Kod / bağımlılık | Karar |
|---|---|---|---|
| E1 — S3 karışık okuma | S1/hasta 3 ve S2/hasta 1 isteklerini global iterasyon sırasıyla 50/50 karıştırıp REST/GraphQL/gRPC'de aynı diziyi karşılaştırır; karışık API kullanımındaki toplam p95/RPS'yi inceler. | Yalnız QA kodu; yük betikleri ve sözleşme doğrulaması hazır. | İsteğe bağlı; her protokol için aynı dataset/profil/süre gerekli. |
| E2 — Uzun süreli S2 soak | 50 VU altında 10 dakika boyunca S2; amaç peak kapasite değil, hata/gecikme ile CPU/RAM telemetrisindeki zaman içi kaymayı gözlemlemek. | Mevcut `low` profili ve `DURATION_SECONDS` yeterli; canlı ortam ve telemetri Doruk/Berkay'a bağlı. | Süre ve tekrar danışman/ekiple onaylanana kadar öneri. |
| E3 — Sıcak/soğuk cache karşılaştırması | Aynı S2 yükünü tanımlanmış soğuk ve ısınmış cache koşullarında üç protokol için karşılaştırır. | QA kodu yeterli; cache durumu ve güvenli restart kuralı Doruk/Berkay tarafından sağlanmalı. | Cache kontrolü kanıtlanana kadar beklemede; DB/OS cache'in temizlendiği varsayılmaz. |
| Reddedilen — 10/100/1000 sonuç payload ölçeği | Payload boyutunun latency/RPS etkisini ölçer. | Mevcut S2 sözleşmesi sabit 100 rapor/1000 sonuç döndürüyor; limit/paging backend değişikliği ister. | Bu QA çalışmasında uygulanmayacak. |

Mevcut spike sonrasında düşük yüke dönüş aşaması zaten vardır; bu yüzden ayrı spike tekrarı ek senaryo sayılmadı. “Recovery süresi” sınıflandırması için kabul eşiği ve pencere danışmanla ayrıca tanımlanmalıdır.

## Eksik telemetri

PR #26 Docker Desktop ağ paneli tüm Docker ortamını gösteriyor; tek servis trafiği sayılmaz. Gelen ve giden ağ için hangi hedefin ölçüleceği, p95/p99/RPS panelleri ve uygulama scrape hedefi görüşmede kesinleşmelidir. CPU/RAM/ağ elde edilmediyse null/bekliyor olarak kalır.

## Genişletilmiş araştırma senaryoları — S4–S8

Bu ek mevcut zorunlu S1 (200 VU / 120 saniye), S2 (100 rapor / 1000 sonuç), yalnız GraphQL S2b, opsiyonel S3 ve mevcut spike/izleme gereksinimlerini değiştirmez. S4–S8 araştırma sorusu/deney eksenidir; uygulanabilir olmayan bir kontrol varsa o senaryo bloklu sayılır, benzer görünen farklı bir işlemle ikame edilmez.

| Senaryo | Araştırma sorusu ve test edilebilir hipotez | Mevcut senaryoyla örtüşme / eşdeğer yük | Değişkenler ve kontroller | Ölçüm, durum ve başarı kapısı |
|---|---|---|---|---|
| **S4 — Scalability** | Eşzamanlı VU arttıkça throughput nerede artmayı bırakır, gecikme/hata ve kaynaklar nasıl değişir? Hipotez: önce throughput artar, ardından servis veya DB havuz kapasitesi civarında latency/hata artışı ve throughput platosu görülür; bu hipotez henüz sonuç değildir. | Yeni bir endpoint veya S1 yerine geçen iş yükü değildir. S1 aynı hasta 3 sorgusuyla REST/GraphQL/gRPC arasında yürütülür; her VU seviyesi bağımsız koşudur. S1'in zorunlu 200 VU/120 sn ölçümü aynen korunur. S3/spike bu eğri için sonuç olarak birleştirilmez. | Bağımsız: VU seviyesi. Bağımlı: başarılı/toplam RPS, p50/p90/p95/p99, hata ve yarım işlem oranı, host/k6/container CPU/RAM, paging ve ağ baytları. Kontrollü: S1 sorgu/verisi, duration/warmup/timeout/think-time, image/dataset, host limitleri, cache politikası, telemetry ve tekrarla protokol sırası. | Kod: `PROFILE=capacity`, tek ölçüm koşusu başına `VUS` 1–200; resmi modda run.ps1'in metadata/readiness/ortam kapıları geçmelidir. Artış örneği 1→5→10→25→50→100; 200 yalnız önceki basamak kaynak/servis/QA kontrollerini geçerse. 500 zorunlu değildir ve `capacity` profilince reddedilir. Ekipçe onaylanmış durak/tekrar koşulları ve aynı pencereli telemetri olmadan keşif koşuları kapasite pilotudur, resmi kıyas değildir. |
| **S5 — Mixed Workload** | Küçük ve büyük okuma sorguları karışınca throughput/latency ve hata dağılımı nasıl değişir? Hipotez: daha ağır S2 payı toplam throughput'u düşürüp latency'yi artırır; ölçülmeden doğrulanmış sayılmaz. | Mevcut S3 de S1/S2 karışımıdır ancak sabit 50/50'dir. S5 örtüşmeyi azaltmak için varsayılan 80% S1 + 20% S2 kullanır; oran `S5_MIX` ile S1/S2 pozitif integer ağırlıkları toplamı 100 olacak şekilde seçilir. S2b (yalnız GraphQL, dar alan) karışıma eklenmez; üç protokolde eşdeğer değildir. Oran summary ve comparison grouping'de saklanır. | Bağımsız: S1/S2 oranı (önceden belirlenir, ör. 80/20; ayrı ratio set'i ayrı deney). Bağımlı: toplam ve başarılı RPS, S1/S2 başına latency/hata mümkünse etiket kırılımı, genel QA metrikleri ve kaynaklar. Kontrollü: aynı iteration planı, dataset, toplam VU/süre, protokol, cache, timeout ve kaynak. | k6 S5 seçim algoritması her 100 iteration'da deterministik oran uygular; geçerli yanıt mevcut S1/S2 sözleşmesiyle kontrol edilir. Birim test 80/20 sayımını ve geçersiz oranları doğrular. 14 Aralık'ta 1 VU × protokol, 5 sn ısınma + 10 sn ölçümden oluşan iki kısa pilot serisi yapıldı; ilk serinin etiketlenmemiş özetleri karşılaştırma için kullanılmıyor. Etiketli seride REST 160/41 (%79,60/%20,40; 201 işlem), GraphQL 118/32 (%78,67/%21,33; 150), gRPC 560/134 (%80,69/%19,31; 694) S1/S2 işlemi ölçüldü; toplam 1.045/1.045 başarılı. Run başına tek ve kısa tekrar olduğu, işlem sayısı/ortam örnekleri protokoller arasında aynı olmadığı ve telemetri penceresi seyrek olduğu için bunlar yalnız fonksiyonel/karışım doğrulama pilotudur, performans sıralaması değildir. Ayrıntılar `tests/k6/results/pilot-s5-20261214.json/.csv` altında yereldir. 80/20 sonuçları S3'ün 50/50 sonuçlarıyla aynı grup değildir. |
| **S6 — Cold vs Warm Cache** | Aynı S2 sorgusu doğrulanabilir soğuk ve sıcak cache koşullarında farklı mı? Hipotez: sıcak cache latency'yi düşürebilir; DB/OS page cache etkisi ayrıştırılmadığı sürece sebep atfedilmez. | Aynı S2 verisi/sorgusu REST, GraphQL ve gRPC'de kullanılır; S2b bu sorgunun yerine geçmez. Her protokol ve cache hali ayrı koşulur, eşit pair ve sıra/randomization planı saklanır. | Bağımsız: kanıtla doğrulanan cache state. Bağımlı: p95/p99, başarılı RPS, hata, host kaynakları ve ölçülebilen ağ/DB sayaçları. Kontrollü: dataset, restart ve cache hazırlama prosedürü, warmup, sıra, host, kaynak limitleri, protokol/süre/tekrar. | **Bloklu:** mevcut QA erişimi OS/DB cache'i güvenle flush edemez; uygulamayı yeniden başlatmak DB/OS cache'ini soğuk yaptığına kanıt değildir. Berkay/Doruk doğrulanabilir, güvenli cache hazırlama ve cache-state kanıtı sağlamadan cold-vs-warm sonuç üretilmez. Ortam kaydındaki `cachePolicy` gerçek prosedürü ve kanıtı tarif etmelidir; “cold” varsayımı kabul edilmez. |
| **S7 — Payload Size** | Aynı mantıksal işlemin küçük/orta/büyük yanıtı latency ve ağ tüketimini nasıl değiştirir? Hipotez: aynı sorgu semantiğinde büyüyen yanıt, aktarım ve parse maliyetini artırır; bu ölçülebilir bir tahmin, elde edilmiş bulgu değil. | Mevcut sabit sözleşmede S1 bir rapor/10 kalem, S2 100 rapor/1000 kalem döndürür; bunları payload-only etkisi diye kıyaslamak sorgu/DB iş miktarını karıştırır. S2b yalnız GraphQL'le iki alan seçtiğinden üç protokol için eşdeğer değildir. | Bağımsız olması gereken: aynı kayıt/sorgu semantiğinde payload class. Bağımlı: HTTP body bytes, ayrı ölçülüyorsa serialized Protobuf bytes, ağ giriş/çıkış, latency/RPS/hata. Kontrollü: aynı kayıtlar, alanlar/filtreler, limit/paging semantiği, bağlantı/TLS/compression ve telemetri. | **Bloklu:** REST/gRPC'nin backend sözleşmelerinde güvenli limit/paging/projection kontrolü yok ve backend kodu değiştirme yetkisi verilmedi. Mevcut HTTP body byte metriği saklanır, ancak tek başına ağ trafiği değildir; gRPC Protobuf serialized size ve gerçek ağ throughput'u toplanmıyor. Berkay/Berkan eşdeğer, read-only payload varyantları ve QA erişimi sağlamadan S7 benchmark'ı başlatılmaz. |
| **S8 — Saturation & Recovery** | Yük altında Hikari, hata oranı ve servis kaynakları hangi noktada doyar; yük kaldırılınca normal duruma dönüş ne kadar sürer? Hipotez: Hikari pending/timeout artışı REST/GraphQL hatalarıyla birlikte görülebilir; 200 VU verisi bunu destekler, fakat toparlanma süresi mevcut kayıttan hesaplanamaz. | S1/S2 aynı veri ve protokol eşdeğerliğiyle kontrollü artan basamaklarda yürütülür. S4 kapasite eğrisiyle ortak yük sonuçlarını paylaşır, fakat S8 ayrıca Hikari telemetrisi ve yük sonrası recovery window zorunlu kılar; aynı CSV metriği veya yeni S3 değildir. | Bağımsız: güvenli basamak VU ve yük-kaldırma anı. Bağımlı: Hikari active/idle/pending/max, acquire timeout/UNAVAILABLE ve HTTP/GraphQL hata oranı, p95/p99/RPS, container/host CPU-RAM-paging, readiness ve recovery zamanı. Kontrollü: Hikari/CPU/RAM limitleri (değişmeden), datasource, dataset, query mix, timeout ve recovery kabul eşiği. | **200 VU bulgusu mevcut:** REST 4/4492 ölçüm hatası (HTTP 503), GraphQL 15/1952 GraphQL errors; backend logları havuz 20/20 ve >100 bekleyen istek gösterdi. gRPC kısa koşusu 6590/6590 başarılı. Düşük yük sonrası readiness ve host recovery örnekleri vardır; Hikari'nin normale dönüş zamanı için zaman damgalı Prometheus serisi yoktur. S8'in aşağıdaki recovery kabul kriterleri öneridir ve ekip onayı bekler. Önce Berkay ile havuz/DB bulgusu incelenir; tekrar varsa güvenli basamaklar ve host/Prometheus gözlemiyle ilerlenir. Stop: OOM/restart, readiness düşmesi, sürekli yoğun paging/host doygunluğu, disk/system instability; uygulama CPU doygunluğu tek başına stop değildir. Hikari veya kaynak limitleri QA tarafından değiştirilmez. |

### S8 recovery kabul önerisi — ekip onayı bekliyor

`tests/k6/lib/s8-recovery.mjs` faz bazlı değerlendirmeyi, `tests/k6/s8-evaluate.mjs` run artefaktlarından otomatik sonucu üretir. Önerilen profil: 30 sn warm-up; 5 VU baseline 60 sn; 10 sn ramp-up; 200 VU saturation 60 sn; 1 sn ramp-down; 5 VU recovery en çok 180 sn. Recovery saati ramp-down tamamlanıp yük baseline seviyesine döndüğü anda başlar. Baseline, saturation ve recovery ayrı etiketlerle raporlanır; saturation hataları recovery hata oranına katılmaz.

| Kabul ölçütü | S8 önerisi | Kaynak dayanağı ve sınır |
|---|---|---|
| Recovery penceresi | P95 aynı protokol/iş yükü/düşük-yük baseline p95'inin en fazla %10 üstünde; başarılı RPS baseline'ın en az %90'ı; QA hata oranı `<1%`; veri bütünlüğü hatası 0. | `%10`, Grafana k6 recovery anlatımındaki baseline response-time bandından esinlenmiştir. P95 uygulaması ve throughput `%90` ile QA `<1%` eşikleri projeye özgü uyarlamalardır; Grafana bunları zorunlu standart olarak belirlemez. |
| Hikari ve servis sağlığı | Pending connections 0; recovery doğrulama aralığında yeni connection timeout 0; readiness `UP`; container restart/OOM 0. | Hikari/health eşikleri proje gereksinimine özgü ve k6/GitHub kaynaklarında verilmemiştir. Zorunlu Prometheus/readiness/container kanıtı yoksa sonuç başarılı değil `not-verified` olur. |
| Süre ve süreklilik | Hedef en geç 60 sn; maksimum 180 sn. Bütün kriterler en az 30 sn kesintisiz sağlanmalı; 5 sn telemetry örneklemesiyle her aralıkta en az 5 örnek, en az 25 sn kapsama ve en fazla 10 sn örnek aralığı aranır. | 180 sn, Grafana'nın 3 dakikalık recovery gözlem ufkuyla hizalanan proje üst sınırıdır; 60 sn proje hedefidir. Tek 30 sn iyi pencere proje kabul kuralıdır; kaynakta evrensel eşik değildir. Örnekleme yalnızca ölçüm çözünürlüğünde süreklilik kanıtlar. |
| Tekrar | REST, GraphQL ve gRPC başına 3 bağımsız koşu; her koşuda aynı protokol için kendi baseline/saturation/recovery fazları. | Üç tekrar bu çalışma için yöntem kararıdır; istatistiksel anlamlılık garantisi değildir. |
| Sınıflandırma | Kaynak guard'ı host/k6 kaynakları nedeniyle durdurursa `invalid-experiment`; backend/container kararsızlığı `failed`; eksik kaynak, readiness, QA veya Hikari telemetry `not-verified`. | Sınırlar ve değerlendirme gerekçeleri, doğrudan kaynakta bulunan eşiklerden ayrı biçimde `docs/qa/S8-METODOLOJI-VE-KAYNAKLAR.md` içinde açıklanmıştır. |

Mevcut 200 VU Hikari bulgusu S8'in gerekçesidir, recovery kanıtı değildir. Bu kriterler araştırma temelli proje önerisidir; final S8 ölçümünden önce ekipçe onaylanmalıdır. Dokümantasyon ve evaluator'ın varlığı canlı S8 benchmark'ının yapıldığı anlamına gelmez.

### Ortak metodoloji, raporlama ve kabul

- Her protokol/iş yükü tek seferde çalıştırılır; tek protocol matrix için aynı basamak/ratio/dataset/cache/warmup/duration/timeout/think-time uygulanır. Hatalı veya yarım koşu silinmez, baştan geçerliymiş gibi sunulmaz; failed raw kayıt korunur ve tekrarın yeni `runId`'si olur.
- Formal S1'in 200 VU/120 saniye koşulu ve ekipçe kabul edilen 30 saniye ısınma/üç tekrar ayarı genişletme nedeniyle değişmez. Yeni senaryolarda bu tekrar/metot ekipçe ayrıca onaylanır; aynı deney koşulundaki S5 oranı/S6 cache state/S7 payload class run metadata'sında yer alır.
- Her koşu: commit/image/dataset checksum, k6 sürümü, environment record SHA, workload parametreleri, raw JSON, `summary.json`, run ID, host/k6/container monitor sample'larıyla saklanır. Prometheus penceresi run başlangıç/bitişiyle zaman damgalanıp eşlenmeden telemetri sıfır veya “ölçüldü” diye yazılmaz.
- `run.ps1` yük başlatmadan önce üç ardışık kararlı host örneği bekler (RAM >600 MiB, `Pages/sec` <1000, host CPU <%95); 12 denemede pencere oluşmazsa koşu başlamaz. Yükte RAM ≤600 MiB veya `Pages/sec` ≥1000 için üç ardışık örnek, host CPU ≥%95 için dört, k6 CPU host toplamının ≥%70'i için üç örnek olursa yalnız o k6 PID'si durdurulur; backend/container unhealthy, OOM, restart/readiness veya monitor hatası anlık durdurma sebebidir. Tek paging/CPU örneği tek başına run'ı kesmez. Her örneğin timestamp'i, Docker stats/health ve Prometheus Hikari değerleri (varsa) `resource-monitor.json`'a yazılır; safety-stop koşusu geçersiz tutulur.
- Grafik ve karşılaştırma yalnız eşdeğer grup içinde yapılır. S1/S2 mix (S5), warm/cold state (S6), payload class (S7) veya VU basamakları (S4) birbiriyle yanlışlıkla tek grup olmaz. Protokol dağılımı, p95/p99 tekrar medyan/aralıkları, başarılı/toplam RPS, hata yüzdesi, CPU/RAM/ağ ve kaynak uyarıları ayrı sunulur. gRPC serialized size, HTTP body size ve gerçek ağ trafiği ayrı kavramlardır.
- S4/S5/S8 için QA kodu ve düşük-yük pilotları, yalnız readiness, SHA/dataset/ortam, kaynak rezervi ve mevcut sözleşme doğrulaması geçerse yürütülebilir. S6/S7 dış ekip/servis kabiliyeti olmadan kabul edilebilir deney üretmez. Mock/unit/inspect çıktıları backend performansı veya senaryo sonucu sayılmaz.

### Ekip sürümü geldiğinde tekrarlanacaklar

Eşleşen QA/backend commit'i, güncel image digest, full dataset verification/checksum, doğru ortam JSON/SHA ve Hikari/Prometheus serileri sağlandığında:

1. REST/GraphQL/gRPC smoke ve S1/S2 tam cevap eşdeğerliği; sonra onaylanmış üç tekrar S1 200 VU/120 saniye ve S2.
2. S4 seçilen her VU basamağında, kaynak toparlanması beklenerek aynı S1 iş yükü; 200 VU'da hata eşiği geçilmezse basamak artırılmaz. 500 VU yalnız ayrıca kararlaştırılır ve güvenli kaynak kanıtı varsa opsiyoneldir.
3. S5 varsayılan 80/20 (ve ekipçe seçilen diğer oranlar) için aynı oranla REST/GraphQL/gRPC koşuları ve her op türü için latency/error etiketli sonuçlar.
4. S6 tabloda belirtilen izole cold/warm prosedürü ve cache telemetry'si geldikten sonra her protokol için eşleştirilmiş koşular; cold state kanıtlanamıyorsa senaryo açıkça beklemede kalır.
5. S7 tabloda tanımlanan eşdeğer endpoint/proto/limit ve telemetry desteği sağlandıktan sonra her payload sınıfı için aynı veri/kayıt ve ayrı HTTP-body, serialized-Protobuf, network-byte ölçümü.
6. S8 için ekip onayı ve Hikari telemetry adları/labels geldikten sonra her protokolde üç bağımsız fazlı run; 30/60/10/60/1/180 sn warm-up/baseline/ramp-up/saturation/ramp-down/recovery planı. Faz bazlı p95/başarılı RPS/error, pending/timeout, readiness, restart/OOM ve data integrity kapıları `docs/qa/S8-METODOLOJI-VE-KAYNAKLAR.md` kapsamında. Mevcut 200 VU Hikari bulgusunun yeniden üretilebilirliği ayrıca raporlanır; DB kesintisi/iptal ayrı, onaylı hata-enjeksiyon ortamında.
7. Eşdeğer grupların JSON/CSV karşılaştırmaları, uncertainty/CV ve per-success resource normalizasyonları, SVG grafikler; safety-stop/failed koşular ve eksik telemetri dahil final raporu/sunum kanıtları.

### Kalan aktif iş tahmini

Tahminler tek QA geliştiricisinin aktif çalışma saatidir; ekip yanıtı, servis değişikliği ve uzun koşu beklemeleri dahil değildir.

| İş paketi | Tahmin | Belirsizlik / bağımlılık |
|---|---:|---|
| Güncel QA/backend SHA, dataset, ortam kaydı ve telemetri kapılarını tamamlamak; smoke/eşdeğerlik | 2–4 saat | Doruk/Berkay/Berkan'ın eşleşen sürüm ve kanıt sağlamasına bağlı. |
| S4 resmi basamakları ve S5 seçilmiş oran/tekrar kampanyası; zaman damgalı kaynak toplama | 4–8 saat | Basamak sayısı, protokol sırası ve tekrar sayısına bağlı; 200 VU REST/GraphQL havuz bulgusu çözümlenmeden ilerleme durabilir. |
| S8 Hikari saturation/recovery gözlemi ve analiz | 3–5 saat | Hikari Prometheus seri adları ve eşlenmiş telemetry ile S8 kabul önerisinin ekip onayı gerekir. |
| S6 cache ve S7 payload deneylerini uygulanabilir kılma | Belirsiz, ekip bağımlı | Güvenli cache kontrolü veya eşdeğer protokol API kabiliyeti olmadan tahmin/koşu verilemez. |
| S1/S2/S2b ve varsa S3, spike, monitoring-overhead; sonuç grafikleri/final kabul/rapor girdileri | 6–10 saat | Resmî tekrarlar, telemetri export'u ve final teslim kapsamı netleşince. |

S6/S7 için gerekli backend/ortam desteği hariç mevcut planın tamamı yaklaşık **15–27 aktif QA saati**; ekip beklemesi ve yeni teknik engeller buna dahil değildir.

## 14 Aralık 2026 revizyonu • geçerli kampanya hesabı

Önceki 312 koşu (156 + 156, 294 süreli, 16:22:39) S7 için yalnız 9 satır sayıyordu. Her boyutta 3 protokol × 3 tekrar gerektiğinden S7 toplam 27 satırdır. Ek 18 × 180 s = 54 dakika. S8 plan satırı artık 60 + 10 + 60 + 1 + 180 = 311 s gösterir. Rampalar takvim süresine dahildir, ölçülen fazlar 300 s tutar. Önceki toplam süre zaten rampaları içeriyordu.

|Aşama (birikimli)|Doğrudan|Koşullu|Toplam|Süreli|Süreli alt hesap|Planlama aralığı|
|---|---:|---:|---:|---:|---:|---:|
|Öncelikli çekirdek|48|48|96|78|3:54:00|6:42–9:30|
|Önerilen|156|48|204|186|10:58:39|15:35–20:11|
|Kapsamlı|156|174|330|312|17:16:39|23:59–30:41|

- Çekirdek S1 9, S2 9, S2b 3, S4 50 VU 9, 500 VU 9, spike 9. Her aşamada ON/OFF 30 ve İlerleme Raporu kaynaklı iki fault ailesi 18 dahildir. Tekrar sayıları QA tasarımıdır. Bu aşama tek başına teslim kabulü sağlamaz. Serileştirme ve boyut ölçümleri zorunlu, bağımsız S13 serisi hazırsa öne alınır (+9, 27 dk taban). UI ve kurulum kabulü koşu hesabı dışındadır.
- Önerilen ek 108 satır S3 9, S5 9, S4 kalan 45, S8 9, soak 9, S9 9, S10 18. Doğrudan satır üretilebilmesi çalıştırma izni sağlamaz.
- Tam planda ek 126 satır S6 18, S7 27, S11 18, S13 9, S14 18, S15 27, S16 9. 18 senaryo korunur. Aşamalar öncelik sırası gösterir. Kapsam daraltma kararı alınmadı.
- Süreli satır başına 30 s ısınma + 120 s ölçüm + 30 s gözlem varsayımı. Son iki aşamada ayrıca 9 × (480 s soak farkı + 191 s S8 farkı). Hazırlık ve toparlanma için süreli satır başına 1–2 dk, süresi tanımsız 18 fault için ayrı ayrı 5–10 dk bütçe ayrıldı. Bunlar tahmindir. Koşullu deneylerin gerçek süreleri, başarısız tekrarlar, bekleme ve soğuma toplamı değiştirebilir.
- S1 aynı 200 VU S4 noktasını sağlar. S12 ve S17 aynı S4/S8 ölçüm pencerelerini kullanır. S11 direct ve S14 read ancak eşleştirme, sıra, SHA, veri durumu, kaynaklar, süre ve telemetri tasarımları önceden aynıysa yeniden kullanılabilir. Şimdilik sayılardan düşülmedi. Aynı run ID ikinci bağımsız tekrar sayılamaz.

### 18 senaryo ve kabul koşulları

|ID|Eldeki kanıt|Sonraki kabul koşulu|
|---|---|---|
|S1|Özet sorgusu pilotu|Vital farkını kapat, 200 VU 120 s ölç|
|S2|Tam sorgu smoke ve önceki kısa deneme|1000 kalemde tüm alanları karşılaştır|
|S2b|Seçili alan pilotu|S2 ile ayrı GraphQL serisi|
|S3|50/50 karma kısa deneme|İşlem türü dağılımını doğrula|
|S4|1/5/10/50/200 pilot|25/100 dahil güvenli basamaklar, ardından 500|
|S5|80/20 karma 1 VU kaydı|Eşzamanlı yükte oran ve tür bazlı hata|
|S6|Bloklu|Berkay ve Doruk doğrulanabilir cold/warm durumu sağlasın|
|S7|Bloklu|Üç boyut, eşdeğer limit, proto ve ağ sayaçları|
|S8|Faz değerlendirme kodu var|Profil onayı, izole DB kesme ve iptal tatbikatı|
|S9|Inspect geçti|Ortak RPS ve VU bütçesi onayı, drop kontrolü|
|S10|Fresh/reuse inspect geçti|Bağlantı sınırlarını doğrula ve eşlenmiş koş|
|S11|Bloklu|Berkan aynı yanıtı veren direct/BFF yollarını ve izini sunsun|
|S12|Pilot havuz baskısı|S4/S8 ile zaman eşlenmiş DB, JVM ve Hikari serileri|
|S13|Bloklu|Berkay ve Berkan aynı nesneyi ağ dışında encode edip süreyi sunsun|
|S14|Salt okunur servis|İzole geçici veride eşdeğer yazma, geri alma ve doğrulama|
|S15|Bloklu|Doruk izole ağda üç gecikme düzeyini doğrulasın|
|S16|Bloklu|Berkay ve Berkan eşdeğer iç içe veri, SQL ve çağrı sayıları sağlasın|
|S17|Türetilmiş ölçü|S4/S8 CPU sayaç farkı ve başarılı işlem sayısı eşleşsin|

### 21 Aralık hedefi için sıra

14 Aralık QA regresyonu ve plan. 15 Aralık sürüm, vital kararı, veri ve ortam kabulü. 16 Aralık güvenli alt basamaklar ve S2. 17 Aralık geçerliyse 200, ardından 500 ve spike. 18 Aralık izleme çiftleri ve yetkili fault tatbikatı. 19 Aralık hazır ek deneyler ve tekrarlar. 20 Aralık analiz, UI provası ve rapor. 21 Aralık arşiv ve teslim. Kapılar açılmazsa eksik sonuçları açıkça işaretle ve kapsam kararını ekibe taşı.

Azra için kalan aktif emek tahmini 3–5 saat ortam ve sözleşme kabulü, 4–7 saat kampanya denetimi, 5–8 saat analiz, 3–5 saat rapor ve demo. Toplam 15–25 saat. Otomasyonla kısmen çakışır. Yeni adaptör geliştirme, ekip bekleme ve arıza çözümü hariçtir.

## İkinci revizyon • pilotlar ve aşamalı yürütme

Bu bölüm aynı tarihli önceki pilot durumlarını günceller. Kapsam, tekrar sayısı ve öncelikler değişmedi. 48 doğrudan çekirdek satır ve 48 dış koşul, 156 doğrudan önerilen satır ve 48 dış koşul, 156 doğrudan tam satır ve 174 dış koşul otomatik kontrol edilir. S4 ve S1 ortak koşusu yeniden kullanılabilir. ON/OFF, S8b/c ve dış sözleşme gereken senaryoları doğrudan yürütülebilir saymayın.

|Senaryo|Doğrulama ve rapor|Pilot durumu, resmî ölçüm için ek kapı|
|---|---|---|
|S1|contract, smoke, 200 VU planı ve yüzdelikler|Önceki kapasite pilotları. Vital kararı açık.|
|S2|100 × 10 kalem, kanonik eşleşme ve tüm alanlar|Smoke ve tarihsel pilot. Hedef sürümde yeniden doğrula.|
|S2b|Tam yanıttan iki alan projeksiyonu|Smoke ve tarihsel pilot. S2 GraphQL ile eşleştir.|
|S3|50/50 dönüşüm testi, pilot-audit|Üç protokolde kısa pilot. Gerçek süre ve tekrarlar bekliyor.|
|S4|Basamak planı, scale grafikleri|Önceki pilotlar. Hikari ve 500 VU güvenliği açık.|
|S5|Kısa pencere birim testi, ham query_type sayımı|2 VU üç protokolde pilot. Nihai oranı ayrıca doğrula.|
|S6|Durum denetimi ve hit/miss tablo şablonu|Yalnız mock, cache kontrolü bekliyor.|
|S7|Limit, hash ve boyut kontrolü, 27 satır|Yalnız mock, eşdeğer endpoint ve boyut sayaçları bekliyor.|
|S8|Faz testleri, dış olay ve bütünlük denetimi|Tatbikat yapılmadı. İzolasyon ve yetki gerekiyor.|
|S9|Geliş hızı, hedefe erişim ve drop kontrolü|3 iterasyon/s ile üç protokol pilotu. Final RPS ve VU bütçesi açık.|
|S10|Bağlantı modu ve sınır testleri|REST iki mod. [Son pilot kaydı](DOGRULAMA.md) diğer protokollerin durumunu gösterir.|
|S11|Trace, hop ve yanıt hash kontrolü|Yalnız mock. BFF gerekiyor.|
|S12|S4/S8 kaynakları, DB CPU/RAM ve JVM/Hikari tabloları|Hikari gözlemi var. SQL bekleme zamanları eksik.|
|S13|Girdi hash, örnek ve encode süresi denetimi|Yalnız mock. İzole serializer ölçümü gerekiyor.|
|S14|İşlem sayısı, geçici veri ve geri yükleme kontrolü|Yalnız mock. Güvenli yazma sözleşmesi gerekiyor.|
|S15|Üç gecikme düzeyi ve tolerans kontrolü|Yalnız mock. İzole ağ gerekiyor.|
|S16|İç içe yanıt, çağrı, trace ve SQL sayısı kontrolü|Yalnız mock. Ortak sorgu ve SQL izi gerekiyor.|
|S17|CPU saniyesi/başarı ve tersi, zaman kapsamı kontrolü|Yeterli zaman örneğiyle gerçek seri bekliyor.|

Tüm satırlarda resmî ölçüm bekliyor. Harici kontrollerin girdisi sahibi tarafından üretilen kanıttır. [Kabul koşulları](QA-DENEY-KABULU.md) ve [çalıştırıcı](../../tests/k6/README.md) birlikte kullanılmalıdır. Saat hesabı önceki tablodaki varsayımlara dayanır. Bu cihazdaki 10 s ölçümlü pilotlarda bile toplam gözlem ve hazırlık bir dakikayı aşabildi. Kaynak duruşları ve tekrarlar için ek süre ayırın.

## 15 Aralık • S10 ve S11

S10 REST, GraphQL ve gRPC için reuse/fresh kısa pilotlarının altısı da eski backend'de tamamlandı. gRPC fresh kodunda bağlantı kapatma fonksiyonunun eksik içe aktarımı düzeltildi. gRPC fresh sırasında tek yük örneğinde belirgin paging görüldü. Sonuçlar [pilot tablosundadır](DOGRULAMA.md). Nihai koşuda ağ ve bağlantı maliyetini ayrı inceleyin.

S11 için main'deki /api/bff/patients/{patientId}/lab yolunda protocol ve scenario açıkça gönderilir. Varsayılan senaryo S2 olduğundan S1 mutlaka belirtilir. Üç BFF adapteri için S1 ve S2 verisini doğrudan REST ile karşılaştıran ön kontrol hazır. Bu kontrol gerçekleşen çağrı sayısı ve servis içi sürenin bağımsız doğrulamasını ikame etmez. S11 ölçümüne geçmeden önce aynı iş, trace ve dış zaman sınırı belgelenir.

## 15 Aralık 2026 • ikinci denetim

Bu tablo önceki durum kayıtlarını günceller. 18 satırın her biri için hedef 4f497f8 üzerinde Azra'nın doğrulaması **yok**, resmî kabul **yok**. Yürütücü olan satırlarda dahi izin ve hazırlık kapısı kapalı. Harici satırlarda yalnız kanıt denetimi ve özet otomatik. Türetilen satırlar ek tekrar değildir.

|Senaryo|Kod ve otomasyon|Mevcut kanıt|Teslim ve ardından QA işlemi|
|---|---|---|---|
|S1|k6, üç protokol|Önceki pilot|Berkan ve ekip vital kapsamını kararlaştırsın, özeti vital yerine saymadan sözleşmeyi sınayın|
|S2|k6, tam yanıt|Eski pilot|Berkay tam seed, 100 × 10 alan ve sıra kontrolü|
|S2b|k6, GraphQL|Eski pilot|Berkay aynı veri, S2 projeksiyon eşleştirmesi|
|S3|k6, karma|Kısa pilot|Ortam, gerçekleşen iki işlem oranı|
|S4|k6, artan basamak|Eski pilot|Doruk kapasite, düşük basamaklar geçince üst sınır izni|
|S5|k6, oran|Kısa pilot|Ekip oranı, ham dağılım kontrolü|
|S6|Harici cache|Mock|Backend kontrollü sıfırlama, hit/miss doğrulaması|
|S7|Harici boyut|Mock|Berkay üç boyut, aynı içerik ve bayt ölçümü|
|S8|k6 fazları ve harici olay|Sentetik 8 faz|Doruk izolasyon ve olay kaydı, altı toparlanma penceresi|
|S9|k6, açık model|3/s pilot|Ekip hız ve VU sınırı, düşen başlangıçlar|
|S10|k6, bağlantı|Kısa pilot|Doruk bağlantı izi, yeni ve yeniden kullanılan kanalı doğrulama|
|S11|Harici BFF|Mock|Berkan BFF, farklı izler ve aynı yanıt, eşli p95 farkı|
|S12|Türetilen kaynaklar|Havuz gözlemi|Doruk ve backend SQL bekleme, JVM ve havuz zaman eşleme|
|S13|Harici encode|Mock|Berkan ve Berkay ağsız aynı nesne, süre ve bayt|
|S14|Harici yazma|Mock|Backend izole geçici yazma, geri alma sonrası hash|
|S15|Harici ağ|Mock|Doruk üç gecikme, tolerans denetimi|
|S16|Harici nested|Mock|Backend ortak sorgu, SQL ve çağrı izi|
|S17|Türetilen verim|Birim kontrolü|Doruk sayaç kapsamı, CPU saniyesi/başarı|

S4 düşük basamaktaki tüm tekrarlar önce tamamlanır. S10 ikinci tekrarda mod sırasını ters çevirir. Üç tekrarda sıra tam dengelenmez. Kaynak toparlanması ve veri başlangıcı kaydedilse bile aynı makinenin zaman etkisi kalabilir. İstek sayısı bağımsız tekrar sayısı olarak kullanılamaz.

## 16 Aralık 2026 • yerel doğrulama

Önceki 18 satırlık tablonun güncellemesi. S1 için üç kısa yük, S1 ve S2 için BFF eşdeğerliği, ortak smoke doğrulandı. S11 için bu işlevsel kanıt, eşlenmiş gecikme ölçümü sağlamaz. Diğer senaryoların kabul durumu aynı. Toplam kapsam ve tekrarlar değişmedi.

## 20 Aralık 2026 eki: iki makine kalan ölçümler

Ayrıntı: [denetim yanıtı ve teslim planı](teslim/DENETIM-YANITI-20-ARALIK.md).

- S1 ve S4 merdiveni: üç protokolde eşit 0,5 s düşünme süresi (ekip onayı 20 Aralık). 200 VU, 120 s ve ölçüm dışı ısınma korunur.
- S2 gRPC 50 VU kapalı model üretici CPU'su nedeniyle ölçülemez; S2 üç protokol karşılaştırması S9 sabit 50 istek/s ile yapılır (ekip onayı 20 Aralık).
- **S2 GraphQL 50 VU tekrarları:** S2b karşılaştırması için S2 GraphQL 50 VU düşünme 0 üç tekrar, protokol süzgeçli tek kampanyada koşulur (~12 dk). `2b1c8317` ek kanıt olarak kalır. Başarısız gRPC satırı yeniden koşulmaz.
- RPS kapasitesi revize tasarımda ölçülmez; karşılanmayan gereksinim olarak raporlanır (seçenekler belgede).
