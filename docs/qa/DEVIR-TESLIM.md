> 18 Aralık güncellemesi · [Son kabul matrisi ve gerçek pilotlar](FINAL-KABUL.md) önceki durum kayıtlarının önüne geçer. #61 ve #63–70 birleşti. #71 ayrı aday olarak sınandı. T09 açık. Resmî seri henüz başlamadı.

# QA çalışma devri

> **15 Aralık 2026 • Yerel çalışma kararı.** Docker Desktop ve Compose aynı bilgisayarda localhost üzerinden çalışır. Eski adres bekleme kayıtları tarihçedir. Ortam kabulü yerel kaynak, sürüm, veri ve yöntem kontrolüdür. IP veya uzak sunucu teslimi gerekmez.
>
> QA görevi, main sürümünden yerel PatientService (8085) ve LabResultService (8080, 8081, 9091) kurmak, mevcut PostgreSQL verisini korumak, Prometheus, cAdvisor ve Grafana ile doğrulamaktır. PatientService main'de hazırdır. Ekipten yalnız eksik sözleşme, özellik ve ölçüm desteği beklenir. Aynı makinedeki yük üreticisi kaynak rekabeti yaratabilir. RAM, paging, CPU ve düşen iterasyonları kaydetmeden kapasite sonucu çıkarmayın. Resmî deney izinleri geçerlidir.


