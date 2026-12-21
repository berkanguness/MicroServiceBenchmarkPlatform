# QA yöntemi, sonuçlar ve sınırlılıklar — rapora hazır metin

Hazırlayan: Azra Tunçsezen (k6 yük testleri, kalite kontrol, performans analizi). 21 Aralık 2026. Bu metin Berkan'ın final raporuna doğrudan alınabilir. Sayılar `sonuclar/analiz/report.md`, `sonuclar/izleme-ek-yuku/`, `sonuclar/istemci-iptali/DEGERLENDIRME.md` ve `GECE-RAPORU.md` kayıtlarından alınmıştır; kaynakta olmayan değer yazılmamıştır. Metnin hazırlanmasında yapay zekâ desteği kullanılmıştır (beyan: `KATKI-SAHIPLIGI-VE-YZ-BEYANI.md`).

---

## 1. Yöntem

**Ortam.** Ölçümler iki makinede yapılmıştır. Servisler (REST, GraphQL, gRPC uç noktalarını sunan Spring Boot uygulaması ve PostgreSQL) bir makinede Docker üzerinde çalışmış, k6 yük üreticisi ikinci bir makineden yerel ağ üzerinden yük göndermiştir. Böylece yük üreticisinin işlemci ve bellek kullanımı ölçülen servisle aynı makineyi paylaşmamıştır. Bütün resmî koşularda aynı backend sürümü (`f5230d954ab7648b193c6ca5fe98eafeef62e755`) ve aynı sentetik veri kümesi (SHA-256 `a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d`) kullanılmış; veri kümesinin bütünlüğü her koşudan önce ve sonra doğrulanmıştır.

**Koşu düzeni.** Süre ve tekrar sayısı senaryoya göre değişir; değerler kayıtlı planlardan alınmıştır:

| Ölçüm | Isınma (ölçüm dışı) | Ölçüm süresi | Protokol ve tekrar |
|---|---|---|---|
| 56 doğrulanmış ana performans koşusu (S1 50/200/500 VU, spike, S2, S9, S2b) | 30 s | 120 s | Gruba göre değişir: S1 50, 200, 500 VU, spike ve S9'da üç protokol × 3; S2 50 VU kapalı modelde (`07b20776`) REST ve GraphQL × 3, gRPC yok; S2 kampanya `714aeb2c` (group-6) REST ve GraphQL × **1** (tek koşu, tekrar sonucu değildir); S2b yalnız GraphQL × 3 |
| İzleme açık/kapalı ek yükü | 30 s | 120 s | Üç protokol × 5 eşleştirilmiş çift (açık ve kapalı kol); geçersiz çift başına bir tekrar |
| İstemci iptali | — | Taban 10 s, iptal fazı 30 s, sonraki istekler 20 s | Üç protokol × 3 |
| S8b, yük altında DB kesintisi | 30 s | **300 s** (kesinti ölçümün 60. saniyesinde, 10 s) | Üç protokol × 3 |

Tekrarlı gruplarda protokol sırası tekrarlar arasında döndürülmüştür. Her kampanya başlamadan önce kod sürümü, yük betiklerinin özet değerleri (hash) ve kampanya onayı kayda geçirilmiş; sonuçlar bu sürümlerle ilişkilendirilmiştir.

**Kaynak güvenliği ve geçerlilik.** Ölçümün yük üreticisinin ya da sunucunun kaynak sınırına takılarak bozulmasını önlemek için her iki makinede 5 saniyede bir bellek, sayfalama (paging) ve işlemci örneklenmiş, önceden sabitlenmiş eşikler aşıldığında koşu durdurularak geçersiz sayılmıştır. Eşikler ölçüm sırasında değiştirilmemiştir. Geçersiz koşular silinmemiş, gerekçesiyle saklanmıştır (56 doğrulanmış, 10 geçersiz resmî koşu).

**Projeden sapmalar (ekip onaylı).**
- Senaryo 1 ve yüksek yük koşularında üç protokole eşit 0,5 saniye düşünme süresi uygulanmıştır. Bu nedenle 200 VU ve 500 VU koşuları açık uçlu kapasite (doyum) testi değil, sabit davranışlı kullanıcı yüküdür.
- Senaryo 2'nin üç protokollü karşılaştırması, gRPC'nin 50 VU kapalı modelde yük üreticisini doyurması nedeniyle sabit hızlı (saniyede 50 istek) açık modelde yapılmıştır (S9).

## 2. Sonuçlar

**Gecikme ve verim.** Tekrarlar arası medyanlar (`report.md`):

