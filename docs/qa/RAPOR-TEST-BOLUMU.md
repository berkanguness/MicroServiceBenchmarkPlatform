# Final raporu için test yöntemi ve sonuç düzeni

Durum: yöntem/sonuç şablonu hazır; gerçek deneyler ve final raporu tamamlanmadı. Takip #35. 20 Kasım ilerleme raporu ayrı bir teslimdir; bu dosya onun gönderildiğini kanıtlamaz.

## Yöntem metni

Bu çalışmada REST, GraphQL ve gRPC arayüzleri ortak iş mantığı ve aynı sentetik veri kümesiyle karşılaştırılacaktır. k6 doğrudan LabResultService'e istek gönderecek; BFF ve kullanıcı arayüzü ölçümleri ayrı ele alınacaktır. Her protokolün aynı alanları ve kayıtları döndürdüğü doğrulandıktan sonra yük testlerine geçilecektir. S1 senaryosu 200 sanal kullanıcı ile 120 saniye ölçüm içerir. Isınma ölçüm penceresinin dışındadır. S2 senaryosu bir hastanın 1000 tahlil kalemini içerir. GraphQL alan azaltma deneyi S2b olarak ayrıca raporlanacaktır.

Koşuların sürümü, veri checksum'ı, çalışma ortamı, kaynak sınırları, tekrar ve sıra bilgisi saklanacaktır. Gecikme p95/p99, toplam/başarılı işlem/s ve hata oranı ile CPU, RAM ve ağ metrikleri incelenecektir. Yanıt gövdesi boyutu ile ağ trafiği ayrı ölçülerdir. Nihai yöntem metni, deney planı ekipçe kesinleştikten sonra geçmiş zamanla gerçek uygulamaya göre güncellenecektir.

## Sonuç tabloları

Şu anda aşağıdaki tabloların hiçbirinde gerçek sonuç yoktur. Ölçülmeyen değere 0 yazılmaz.

| runId / tarih | Commit / checksum | Protokol / senaryo | VU / süre / ısınma | Tekrar / sıra | Geçerlilik ve kanıt |
|---|---|---|---|---|---|

| runId | p95 ms | p99 ms | Toplam RPS | Başarılı RPS | Hata % | Eksik işlem | Ham sonuç bağlantısı |
|---|---|---|---|---|---|---|---|

| runId | CPU ölçüm tanımı ve değer | RAM MiB | Ağ giriş/çıkış ve kapsam | Yanıt gövdesi baytı | Telemetri aralığı |
|---|---|---|---|---|---|

| Kontrol | Beklenen | Gerçek sonuç | Kanıt | Durum |
|---|---|---|---|---|
| Üçlü veri eşdeğerliği | Ortak alanlar aynı | Çalıştırılmadı | Yok | Servis/ortam bekliyor |
| DB kesintisi/iptal | Kontrollü hata ve toparlanma | Çalıştırılmadı | Yok | İzole ortam bekliyor |
| İzleme ek yükü | Belirlenen yöntemle en fazla %3 | Ölçülmedi | Yok | Ortam/yöntem bekliyor |
| UI ve runner | Başlatma/durum/sonuç tutarlı | Çalıştırılmadı | Yok | UI/BFF/runner bekliyor |

## Tartışmada korunacak ayrımlar

- Birim ve sentetik test başarısı backend benchmark başarısı değildir.
- Açık PR, main'e alınmış veya gerçek ortamda doğrulanmış sayılmaz.
- Başarısız/doymuş koşular yok sayılmaz; başarılı koşu CSV'sinden ayrı incelenir.
- S2b az alan istediği için tam S2 ile eşdeğer iş yükü sonucu değildir.
- Tekrarlar ve değişkenlik sunulmadan protokolün genel üstünlüğü iddia edilmez.
- Docker Desktop tüm ortam ağ metriği servis bazlı tüketim diye sunulmaz.
- Kaynak sınırlaması, k6 yükü, cache, TLS/sıkıştırma ve bağlantı davranışı kaydedilir.

Final raporu öncesinde test sonuçları, ortam kayıtları, grafikler, gerçek sınırlılıklar ve kaynak bağlantıları eklenmelidir. İlerleme raporunun gönderimi ve danışman geri bildirimi ayrıca kayda alınmalıdır.

## 16 Aralık 2026 — Ön doğrulama bulguları

| Pilot | Başarılı/toplam | p95 (ms) | Başarılı RPS | Kabul |
|---|---:|---:|---:|---|
| S2 REST | 19/19 | 33.50 | 1.9 | Evet |
| S2b GraphQL | 25/25 | 62.20 | 2.5 | Evet |
| S2 GraphQL | 20/20 | 44.15 | 2.0 | Hayır: sustained-paging |

Bu değerler kısa, düşük yük pilotlarına aittir.
Resmi performans karşılaştırmasına dahil edilmez.
S2 ve S2b eşdeğer iş yükleri değildir.
Kaynak baskısı nedeniyle dışlanan koşu silinmez.
Final sonuçları geçerli üç tekrar sonrasında doldurulacaktır.

## 16 Aralık 2026 • telemetri ve kaynak tahminleri

Tek fazlı koşularda uygulama konteynerinin CPU yüzdesi 100'e bölünerek çekirdek eşdeğerine çevrilir. Ardışık ölçümlerin zaman aralıklarıyla ağırlıklandırılan trapez toplamı CPU core-second ve RAM MiB-second tahminlerini verir. Sınırlar iki ölçüm arasındaysa doğrusal interpolasyon kullanılır. Docker RX ve TX farkları ayrı ayrı kontrol edilip toplanır. Bu tahmin konteynerin toplam ağ trafiğini kapsar. Uygulama mesajının serileştirilmiş boyutu ayrıca ölçülmelidir.

Kaynak tahminleri başarılı işlem başına raporlanır. Sayaçların yuvarlanması, örnekleme sıklığı ve toplama süresi belirsizlik kaynaklarıdır. Tam kapsama yoksa değer raporlanmaz. S8'de 300 saniyelik fazlar ve 11 saniyelik geçişler ayrı değerlendirilir. Kısa pilotlarda tam zaman kapsamı elde edilmediğinden protokoller arasında kaynak verimliliği veya üstünlük sonucu çıkarılamaz. Nihai karşılaştırma gerçek ve geçerli tekrarlara bağlıdır.
