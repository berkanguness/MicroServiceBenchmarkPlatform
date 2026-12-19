# YM491 | 21 Aralık teslim denetimi

18 Aralık 2026. G = Gereksinim Analiz Belgesi Rev.2, T = Talimat Şablonu Rev.2 (adım numarası), İ = Kasım İlerleme Raporu (bölüm numarası). Bu kayıt daha eski durum notlarının önüne geçer. Gönderilmiş belgeler korunur. Kod tabanı 70fffc0, ayrı UI adayı a8978c2. Birleştirme sonrasında değişen SHA ile kabul tekrarlanır.

## Kabul matrisi

|Kaynak ve taahhüt|Kanıt ve durum|Kalan kabul|
|---|---|---|
|G 1, 3.1, 3.3 • T1 • İ2|Kısmi. Monorepo, Maven, Java 21 ve Spring Boot, React/TS, PostgreSQL. pom.xml, frontend/package.json, docker-compose.yml ve monitoring. Postman koleksiyonu docs/backend-a/api içinde.|Doruk gerçek donanım ve etkin limitleri kaydeder. Aylin Tailwind kullanımını, servis sahipleri Swagger kapsamını gösterir. Teknoloji sürümlerini çalışan imajda doğrula.|
|G 3.3 paketleme • T2 • İ3.2|Kısmi. #63–65 ile yedi sürekli servis ve isteğe bağlı k6. Varsayılan up k6 başlatmaz. Compose k6 komutu smoke içindir. Yerel QA ayrıca Windows üzerinde k6 çalıştırır.|Doruk temiz bilgisayarda .env, build, DB bağlantısı ve logları doğrular. Konteyner ve ana makine üreticisi ölçümlerini birleştirme.|
|G İG-1, 4.3 • T3 • İ2.2|Şema ve doğrulayıcı mevcut. Flyway, Patient → LabReport → LabTestItem. Seed 4912026. Beklenen sayılar 1000 / 10080 / 100800. tests/k6/verify-deployment.mjs sabit SHA-256 ve full doğrulama arar.|Berkay aynı veri ve boş geçmişi korur. Yeni makine doğrulanmadan veri eşitliği varsayılmaz.|
|G İG-5, 4.2, 4.5 • T4 • İ3.3,6|Kısmi. #71 laboratuvar ve grafiklerde BFF kullanır. performans.tsx tarayıcı döngüsü kurar. Web üzerinden k6 çalıştırma, koşu kimliği ve resmî sonuç izleme eksik.|Aylin ve Berkan izinli yerel çalıştırma sözleşmesi, durum ve sonuç ekranını tamamlar. Doruk izole çalıştırıcıyı sağlar. Azra aynı kimliği ham çıktı ile eşler.|
|G İG-1 ve genişletilebilirlik • T5 • İ2.1,3.1,4.1|Ortak LabResultService ve ayrı adaptörler var. #60, #67, tests/k6/lib/contract.mjs. HTTP 200 tek başına GraphQL başarısı sayılmaz. Durum, errors, kimlik, sıra ve alanları karşılaştır.|Berkay ile Berkan SQL sayısı, hata eşlemesi ve gRPC kanıtını #48 ile ilişkilendirir. Yeni protokol eklenmesi denenmedi.|
|G İG-2 • T6 • İ5|Profil kodları hazır. 50, 500 VU ve spike resmî kanıtı yok. final-suite.json ve run-final-suite.ps1.|Azra alt basamaklar, üretici kapasitesi ve açık izin olmadan yüksek yük başlatmaz.|
|G 4.1 S1 • T7 • İ5|Çelişki. G vital bulgu ister. T hasta sorgusu, İ ve kod hasta özeti kullanır. Son rapor vital ölçümü kanıtlamaz. 200 VU × 120 sn üç protokolde ölçülmedi.|Berkay ve Berkan eşdeğer vital alanlarını sağlar veya danışman kapsam farkını değerlendirir. Azra özeti açık adıyla raporlar.|
|G 4.1 S2 • T8 • İ5|Kısmi. Hasta 1, 100 rapor × 10 kalem. S2b yalnız test adı ve değer. G serileştirme karşılaştırması ister, T bağımsız ölçüm şartı koyar. S13 ölçümü yok.|Berkay ve Berkan adaptör düzeyinde zamanlayıcı sunar. Hop, ağ veya toplam gecikme serileştirme süresi yerine geçmez.|
|G İG-3, güvenilirlik • T9 • İ4–6|Toplama ve ayrıştırma kodu var. Resmî p95/p99, işlem/s, hata, CPU, RAM, ağ, çökme ve bağlantı günlüğü bekliyor. #69 istemci iptali tek başına S8 kurtarma deneyi sağlamaz.|Azra koşu kimliğini servis logları ve telemetri ile bağlar. Berkan iptal, Berkay DB toparlanma kanıtı verir.|
|G İG-4, %3, 4.1 • T10 • İ3.2|Prometheus, cAdvisor ve Grafana konteyner panosu mevcut. Sağlık cevabı Grafana üzerinde protokol bazlı p95/p99 gösterimini kanıtlamaz. İzleme maliyeti bilinmiyor.|Doruk paneli ve doğrulanabilir ON/OFF geçişini sağlar. Azra eşli deneyler yapar.|
|G 3.3 yasal|Kısmi. LICENSE Apache 2.0. Tüm transitif Maven/npm bağımlılıkları ve dağıtılan imajlar için uyumluluk doğrulanmadı.|Her bileşen sahibi sürüm, lisans, dağıtım biçimi ve bildirim dosyası listeler. #49 açık.|
|G 1.3, 4.2 • T11–12 • İ6|Şablonlar ve kabul kuralları hazır. Ham resmî seri, karşılaştırmalı sonuç, danışman değerlendirmesi ve teslim kanıtı bekliyor.|Azra eksikleri de raporlar. Ekip arşivi doğrular, ancak bundan sonra ortam kapatılır.|