| Senaryo | Protokol | n | p95 medyan (ms) | p99 medyan (ms) | Başarılı işlem/s medyan |
|---|---|---|---|---|---|
| S1, 50 VU | REST / GraphQL / gRPC | 3 / 3 / 3 | 11 / 11 / 11 | 13 / 14 / 16 | 98,4 / 98,3 / 98,3 |
| S1, 200 VU | REST / GraphQL / gRPC | 3 / 3 / 3 | 12 / 15 / 17 | 20 / 29 / 49 | 393,6 / 392,4 / 392,4 |
| S1, 500 VU | REST / GraphQL / gRPC | 3 / 3 / 3 | 20 / 17 / 20 | 62 / 55 / 53 | 977,2 / 978,1 / 978,4 |
| Spike 50→500→50 VU | REST / GraphQL / gRPC | 3 / 3 / 3 | 10 / 14 / 11 | 13 / 28 / 30,3 | 396,1 / 394,9 / 395,6 |
| S2, 50 VU kapalı model | REST / GraphQL | 3 / 3 | 438 / 546 | 763 / 699,9 | 163,3 / 143,5 |
| S2, sabit 50 istek/s (S9) | REST / GraphQL / gRPC | 3 / 3 / 3 | 17 / 16 / 25 | 32 / 18 / 29 | 50 / 50 / 50 |
| S2b, GraphQL alan seçimi | GraphQL | 3 | 315 | 404 | 242,8 |

Hata oranı 56 doğrulanmış ana performans koşusunun hepsinde %0'dır. S8b'nin geçerli koşularındaki hatalar bu orana dahil değildir; bunlar kasıtlı DB kesintisinden kaynaklanır ve aşağıdaki S8b paragrafında ayrıca, kesinti öncesi ve kesintiden itibaren diye ayrılarak verilmiştir. Düşük yükte üç protokolün p95 değerleri birbirine yakındır; farklar asıl olarak p99 kuyruğunda ve tekrarlar arası değişkenlikte görülmektedir (ör. S1 200 VU'da gRPC p99 CV %68,6). Ana performans gruplarında tekrar sayısı en fazla üç (group-6'da bir) olduğundan istatistiksel anlamlılık iddia edilmemiştir.

**Senaryo 2 ağ yükü.** Yanıt gövdesi boyutu ile toplam ağ trafiği ayrı ölçüm kapsamlarıdır ve birbirine eşitlenmemiştir; ayrıntı `sonuclar/ag-bayt/AG-BAYT.md`'dedir. Aynı alanları döndüren karşılaştırmada GraphQL yanıt gövdesi REST'ten yaklaşık %2 büyüktür (121.203 B / 118.970 B); alan seçimiyle (S2b) GraphQL gövdesi 49.700 B'a düşmüştür.

