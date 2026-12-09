# QA doğrulama kayıtları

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

Berkay hazır REST sürümünü, Doruk erişilebilir ortam adresini bildirdikten sonra `tests/k6/README.md` içindeki REST smoke komutu çalıştırılır. Çıkan bulgular kaydedilir; hatalar giderilmeden karşılaştırmalı performans sonucuna geçilmez. Güncel ortam teslim günü ekip görüşmesinde kesinleştirilecektir.


## 21 Kasım ön kontrol düzeltmesi

GraphQL ön kontrolü yalnız id seçerken tam S1 doğrulaması yaptığı için geçerli cevapları reddediyordu. Sorgu artık preflight.mjs --graphql-body üzerinden ortak queries.S1 kullanır. Yeni preflight-runner.test.mjs gerçek Windows PowerShell 5.1 çalıştırıcısını loopback sunucusuyla sınar; UP durumunda tam sorgu geçer, DOWN durumunda API/k6 aşamasına geçilmez. k6 yerine bilinçli duran bir test komutu kullanılır; bu test performans üretmez.

Öneri ve toplantı dosyaları, ekip onayı veya gerçek benchmark sonucu sayılmaz.

21 Kasım doğrulaması: 14/14 Node testi geçti (12 birim kontrolü + 2 Windows wrapper regresyonu). PowerShell sözdizimi ve git diff --check temiz. Gerçek backend veya k6 benchmark çalıştırılmadı.