## 18 senaryonun teslim sınırı

S1 özet ve S2 tam geçmiş, S2b alan seçimi, S3 karma yük, S4 kapasite, S5 kontrollü karışım, S8 doyum/toparlanma ve S10 bağlantı karşılaştırması için koşucu var. S9 hedef hız ve VU tahsisi kalibrasyon bekler. S8 kesinti/iptal alt deneylerinin ayrı kanıtı gerekir. S6 önbellek durum kanıtı, S7 eşdeğer üç boyut, S11 uçtan uca iz, S13 serileştirme, S14 yazma sözleşmesi, S15 kontrollü gecikme ve S16 SQL sayacı bekler. S12 ve S17 geçerli S4/S8 kayıtlarından türetilir. Ek senaryolar zorunlu çekirdeğin önüne geçmez.

## Deney ve sunum dosyası

- Yöntem, araştırma soruları, tehditler, tablo ve konuşma metni için FINAL-RAPOR-VE-DEMO.md ve RAPOR-TEST-BOLUMU.md kullanılır. İlerleme raporunun 14 kontrolü tarihsel hazırlık kaydıdır.
- Ana karşılaştırma doğrudan LabResultService çağrılarıdır. S11 önce aynı hastayı BFF üzerinden doğrular. Ayrı UUID, protokol ve milisaniye eşleşmesi BFF sınırını kapsar. Lab tarafında aynı kimliği taşıyan kaydı görmeden uçtan uca iz iddiası kurulmaz.
- Her ortam için ayrı kayıt açılır. Tarih/saat dilimi, CPU modeli ve çekirdekler, RAM, Docker/WSL sınırları, imaj kimlikleri, SHA çifti, k6 sürümü ve konumu, seed/özet, JVM/Hikari, protokol sırası, önbellek, izleme, ısınma, süre, VU, tekrar, runId ve kanıt yolu saklanır. Parola ve ham hasta gövdeleri paylaşılmaz.
- 30 sn ısınma, temel koşulda 120 sn ölçüm ve 30 sn gözlem. Üç tekrarda başlangıç sırası döner. Aynı makinede seri tekrarlar bağımsızlık garantisi vermez. Tekrar yüzdeliklerini birleştirmeden medyan ve aralık raporlanır. Düşen ve eksik işlemler ayrıca gösterilir. CPU çekirdek-saniye, MiB-saniye ve Docker RX/TX pencere tahminidir. HTTP gövdesi ile Protobuf mesajı farklı ölçüm sınırlarındadır.
- İzleme için önerilen birincil ölçüt protokol başına beş eşli p95 farkının medyanıdır. Fark yüzde olarak 100 × (açık − kapalı) / kapalı. Eşler arasında sıra dengelenir. Sıfır payda veya eksik mod kanıtında karar verilmez. %3 sınırı için ölçüt deneyden önce sabitlenir. Başarılı işlem/s ve kaynaklar ayrıca açıklanır.
- Menü 11 ile CSV, SVG ve kabul denetimi üretilir. Satır anahtarı ortam, senaryo, protokol, tekrar ve runId. İkinci tabloda eşli izleme farkları, ayrı grafikte S2b. Geçersiz kayıtlar nedenleriyle denetim listesinde kalır. Veri yoksa sonuç hücresine “ölçülmedi” yazılır.
- Dört dakikalık demo sırası 0–40 sn problem ve ortak katman, 40–100 sn veri ve üç protokol, 100–160 sn laboratuvar ve tarayıcı grafikleri, 160–210 sn k6 kayıtları ve Grafana, 210–240 sn sınırlamalar. Canlı erişim kesilirse aynı SHA ile kaydedilmiş rapor, ekran ve log açılır. Ölçüm yoksa yalnız yöntem gösterilir.

