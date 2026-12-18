# 19–20 Aralık çalışma planı — 21 Aralık teslimi

## Kapsam kararı

Azra 18 Aralık görüşmesinde, son gönderilen **İlerleme Raporu** ile uyumlu mevcut S1 **hasta özeti** akışının korunmasını seçti. Yeni vital alanı/endpoint/proto eklenmez. İlk gereksinim §4.1'deki "vital" ifadesi ile sonraki ilerleme raporundaki "hasta özeti" arasındaki fark açık kalemdir; danışman onayı alınmış gibi yazılmaz. Bu fark açıkça raporlanır ve danışman teyidine sunulur. Çalışmanın verisi ve mevcut altın cevaplar değiştirilmez.

## Cuma gece kapatma ölçütleri

- PR #73–75 ve gece düzeltmelerini içeren tek, sabit entegrasyon kaynağı kullanılır. Main'e merge durumu geliştirme göreviyle karıştırılmaz.
- Frontend derlemesi, k6 regresyonları ve Playwright kabulü geçer.
- JSON/Protobuf kodlama maliyeti ölçüm betiği derlenip yedi satırlık gerçek çıktı üretir. Bu, hazırlanmış DTO/ağaç/mesajın byte dizisine kodlanmasını ölçer; üretimdeki GraphQL yürütme veya ağ gecikmesi değildir. S2b ayrı kalır.
- Grafana p95/p99 panosu dosyadan yüklenir; Prometheus'un canlı QA okuyucusunu scrape ettiği ve bir gerçek 1 VU k6 koşusunun iki yüzdeliğinin sorgulanabildiği doğrulanır.
- `night-acceptance.json` ancak bu kontrollerin tamamı başarılıysa üretilir. Kod hazırlığı bu kayıtla kapanır. Bunlar 200/500 VU veya resmî deneylerin yerine geçmez.

## 19 Aralık Cumartesi

| Pencere | Azra'nın yapacağı |
|---|---|
| 09:00–10:00 | 16 GB bilgisayara sabit sürüm kurulumu; Docker/WSL sınırları, veri checksum, yedi servis ve QA gözlemcisinin doğrulanması; gerçek CPU/RAM/JVM/imaj kimlikleri kaydı |
| 10:00–11:00 | Üç protokol smoke; 1/5/10 ve izinli kapasite basamakları; her basamakta toparlanma. Çalışabilir VU sayısı gözlenmeden 200/500'e geçilmez |
| 11:00–20:00 | Onaylı temel deney penceresi: S1 hasta özeti 200 VU × 120 sn × 3 tekrar; eş alan S2 ve ayrı S2b; düşük yük ve güvenli sınırda yüksek yük/spike. Kaynak koruması ve veri eşitliği korunur |

## 20 Aralık Pazar

| Pencere | Azra'nın yapacağı |
|---|---|
| 09:00–12:00 | Cumartesi eksik kalan öncelikli koşular; izleme açık/kapalı eşleştirilmiş deneyler; DB/istemci iptali ve toparlanma kanıtı |
| 12:00–17:00 | Geçerli koşuların istatistiği ve karşılaştırma tabloları; p95/p99, başarılı RPS, hatalar, CPU/RAM/ağ; kodlama ölçümünü sınırlarıyla raporlama; final rapor ve slaytlara gerçek sonuçları yerleştirme |
| 17:00–19:00 | Birleşik sürümün son kabulü, demo provası, kaynak/kanıt/rapor yedeği ve teslim manifesti |

Bu zamanlar çalışma rezervasyonudur, cihaz performansı veya tüm koşuların geçeceği iddiası değildir. Öncelik üç akademik belgede taahhüt edilen iki ana deney ve kabul ölçütleridir. 18 araştırma senaryosu ve 330 satırlık genişletilmiş plan korunur; genişletilmiş planın tamamı, zorunlu rapor ve sunumun önüne geçirilmez. Denenmeyen veya kaynak güvenliği nedeniyle tamamlanamayan koşular açıkça raporlanır; başarılı sayılmaz.

## Ekipten bekleme gerektiren geliştirme yerine kalan QA işleri

Aylin/Berkan: #73'te UI/k6/S11 geliştirmesi ve kayıtlı kabul sonuçları vardır. Doruk: #74'te Compose smoke/kanıt ve altyapı preflight düzeltmeleri vardır. Berkay'ın #48'i kapanmıştır. #49'un ortak yük/kabul kanıtını Azra tamamlar; test yapılmadan kapatılmaz. #75 Backend A kanıtları bu dalda birleştirilmiştir; imaj sabitleme ve k6 bulma otomasyonu teknik kapanış betiğindedir. Son dosya/onay ve kapsam kaydı alınmadan "üç belgenin her maddesi sağlandı" beyanı kurulmaz.

## Sabit sürümde resmî koşu

`verify-deployment.mjs --approval ortam.json`, kayıtta açıkça belirtilen tam backend SHA'sını kontrol eder; o SHA yerel Git'te mevcut olmalı, çalışan backend tam eşleşmeli ve QA SHA/veri/imaj/kaynak kontrolleri geçmelidir. Açık kayıt yoksa varsayılan origin/main davranışı korunur. Böylece doğru ve onaylı entegrasyon sürümünde test etmek için main'i değiştirmek gerekmez. Onay kayıtları otomatik olarak onaylanmış yapılmaz. Yeni bilgisayarda kapasite ve güvenlik kanıtları alındıktan sonra yetkili operatör gerçek kaydı tamamlar.

## İzleme ek yükü

Backend için bench ve bench,bench-nomon profilleri zaten vardır. Yeni QA okuyucusu k6'nin mevcut raw.json dosyasını salt okunur izler; backend'e histogram eklemez. Bu okuyucu, Prometheus ve Grafana ölçüm araçlarıdır: kullanılan mod ve limitler ortam kaydına eklenir. Eşleştirilmiş deneyde dış araçlar sabit tutuluyorsa sonuç yalnız uygulama gözlemlenebilirliğinin ek yükünü gösterir; tüm izleme yığınının maliyetiymiş gibi sunulmaz. %3 sınırı ölçülmeden sağlandı denmez.

## Yeni bilgisayara devir

`Complete-Technical-Closure.ps1` başarılı olduğunda masaüstünde oluşturduğu `YM491-19Aralik-Hazir-<SHA>.zip` götürülür. Paketteki `KUR.cmd`, tam SHA'lı Git bundle kaynağını geri yükler; eski QA dalını indirmez. Kurulum ve araç listesi `tests/portable/OKU.txt` içindedir. Resmî koşularda bütün protokollerde aynı ve en az 30 saniye istemci timeout'u uygulanır.
