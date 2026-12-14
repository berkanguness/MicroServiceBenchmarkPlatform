# YM491 • QA rapor metni ve jüri provası

## Giriş

Laboratuvar sonuçlarının bir istemciye iletilmesinde kullanılan arayüz, aktarılan alanları, bağlantı davranışını ve servislerin yaptığı işi etkileyebilir. Araştırmanın temel sorusu, aynı veri ve aynı işlev korunduğunda REST, GraphQL ve gRPC ile sunulan hizmetlerin gecikme, başarı, aktarım ve kaynak maliyetlerinin yük altında nasıl değiştiğidir. İkinci soru, kısmi alan seçimi ile bağlantı kullanımının bu ilişkiye ne ölçüde katkıda bulunduğudur.

## Literatür ve tasarım gerekçesi

[Śliwa ve Pańczyk](https://ph.pollub.pl/index.php/jcsi/article/view/2744) üç arayüz yaklaşımının karşılaştırılması için bir örnek sunar. [IEEE 10664091](https://ieeexplore.ieee.org/abstract/document/10664091) iletişim verimliliği çerçevesinde REST ve gRPC’yi ele alır. Bu çalışmada iş yükü eşleşmesi, serileştirme süresinin ayrıştırılması ve ağ koşullarının denetlenmesi karşılaştırmanın temelini oluşturur. Seçili GraphQL alanlarını aynı protokolün tam yanıtıyla karşılaştırmak, taşınan veri miktarındaki değişimin etkisini incelemeyi sağlar. [Teknik kaynakların sınırları](BENCHMARK-ARASTIRMA-VE-KAYNAKLAR.md) ayrıca kaydedilmiştir.

## Metodoloji

Bağımsız deney birimi, belirtilen başlangıç durumundan yürütülen tek protokol koşusudur. Aynı koşudaki istekler bağımsız deney tekrarı sayılmaz. Her karşılaştırma üç bağımsız tekrar içerir. Deney sırası tekrarlar arasında döner. Eşitlik kontrolünde hasta kimliği, raporlar, sıralama, alanlar ve değerler karşılaştırılır. Yalnız sözleşmenin izin verdiği kimlik gösterimi farklılıkları normalize edilir. Hedef veri setinde 1.000 hasta, 10.080 rapor ve 100.800 kalem vardır.

S1 için 200 sanal kullanıcı altında 30 saniye ısınma ve 120 saniye ölçüm öngörülür. Vital sorgusuna ilişkin kapsam kararı bekleniyor. S2 aynı hastanın 100 raporundaki 1.000 kalemi döndürür. S2b yalnız test adı ve sonucu alanlarını seçer. Karma yüklerde gerçekleşen işlem dağılımı da raporlanır. S9 başlangıç hızını, S10 bağlantı kullanımını değiştirir. Kapalı kullanıcı modeli ile sabit geliş hızı modeli ayrı değerlendirilir. Diğer koşullar [deney planında](DENEY-PLANI.md) tanımlanmıştır.

Her koşu için ortalama, medyan, p90, p95, p99, toplam ve başarılı işlem/s, hata, timeout ve tamamlanamayan işlem sayıları ayrı kaydedilir. Üç tekrarın yüzdelikleri için medyan, aralık, örnek standart sapma ve ortalamaya göre yüzde değişim katsayısı verilir. Eksik gözlem ayrı işaretlenir. Başarısız koşular dışlama gerekçeleri ile saklanır. İzleme deneyinde eşlenmiş beş çift kullanılır.

## Deney ortamı

Hazırlık için kullanılan cihaz Acer Nitro AN515-55, Intel i5-10300H, 8 GB RAM, Docker Desktop/WSL2 ve k6 v2.3.0 ile çalışıyor. Resmî ortam kayıtları ayrıca belgelenecek. Onaylı kayıt, backend ve QA sürümleri, servis imajları, kaynak sınırları, veri bütünlüğü, izleme durumu ve zaman eşleme kanıtlarını kapsamalıdır.

## Bulgular

Resmî veri bekleniyor. Otomatik rapor çıktıları aşağıdaki sırayla eklenir.

|Araştırma sorusu|Kaynak|Raporlama kuralı|
|---|---|---|
|Aynı işte gecikme ve kapasite|report.md, group-*/metrics.md ve SVG|Aynı koşullar, tekrar sayısı ve hata oranı birlikte|
|VU arttığında başarılı işlem/s|scale-*|Üç bağımsız tekrarı tamamlanmış basamaklar|
|Host ve servis maliyeti|run-audit.json, resource-monitor.json|CPU saniyesi, tepe bellek, RX/TX ve başarı sayısı|
|İçerik ve aktarım|S7 ve S13 harici denetim tablosu|HTTP gövdesi, Protobuf boyutu, ağ ve encode süresi ayrı|
|Doygunluk ve toparlanma|S8 faz tablosu, S8b/c kanıtı|Zaman penceresi, Hikari, readiness ve bütünlük birlikte|
|İzleme maliyeti|monitoring metrics.md ve p95MsPct.svg|Beş çift ve eşik kararı protokol başına|

## Tartışma

Hata oranı yükselirken gecikmenin düşmesi erken hata yanıtlarından kaynaklanabilir. Bu nedenle başarılı aktarım hızı ve hata dağılımı birlikte incelenecek. Hikari kuyrukları, PostgreSQL bekleme süreleri ve JVM olayları eşzamanlı gözlenirse alternatif açıklamalar sıralanacak. Nedensellik ancak ilgili değişkenin izole edildiği deneylerle tartışılacak.

## Sınırlamalar

İstemci ve servislerin aynı cihazı paylaşması, işletim sistemi sayfalaması ve örnekleme maliyeti sonuçları etkileyebilir. Kısa pilotlarda tek kaynak örneği görülebilir. Bu örnek sürekli CPU kullanımını temsil etmez. Docker sayaçlarının yuvarlanması düşük trafikte hassasiyeti azaltır. Üç tekrar küçük bir örneklemdir. Deneylerin sonuçları başka donanımlara veya veri dağılımlarına doğrudan genellenemez.

## Sonuç ve kaynakça

Nihai sonuç, yalnız doğrulanmış kampanya ve kabul kayıtları geldikten sonra yazılacak. Ön çalışmaların katkısı, çalıştırma ve kanıt denetiminin hazırlanmasıdır. Protokol sıralaması yapılmamıştır.

Kaynaklar [araştırma dosyası](BENCHMARK-ARASTIRMA-VE-KAYNAKLAR.md), Gereksinim Analizi Rev.2, Talimat Rev.2 ve İlerleme Raporu olarak [matriste](GEREKSINIM-IZLENEBILIRLIK-MATRISI.md) izlenir.

## Azra'nın sunum akışı ve demo • 4 dakika

1. **0:00–0:35 · Araştırma sorusu.** “Aynı hasta için aynı bilgileri istediğimizde üç protokolün yük altında nasıl davrandığını ölçüyoruz.” S2 tam alan ve S2b seçili alan örneğini göster.
2. **0:35–1:20 · Eşdeğerlik.** Readiness, sürüm, seed ve checksum kanıtını aç. Kimlikleri maskele. Smoke doğrulamasındaki aynı yanıt ve negatif kontrolleri göster.
3. **1:20–2:05 · Tasarım.** Isınmayı, ölçümü ve bağımsız tekrarları zaman çizgisinde anlat. Plan-only çıktısında 156 doğrudan ve 174 koşullu satırı göster.
4. **2:05–3:05 · Demo.** Aylin ile protokol değişimini ve sonuç ekranını göster. Canlı yüksek yük başlatma. Onaylı bir koşu varsa run ID üzerinden grafiğe ve ham kayda geç. Yoksa pilot etiketini göster ve performans iddiasında bulunma.
5. **3:05–4:00 · Güvenilirlik.** Kaynak korumasını, dışlanan koşu örneğini ve eşlenmiş izleme maliyetini açıkla. Sunumda neden p99, neden üç tekrar ve neden hata oranı sorularını yanıtla.

**Yedek akış.** Ağ veya servis kesilirse yerel doğrulama kaydı ve planı aç. Kayıt tarihini ve ortam sınırlamasını sözlü belirt. Ekranda hasta bilgisi, erişim anahtarı veya kişisel dosya yolu gösterme.