## Takvim

18 Aralık • PR entegrasyonu, regresyon, UI, kanıt arşivi ve paket kontrolü. 19 Aralık • temiz makine, kapasite ve izin, ardından 50 VU, S2/S2b, güvenliyse S1. 20 Aralık • izinli 500/spike, izleme ve kesinti, sonrasında zaman kalırsa soak. Son dört saat yeniden koşu, rapor ve teslim kontrolüne ayrılır.

|Plan|Doğrudan|Ek kanıt/teslim|Süreli koşu|Alt sınır|
|---|---:|---:|---:|---:|
|Çekirdek 96|48|48|78|3 sa 54 dk|
|Önerilen 204|156|48|186|10 sa 58 dk 39 sn|
|Tam 330|156|174|312|17 sa 16 dk 39 sn|

Süreli satırlar dışındaki 18 hata alt deneyi, ortam geçişleri, ön kontroller ve tekrarlar ayrıca zaman alır. Çekirdeğin 48 ek satırı 30 izleme ve 18 hata deneyidir. Plan satırı çalıştırma izni sağlamaz. 16 GB makine ayrı bir ortamdır.

## Gerçek doğrulama kaydı • 17–18 Aralık

QA ff543ec, backend 70fffc0, UI adayı a8978c2. Windows üzerinde k6 2.3.0 ve ayrı localhost servisleri. İlk TAR açılımında hastakayıt.tsx adı bozulduğu için TS2307 görüldü. ZIP ile temiz açılımda derleme ve seri güncelleme geçti. PostgreSQL volume ym491local_lab-pgdata korundu. Var olan veri kullanıldı. Test verisi SHA-256 a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d. Yedi servis, doğrulanmış seed ve sayılar, Prometheus hedefleri, metrikler ve Grafana veritabanı sağlığı geçti. Profil etkinleştirilmeden k6 başlamadı. Temiz makinede tüm kurulum henüz sınanmadı.