**Kayıt tarihi:** 14 Aralık 2026
**Repository:** `berkanguness/MicroServiceBenchmarkPlatform`
**Branch:** `azratuncsezen-qa-performance-roadmap`
**Başlangıç HEAD:** `5091b0ad7990997cf97c6b06f67ec336c38201ee`
**PR:** [#61](https://github.com/berkanguness/MicroServiceBenchmarkPlatform/pull/61), açık, hedef `main`
**Kapsam:** S2b dahil 18 QA/benchmark senaryosu. Bu checkpoint'te yeni canlı benchmark başlatılmadı.

## Devralınacak durum

Bu çalışma kotayı korumak için durduruldu. Bu belge, mevcut kodun, doğrulamaların, bekleyen işlerin ve teknik/ekip kapılarının durumunu kaydeder. Planlanan ama ölçülmeyen sonuçlar, pilotlar veya ekip teslimleri tamamlanmış sayılmamalıdır.

- Önceden var olan S8 recovery değerlendirmesi ve kaynak guard'ı korunmuştur.
- S9 constant-arrival-rate ve S10 bağlantı yeniden kullanımı için k6 uygulaması, özetleme/raporlama ve birim testleri çalışma ağacında bulunmaktadır.
- `final-suite.json` 18 senaryo için 312 koşuluk projeksiyon tanımlar: 156 doğrudan plan satırı ve 156 ayrıca kapılanmış koşu. S8 fault alt deneyleri hariç 294 bilinen koşunun teorik alt sınırı **16 saat 22 dakika 39 saniye**. Kurulum, host toparlanması, telemetry kontrolleri/duraklamaları ve süresi belirlenmemiş 18 fault koşusu bu süreye dahil değildir.
- S1'in zorunlu 200 VU / 120 saniye koşusu korunur. S4'ün 200 VU noktası bu S1 koşusunu tekrar kullanır; 500 VU profili ve spike planı da kapsamda ve daha düşük yük güvenlik kapısına bağlıdır.
- 200 VU kısa kapasite pilotlarında REST ve GraphQL için bağlantı havuzu baskısı/hataları, gRPC için başarılı kısa pilot kaydı vardır. Bunlar resmi benchmark değildir ve final sürüm ölçümü yerine geçmez.
- S5 için önceki 1 VU pilot kaydı `docs/qa/DOGRULAMA.md` içinde bulunur. Bu pilot protokoller arası performans sıralaması değildir.
- Bu checkpoint'te özgün Gereksinim Analiz Belgesi Rev.2, Talimat Şablonu Rev.2, güncel ilerleme raporu ve ders arşivi yeniden incelenemedi; mevcut depo kaynakları ve aşağıdaki açık maddeler resmi belgelerin yerine geçmez. Doküman kopyaları/numaralı bölümleri bulunmadan sayfa veya bölüm numarası uydurulmamalıdır.

## 18 senaryonun durumu

| Senaryo | Metodoloji / kod | Birim veya regresyon | Pilot | Resmi benchmark | Bağımlılık ve raporlama durumu |
|---|---|---|---|---|---|
| **S1** | Mevcut hasta özeti sorgusu, 200 VU / 120 sn ve ayrı ısınma korunuyor. | Contract ve k6 regresyonları mevcut; son Node paketi 41/41 geçti. | Eski kısa S1 kapasite kayıtları vardır; resmi koşu değildir. 200 VU REST/GraphQL hata ve Hikari baskısı bulguları korunmalı. | Yok. | “Vital bulgu” gereksinimi ile “hasta özeti” uygulaması danışman kararı bekliyor. Resmi veri/ortam SHA ve üç tekrar gerekli. |
| **S2** | 100 rapor / 1.000 laboratuvar kaleminin tam alanlarla sorgusu mevcut. | Contract regresyonları geçti. | Önceki smoke/shakedown kayıtları resmi performans deneyi değildir. | Yok. | Berkay'ın final servis/sözleşmesi, veri sayıları/checksum ve protokoller arası eşdeğerlik gerekli. |
| **S2b** | GraphQL-only alan seçimi ayrı workload olarak korunuyor. | GraphQL `errors` ve eksik alan kontrolleri geçti. | Eski smoke/pilot kayıtları performans benchmarkı değildir. | Yok. | Ayrı sonuç grubu ve final backend sürümünde tekrar gerekli. |
| **S3** | Mevcut 50/50 S1/S2 karma sorgu korunuyor. | K6 birim/regresyon paketi geçti. | Bu devirde doğrulanmış S3 pilotu yok. | Yok. | Ekipçe süre/tekrar ve servis eşdeğerliği onayı; S5'in 80/20 karışımıyla birleştirilmemeli. |
| **S4** | `capacity` profili ve final suite basamakları hazır; 200 VU S1 ile ortak koşudur, 500 VU ayrıca gereksinim etiketlidir. | Konfigürasyon ve final-suite plan-only doğrulandı. | Önceki 1/5/10/50/200 VU kapasite pilotları bulunur; S4 resmi eğrisi değildir. 500 VU canlı koşusu yok. | Yok. | Kademeli güvenlik kapısı; host/k6/container telemetry ve 500 VU için alt yük geçiş kanıtı gerekli. |
| **S5** | Varsayılan S1:80 / S2:20 deterministik karışım mevcut. | Oran, etiket ve özetleme testleri geçti. | 1 VU kısa pilot kaydı mevcuttur; performans sıralaması değildir. | Yok. | Berkay/Berkan eşdeğer servisler ve Doruk'un eşlenmiş telemetry'si; S3 ayrı kalır. |
| **S6** | Metodoloji taslağı var; cache-state kontrol kodu yok. | Uygulanabilir backend davranışı doğrulanmadı. | Yok. | Yok. | Berkay/Doruk: güvenli, tekrarlanabilir cold/warm hazırlama ve kanıtlayan sayaçlar. OS cache/pagefile değişikliği yapılmamalı. |
| **S7** | Metodoloji taslağı var; eşdeğer small/medium/large payload uçları yok. | Protokoller arası boyut doğrulaması yok. | Yok. | Yok. | Berkay/Berkan eşdeğer kayıt/alan/limit sözleşmesi; Doruk zaman eşlemeli ağ sayaçları. HTTP body, Protobuf length ve ağ trafiği ayrı tutulmalı. |
| **S8** | Faz ayırımı, evaluator ve recovery telemetry kapıları mevcut; eşikler ekip onayı bekleyen öneridir. | S8 testleri ve önceki 41 test geçti. | Önceki 200 VU saturation/Hikari bulgusu var; recovery penceresi canlı ölçülmedi. | Yok. | Berkay Hikari/DB; Doruk zaman eşlemeli Hikari/readiness/container telemetry; fault injection için onaylı izole ortam. |
| **S9** | Constant-arrival-rate executor, hedef/gerçekleşen iterasyon hızı, başarılı throughput ve dropped iterations işleme mevcut. Hedef RPS ve VU tahsisi bilerek boş. | S9 konfigürasyon/özet testleri geçti; k6 `inspect` başarılı. | Yok. | Yok. | Ekip ortak hedef RPS ve `preAllocatedVUs`/`maxVUs` belirlemeli. Kaynak yetmezliği load-generator/SUT olarak ayrıştırılmalı. |
| **S10** | HTTP fresh/reuse ve gRPC kanal fresh/reuse kodu ve özet alanları mevcut. | S10 testleri geçti; k6 HTTP/gRPC `inspect` başarılı. | Yok. | Yok. | Extended-method onayı ve ölçüm sınırı gerekir. gRPC `Client.connect()` çağrı süresi gerçek wire handshake süresi diye sunulmamalı. |
| **S11** | Metodoloji düzeyinde; direct/BFF eşdeğer route kodu yok. | Doğrulama yok. | Yok. | Yok. | Berkan BFF route/telemetry ve üç protokol için aynı iş yükü; Aylin UI yolu ayrı ölçüm. |
| **S12** | S4/S8 telemetry'sinden ek yük üretmeden ilişki analizi planlandı; Hikari/PostgreSQL/JVM korelasyonu nedensellik değildir. | Bağımsız bir analiz/causality testi yok. | 200 VU Hikari bulgusu gözlemsel pilot girdisidir. | Yok. | Berkay'ın Hikari/DB ve JVM metrikleri; eksik veya seyrek telemetry'de sonuç doğrulanmadı kalmalı. |
| **S13** | Serializer ölçümü için mevcut istemci/servis sınırları yetersiz; kod/izole ölçüm yok. | Doğrulama yok. | Yok. | Yok. | Berkan Protobuf boyut/encode ölçüm noktası; REST/GraphQL JSON encode sınırı ve aynı payload; duvar saati ağ gecikmesinden ayrılmalı. |
| **S14** | Mevcut backend contract salt-okuma; eşdeğer yazma endpoint'i tanımlı değil. | Yazma/data-integrity doğrulaması yok. | Yok. | Yok. | Berkay/Berkan ortak yazma sözleşmesi ve yalnız izole disposable veri; ortak DB'ye test yazımı yapılmamalı. |
| **S15** | Metodoloji var; izole network shaper/proxy yok. | Doğrulama yok. | Yok. | Yok. | Doruk test ağı/proxy ve onaylı latency seviyeleri. Windows/WSL/Docker ağ ayarları değiştirilmemeli. |
| **S16** | Nested query workload ve round-trip/N+1 telemetrisi yok. | Doğrulama yok. | Yok. | Yok. | Berkay/Berkan eşdeğer nested query ve SQL/DB çağrı telemetry'si; GraphQL N+1 iddiası ölçüm olmadan yapılmamalı. |
| **S17** | Raporlama metriği başarılı işlem / CPU-saniye ve CPU-saniye / başarılı işlem olarak mevcut S4/S8 kaynaklarına uygulanabilir; yeni yük tekrarı planlanmıyor. | Hesaplama testleri rapor testleri kapsamında mevcut; final kaynak kanıtı yok. | Önceki pilotlar doğrudan S17 sonucu değil. | Yok. | Yeterli zaman damgalı CPU sayaçları ve geçerli başarılı işlem sayısı olmadan değer raporlanmamalı. |

**Durum hesabı:** 18/18 senaryo için araştırma sorusu/deney ekseni tanımlanabilir, ancak S11–S16'nın teknik uygulanabilirliği ekip teslimlerine bağlıdır. S9/S10 dahil k6 kodu/otomasyonu kısmen veya tamamen mevcut olan 11 senaryo vardır; kalan 7 senaryo (S6, S7, S11, S13, S14, S15, S16) backend/ortam desteği bekler. Bu, resmi deney tamamlanma oranı değildir: **18/18 resmi benchmark tamamlandı = 0**. Pilotlar ve birim testleri bu sayıya dahil değildir. Araştırma ve izlenebilirlik dosyaları henüz oluşturulmamıştır.

## Bu checkpoint'te değişen dosyalar

Mevcut QA değişiklikleri geri alınmadı; bu devrin commit'ine dahil edilmesi planlanan dosyalar:

- `tests/k6/final-suite.json`
- `tests/k6/lib/config.mjs`
- `tests/k6/lib/grpc-client.js`
- `tests/k6/load-grpc.js`
- `tests/k6/load.js`
- `tests/k6/report.mjs`
- `tests/k6/run-final-suite.ps1`
- `tests/k6/run.ps1`
- `tests/k6/summarize.mjs`
- `tests/k6/unit/contract.test.mjs`
- `tests/k6/unit/extended-summary.test.mjs` (yeni)
- `docs/qa/DEVIR-TESLIM.md` (bu dosya)

Diğer kullanıcı/ekip değişiklikleri silinmemeli. Repo durumu push sonrası `git status --short` ile tekrar kontrol edilmelidir.

## Doğrulama ve PowerShell sorunu

- `npm test --prefix tests/k6`: **41/41 başarılı**. Bu çalıştırma, final-suite PowerShell parantez düzeltmesinden önceydi; düzeltmeden sonra bütün Node testleri tekrar koşturulmadı.
- Final-suite PowerShell AST parse ve plan-only komutu son düzeltmeden sonra başarılı: **156 doğrudan plan satırı + 156 ek kapılanmış koşu = 312 projeksiyon**. Hiçbir k6/backend yükü başlatılmadı.
- Final suite'in plan çıktısındaki “156 configured direct-load rows” ifadesi yanıltıcıdır: bu 156 satırın içinde S8 onayı, S9 hedef RPS'si ve S10 yöntem onayı bekleyen koşular da vardır. Tam yürütme yolu bu nedenle koşu başlamadan reddeder. Sonraki bakımda çıktı metnini “156 doğrudan plan satırı” şeklinde düzeltin; manifest koşu sayısını değiştirmeyin.
- `k6.exe` erişilebilir: `%USERPROFILE%\.copilot\tools\k6\v2.3.0\k6.exe`, sürüm `v2.3.0` (commit `e088784614`). HTTP ve gRPC betiklerinde `k6 inspect` başarılı oldu; gRPC `PROTO_DIR` mutlak repository yolu ile verildi. `inspect` gerçek backend çağrısı veya yük testi değildir.
- İlk PowerShell parse denemesinde eksik kapatma ayracı; aradaki düzeltmede gereksiz bir kapatma ayracı görüldü. Her ikisi düzeltilmiştir. Güncel `run-final-suite.ps1` parse edilir ve plan-only sayımı geçer.
- İlk `k6 inspect` denemesi gerekli ortam değişkenleri CLI `-e` ile aktarılmadığı için başarısız oldu; metadata eklenerek yeniden denendi ve geçti.
- `git diff --check` bu devir oluşturulurken henüz çalıştırılmamıştı. Commit/push öncesi çalıştırın. Bu checkpoint'te `k6 run`, resmi pilot veya benchmark çalıştırılmadı.

Güvenli son doğrulama komutları:

```powershell
npm test --prefix tests/k6
$tokens = $null; $errors = $null
[System.Management.Automation.Language.Parser]::ParseFile((Join-Path (Get-Location) 'tests\k6\run-final-suite.ps1'), [ref]$tokens, [ref]$errors) | Out-Null
if ($errors) { $errors; throw 'PowerShell parse failed' }
.\tests\k6\run-final-suite.ps1
git diff --check
```

Final suite komutu yalnız planı gösterir; `-Execute` kullanmayın. Güncel, doğrulanmış environment kaydı ve ekip onayları olmadan resmi çalıştırma uygun değildir.

## Ekip bağımlılıkları

| Sahip | Kalan teslim | Kabul kanıtı |
|---|---|---|
| **Azra** | Gereksinim izlenebilirlik matrisi, deney/araştırma dokümanları ve kanıt kayıtları; testleri yalnız doğrulanmış ekip sürümünde yürütme; istatistiksel analiz ve rapor. | Her gereksinimin kaynak/kanıt/sorumlu eşlemesi; gerçek testte run ID, backend/QA SHA, dataset checksum ve eşlenmiş kaynak verisi; pilot/resmi ayrımı. |
| **Berkay** | LabResultService/REST/GraphQL final contract ve tam S2 alanları; ortak servis/SQL eşdeğerliği; dataset doğrulaması; Hikari/PostgreSQL/JVM telemetry; S6 cache kanıtı, S7 eşdeğer payload ve S14 yazma sözleşmesi için karar. | Servis SHA ve API contract; 1000/10080/100800 sayım/checksum; hata/readiness ve zaman serileri; yazma yalnız disposable test ortamında. |
| **Berkan** | Patient Service/BFF/gRPC/protobuf final route ve hata eşdeğerliği; S7 byte/payload; S10 kanal ölçüm sınırı; S11 direct/BFF; S13 serializer ölçümü; S16 nested query desteği. | Proto/adapter SHA, aynı veri/alanlar için contract testleri, serialized size/timing semantiği ve BFF route telemetrisi. |
| **Doruk** | Compose/monitoring sürümleri ve kaynak limitlerinin korunması; Prometheus/cAdvisor zaman eşlemeli CPU/RAM/ağ/Hikari; monitoring ON/OFF switch; izole ağ shaper ve güvenli fault ortamı. | Her run ile timestamp'i eşleşen telemetry; health/restart/OOM; ON/OFF farkı ve izolasyon kanıtı; kaynak limitlerinde değişiklik yok. |
| **Aylin** | Frontend E2E: protokol seçimi, tahlil görüntüleme, gecikme/boyut, VU/süre, benchmark başlatma ve sonuç. | Test edilebilir UI akışı, protokol/iş yükü seçim doğrulaması ve sonuçların doğru gösterildiğini kanıtlayan test/kayıt. |

## Kalan zorunlu teslimler ve sonraki iş

1. **Ders/onay kapısı:** özgün Rev.2 gereksinim, talimat, ilerleme raporu ve RAR'i edinip sürüm/sayfa/bölüm bazında izlenebilirliği doğrula. Aktif dönemin 21 Aralık son tarihini, teslim biçimini ve final/demo koşullarını koordinatörden yazılı teyit et. S1 “vital bulgu” ile hasta özeti arasındaki farkı danışmana sor.
2. **QA dokümanları:** `docs/qa/GEREKSINIM-IZLENEBILIRLIK-MATRISI.md`, `docs/qa/BENCHMARK-ARASTIRMA-VE-KAYNAKLAR.md`, güncel `DENEY-PLANI.md`, `DOGRULAMA.md` ve `tests/k6/README.md` oluştur/güncelle. Araştırma erişim tarihi ve kaynak içeriği doğrudan doğrulanmadan kaynakça veya eşik iddiası ekleme.
3. **Zorunlu benchmark hazırlığı:** 50/200/500 VU ve spike kapsamı; S1 200 VU/120 sn (ısınma hariç); S2 1000 tam alan; GraphQL-only S2b; S8 DB kesintisi/iptal/yeniden bağlanma/recovery/veri bütünlüğü; en çok %3 monitoring-overhead için önceden seçilecek kabul metriği ve hesap; iş yükü eşdeğerliği; hata-free koşusu ile kapasite/stress sonuçlarının ayrımı.
4. **Ürün kabulü:** ortak servis katmanı, aynı SQL/veri, sentetik veri bütünlüğü, REST/GraphQL/gRPC cevap eşdeğerliği; Swagger/Postman; Apache-2.0 ve dependency license/version kontrolü; monorepo/tek-komut kurulum; frontend E2E. Kaynak kod sahiplerine ait işleri QA adına değiştirme.
5. **Kaynak/metrik sınırları:** p90/p95/p99, ortalama/medyan, SD/CV ve başarılı işlem başına CPU; HTTP body, Protobuf serialized length ve gerçek network RX/TX ayrı. GraphQL HTTP 200 içindeki `errors` başarısızdır. Sıfır/eksik telemetri uydurulmaz.
6. **Yürütme kapısı:** önce servis/readiness, dataset/checksum ve sürüm; sonra smoke/eşdeğerlik, düşük-yük shakedown, kaynak toparlanması ve onaylı kademeli koşular. Her koşu ayrı protokol; zayıf kaynak koşulunda `invalid-experiment`; backend failure/recovery failure ayrı sınıflanır. Ham başarısız/yarım koşular saklanır.
7. **Raporlama/teslim:** run-level tablolar/grafikler, metodoloji ve sınırlamalar, kanıt manifesti, final rapor/sunum ve jüri demosu. Üç tekrarın tamamı olmayan koşul resmi kabul olarak sunulmaz.

## Süre tahmini ve durma sınırı

- Bağımsız dokümantasyon/izlenebilirlik ve test-automation tamamlama: **yaklaşık 8–12 saat**; orijinal ders belgeleri ve kaynakların erişilebilirliği bu tahmini etkiler.
- Mevcut bilinen final benchmark planı: **294 koşu, en az 16:22:39**; ölçüm altyapısı, testler arası toparlanma/duraklama ve raporlama hariç. Ayrıca süresi belirlenmemiş **18 S8 fault alt koşusu** var. Bu süreler yalnız plan projeksiyonudur; kapasite/donanım uygunluğu ve ekip onayı anlamına gelmez.
- Final ekip teslimleri, ortam kurulumu ve rapor/demo işleri için kabaca **3–5 iş günü veya daha fazla** ayırın. Ekip değişiklikleri ve aktif ders teslim tarihi yazılı teyit edilmeden bu takvim garanti değildir. 21 Aralık hedefini resmi takvim olarak sunmayın.

PR #61 açık bırakılmalı; `main` merge veya push hedefi değildir. Yeni benchmarkı başlatmadan önce bu devir belgesini ve PR branch durumunu okuyup kullanıcının kota talimatını gözetin.

## 15 Aralık 2026 • önceki durum satırlarını güncelleyen devir

- QA tabanı 7706c9f, PR #61 açık. main 4f497f8, yerel LabResultService 520fd2d. #58 sürüm aktarımı ve #62 PatientService kurulum kodu main'de. Aynı talebi tekrar açmayın. QA dalında main'e ait yeni Compose tanımlarının bulunmaması beklenir. Önceki “route yok” tespiti güncel main için geçerli değildir.
- [Gereksinim matrisi](GEREKSINIM-IZLENEBILIRLIK-MATRISI.md), [kaynak incelemesi](BENCHMARK-ARASTIRMA-VE-KAYNAKLAR.md), [deney sözleşmesi](QA-DENEY-KABULU.md), [rapor ve demo taslağı](FINAL-RAPOR-VE-DEMO.md) oluşturuldu. [Doğrulamada](DOGRULAMA.md) 15 kabul edilen pilot ve 2 dışlanan deneme kayıtlı. S3, S5, S9 ve S10'un eski sürümdeki kısa pilotları tamam. Resmî ölçüm 0/18.
- Yeni ortama geçişte çalışan servisleri veya volume'leri izinsiz değiştirmeyin. Onaylı ve yeterli kapasitede ortamda build sırasında GIT_SHA tam olmalı. Önce verify-deployment.mjs --bff, sonra üç protokollü smoke, tam veri kontrolü ve aynı SHA'ya ait kanıt arşivi gerekir. #64 incelenen REST komutunda yalnız tests/k6 bağlanıyor. QA smoke HTTP modunda artık proto dosyası aramıyor. gRPC için ayrıca CommonProto dizini ve doğru adres gerekir.
- Sonraki iş S1 vital kararını, Hikari baskısını, izleme geçişini ve gerçek ortam kabulünü tamamlamak. S9 final hızı belirlenmedi. 500 VU ve arıza enjeksiyonu izinleri yok. PR'ı birleştirmeyin.

## 15 Aralık 2026 • ikinci denetim

Önceki 294 satır tahmininin yerine 96/204/330 planını kullanın. Denetim başlangıcı a0b550c, main 4f497f8. PR #61 açık, bağımsız inceleme gerekiyor. #58 ve #62 birleşti. #59 ve #65 ortam örnekleri, #60 eşdeğerlik ve boyut, #63 arayüz/proxy ve buna bağlı #64 REST smoke ve limitler açık. #64 tek başına üç protokol kabulü sağlamaz.

[Çalıştırma rehberindeki](../../tests/k6/README.md) --template ile yalnız taslak oluşturun. Docker image ID yerel yapılandırma özetidir, registry manifest digest yerine kullanmayın. Ekip kaydı ve temiz SHA ile --prepare, yalnız izinli satır için --execute kullanın. Kesintide süreçleri kontrol edip --recover ile kayıtları uzlaştırın. Onay dosyası ekip kararının yerel kaydıdır, imzayı veya yetkiyi doğrulamaz. Yeni kurulum bu cihazda yapılmadı. Ham çıktı ve onay dosyası results altında yerel kalır.

## 16 Aralık 2026 • yerel doğrulama

Önceki 520fd2d kurulumu yerini altı servisli 4f497f8 kurulumuna bıraktı. Profil bench,seed olarak kaldı. Mevcut PostgreSQL korundu. [Güncel doğrulama](DOGRULAMA.md) ve [UI kaydı](UI-BULGULARI.md) incelenmeli. Başarılı hazırlık adımlarını aynı koşullarda yeniden koşmayın. Kaynak güvenliği ve resmî onay kapılarını koruyun. Yetkili kayıtta gerçek QA SHA ve backend SHA ayrı tutulmalı.

## 16 Aralık 2026 — Bağımsız hazırlık checkpoint

- Backend: 4f497f84a0073628c7045f3d0dc920b4df55518f.
- QA checkpoint: 8f5df06.
- Altı yerel Docker servisi doğrulandı.
- Dataset: 1000 hasta, 10080 rapor, 100800 tahlil.
- Regresyon: 61/61 başarılı.
- Smoke: 44/44 başarılı.
- Güncel düşük yük doğrulaması: 110/110 başarılı.
- S2 REST pilotu: 19/19, kabul edildi.
- S2b GraphQL pilotu: 25/25, kabul edildi.
- S2 GraphQL pilotu: 20/20, sustained-paging nedeniyle dışlandı.
- Güncel S2 gRPC pilotu henüz yok.
- S3/S5/S9/S10 eski backend pilotları tarihsel kanıttır.
- UI: 7/11 başarılı; T03, T05, T06, T09 açık.
- Taşınabilir Windows kurulum plan testi başarılı.
- Gerçek temiz bilgisayar kurulumu henüz doğrulanmadı.
- Güncel kampanya seçenekleri: 96/204/330 koşu.
- Resmi benchmark: 0/18.
- Önceki durum tabloları tarihsel kayıt olarak korunmuştur.
- Kaynak güvenliği ve ekip onay kapıları değişmemiştir.

## 16 Aralık 2026 • telemetri ve kaynak tahminleri

Yeni zamanlama için ilk uygun yükte dockerStatsAt ve k6StartedAt değerlerini saklayın. Ölçüm başlangıcı k6 başlangıcı artı ısınmadır. İlk ve son Docker örneklerinin ölçümün iki ucunu çevrelediğini, aynı konteyner kimliğini, artan zamanları ve en çok 20 saniye aralığı kontrol edin. Yalnız tam kapsamada CPU core-second, RAM MiB-second ve Docker RX+TX tahminlerini kullanın. Ağ trafiğini mesaj boyutu olarak vermeyin. Eksik hücreyi sıfırla doldurmayın. Eski kısa pilotlar bu kabulü karşılamıyor. S8 geçişleri çalıştırma ayarlarından okunur. 18 senaryo korundu. Sonraki canlı doğrulama, resmî ölçüm ve ekip teslimleri bekleniyor. Ayrıntılar DOGRULAMA.md ve EKIP-FINAL-TESLIM.md içinde.