**İzleme ek yükü (Talimat adım 10, Gereksinim §3.3).** Uygulama içi izleme (Spring Actuator Prometheus uç noktası ve Micrometer kaydı) açık ve kapalı iki kolla, aynı backend, veri kümesi ve saniyede 200 istek sabit yükle, protokol başına beş eşleştirilmiş çiftle ölçülmüştür. Karar kuralı ilk koşudan önce kayda geçirilmiştir (p95 ve CPU-saniye için çiftler arası medyan farkı ≤ %3). Sonuç: GraphQL'de CPU ek yükü %0,9 ile sınırın altında kalmış, REST'te %12,5 ile sınırı aşmıştır; gRPC'de beş geçerli çift elde edilemediği için karar verilememiştir. p95 farkının medyanı üç protokolde de 0'dır. **%3 sınırı sağlanmamıştır.** Çift içi farkların geniş yayılımı (REST'te −%8,9 ile +%23,7 arası) ve REST çiftlerinin hepsinde kapalı kolun önce koşmuş olması, sonucun sıra etkisine duyarlı olabileceğini düşündürmektedir; bu bir hipotezdir ve sonuç önceden kayıtlı kurala göre verilmiştir. Prometheus sunucusu ve Grafana gibi dış bileşenlerin ek yükü bu deneyin kapsamında değildir.

**İstemci iptali (İlerleme Raporu §6).** İstemcinin, taban gecikmenin yarısı kadar bir zaman aşımıyla istekleri bıraktığı düşük yüklü bir deneme üç protokolde üçer kez yapılmıştır. Dokuz denemenin hiçbirinde bağlantı sızıntısı, iptal sonrası hata ya da 5 saniyeyi aşan bağlantı havuzu boşalması görülmemiştir (boşalma 0,5–0,6 s). Önceden kayıtlı "iptal sonrası tam 100 başarılı istek" ölçütü ise yedi denemede 101 başarılı istek sayıldığı için sağlanmamış, bu nedenle kural sonucu **sağlanmadı** olarak raporlanmıştır. GraphQL servisi istemci iptalini ayrı bir hata koduyla kaydetmediğinden bu protokolde sunucu tarafı iptal gözlenememiş ve **doğrulanmamıştır**.

**Yük altında veritabanı kesintisi ve toparlanma (S8b, İlerleme Raporu §6).** Saniyede 200 istek sabit yük altında (30 s ısınma + 300 s ölçüm), ölçümün 60. saniyesinde PostgreSQL konteyneri durdurulmuş ve tam 10 saniye sonra yeniden başlatılmıştır. Kurallar ilk denemeden önce kayda geçirilmiştir: kesinti 10 s, ilk başarılı yanıt ≤ 60 s, kalıcı toparlanma ≤ 180 s (her 30 s penceresinde hedefin ≥ %90'ı başarılı, hata+düşen < %1), veri kümesi öncesi ve sonrası aynı. Üç protokolde üçer tekrar (9/9) geçerli olarak tamamlanmış ve hepsi kuralı sağlamıştır; gereksinim **sağlanmıştır**. Ölçülen kesinti 10,01–10,08 s, veritabanının yeniden başlatılmasından sonraki ilk başarılı yanıt 0–0,64 s, PostgreSQL'in sağlıklı raporlanması ~5,3–5,4 s olmuştur. Kalıcı toparlanma her denemede başlatma anından itibaren sağlanmış (0 s), servis hiçbir denemede yeniden başlamamış ve veri kümesi değişmemiştir. Kesinti ve sonrasında deneme başına 1.987–2.136 başarısız işlem ve düşen iterasyon oluşmuştur (REST'te HTTP 503). Bunlardan ayrı olarak, DB durdurulmadan önceki ölçüm bölümünde deneme başına 53–82 başarısız işlem ve düşen iterasyon görülmüştür; bunlar kesintiye atfedilmemiştir ve nedenleri belirlenmemiştir. Gece yapılan ilk seride çalıştırıcı hatası nedeniyle kesinti uygulanmamış, dokuz deneme geçersiz sayılmıştır; bu bir uygulama hatası değildir. Daha önce düşük yükte yapılan resmî olmayan denemede toparlanma 0,9 s'dir. **S8b resmî S8 kampanya sonucu değildir.**

## 3. Sınırlılıklar

1. **Kapasite (doyum) ölçülmedi.** Düşünme süresi ve sabit hızlı model nedeniyle protokollerin en yüksek işlem/s kapasitesi belirlenmemiştir; RPS amacı kısmen karşılanmıştır.
2. **Serileştirme süresi** ayrıca ölçülmemiştir; Senaryo 2'de yalnız uçtan uca gecikme ve bayt değerleri vardır.
3. **gRPC Senaryo 2** 50 VU kapalı modelde üretilemediğinden üç protokollü Senaryo 2 karşılaştırması sabit hızlı modeldedir.
4. **Tek makineli sunucu ve sınırlı bellekli yük üreticisi.** Yük üreticisinde işletim sistemi bakım görevleri (depolama iyileştirici, Windows bileşen hizmeti) sayfalama artışına yol açmış; bu dönemlere denk gelen koşular güvenlik eşikleriyle durdurulup geçersiz sayılmış, bakım pencereleri dışında yeniden koşulmuştur.
5. **Tekrar sayısı** en fazla üçtür; bir grupta (S2, kampanya `714aeb2c`) REST ve GraphQL için yalnız birer koşu vardır ve bu grup tekrar sonucu olarak sunulmamıştır.
6. **CPU ve RAM** işlem başına değerleri Docker istatistiklerinden yapılan tahminlerdir.
7. **İzleme ek yükü** yalnız uygulama içi izleme için ölçülmüştür; gRPC için karar verilememiştir.
8. **Grafana ekran görüntüleri** ölçüm sonrası geçmiş zaman aralıklarından alındı (`sonuclar/grafana/`). Teslimde yedi dönemin konteyner CPU/bellek/ağ görüntüleri ile S1 500 VU uygulama CPU/bellek görüntüsü vardır (toplam 8 PNG). Panel içeriği tamamen boş olan altı k6 pano görüntüsü inceleme sonrası çıkarıldı. Tutulan 500 VU k6 panosundaki p95/p99 ve canlı istek/s panelleri de veri içermez; iki makineli resmî koşular yerel canlı aktarıcıya veri göndermedi. Resmî gecikme ve işlem/s değerleri k6 özetlerinden üretilen tablo ve grafiklerdedir.
9. **S8b kesinti öncesi hatalar:** Her S8b denemesinde DB durdurulmadan önce 53–82 başarısız işlem/düşen iterasyon görülmüştür; nedeni belirlenmemiştir ve kesintiye atfedilmemiştir.
10. **Açıklanamayan sayım sapmaları:** Sabit hızlı senaryolarda bazı koşularda beklenen işlem sayısından bir eksik ya da bir fazla işlem sayılmıştır (ör. 23.999/24.000, 101/100). Nedeni belirlenmemiştir; önceden kayıtlı kurallar gereği bu koşular geçersiz ya da başarısız sayılmıştır.

## 4. Belge gereksinimlerine göre durum

Üç asıl belgeye (Talimat Şablonu Rev.2, Gereksinim Analiz Belgesi Rev.2, İlerleme Raporu) göre gereksinim → sorumlu → kanıt → açık iş → sonuç eşleştirmesi `KAPSAM-ESLESTIRME-AZRA.md`'dedir. Özet: senaryo ölçümleri (50/200/500 VU, spike, S2, S2b) ve analiz tabloları tamamlanmış; izleme ek yükü sınırı ve istemci iptali kuralı sağlanmamış; yük altında DB kesintisi ve toparlanma (S8b) üç protokolde 3/3 sağlanmış (resmî S8 değildir); kapasite ve serileştirme süresi sınırlılık olarak beyan edilmiştir.