BFF S1 ve S2 için altı farklı istek kimliği ile altı yanıt geçti. Başlık, protokol, yuvarlanan hop süresi ve veri kontrol edildi. Canlı smoke 909cd0b66d0d4790922268effa133209 için 44/44 kontrol geçti. UI adayı için UI-BULGULARI.md geçerlidir. 10/11 geçti, T09 açık. Menü 14 QA checkout içindeki frontend'i sınar. #71 ayrı arşivden sınandı. PR birleştirildiğinde QA checkout da güncellenmelidir.

|S1 kısa pilotu|REST işlem|GraphQL işlem|gRPC işlem|
|---|---:|---:|---:|
|1 VU|94|91|93|
|5 VU|465|456|470|
|10 VU|916|897|960|

Kabul edilen dokuz koşuda 4.442 başarılı işlem, sıfır eksik işlem. Isınma 6 sn, ölçüm 25 sn, yapılandırılmış düşünme süresi 0,25 sn. Sıra sabit ve hücre başına bir geçerli koşu var. İstatistiksel protokol üstünlüğü çıkarılamaz. Tümünde telemetri kapsamı, toparlanma ve kaynak normalizasyonu denetlendi. En düşük boş RAM 730 MiB, en yüksek örneklenmiş ana makine CPU %68, k6 CPU %7,6. Dışlanan 10 VU gRPC koşusu b4e59dbbaab040898f028e57d06ff111 için toparlanmada 38.279, 26.091 ve 54.247 sayfa/sn gözlendi. Geçersiz kayıt saklandı. 18 Aralık tekrarı 424cf51d572b46439e58b2ba335e9330 kabul edildi. Aynı donanımda farklı oturum olası karıştırıcı etkidir. Pilot CSV SHA-256 96e4f66f219da9edffd4cc7438c1881c296f1954fb288deed15bc94651154112. Ham kayıtlar yalnız yerel results dizininde tutuldu.

90/90 seri regresyon (resume ve kanıt bütünlüğü dahil), 11/11 loopback mock, 13/13 izole masaüstü kontrolü geçti. Gerçek kesinti ve yeniden başlatma enjekte edilmedi. Doğrudan 48 çekirdek satırın bekleme hariç alt sınırı 2 sa 24 dk. 156 doğrudan satırın alt sınırı 9 sa 28 dk 39 sn. 18 hata satırına süre biçilemedi. 96 satır için yaklaşık 7–10 saat planla, uzayan kesintiler bu aralığı aşabilir.

## Kaynak ve lisans denetimi

V1__init_schema.sql içinde G 4.3 alanları ve anahtarlar var. G 4.4 akışında ortak sorgu ve protokol adaptörleri mevcut. Java 21 ve Spring Boot 4.1.1 pom.xml içinde, Tailwind frontend bağımlılıklarında tanımlı. Uygulama ve imaj sürümleri her makinede ayrıca kaydedilir. Postman koleksiyonu var. Swagger desteği doğrulanmadı.

LISANS-ENVANTERI.csv 103 frontend ve üç Playwright bağımlılık kaydı, 33 doğrudan Maven bildirimi ve 11 imaj referansı içerir. Frontend kilit dosyasında lightningcss ailesinin 12 MPL-2.0 kaydı ve caniuse-lite için CC-BY-4.0 kaydı geliştirme kapsamındadır. Kurulu veya dağıtılan kopyalarla birebir aynı sayılmaz. JVM-ENVANTER.csv çalışan iki imajdaki uygulama arşivlerinden çıkarıldı. 132 + 87 JAR kaydının 38 tanesinde gömülü POM lisans adı okunabildi. Diğerleri miras alınan POM veya birincil lisans dosyalarıyla incelenmelidir. Aynı bileşen iki serviste de bulunabilir. Bu envanter uyumluluk kararı vermez.
