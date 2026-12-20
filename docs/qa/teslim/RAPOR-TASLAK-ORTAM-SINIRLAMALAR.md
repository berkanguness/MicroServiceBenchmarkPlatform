# Final rapor taslağı • Bölüm 8 (Deney ortamı) ve Bölüm 13 (Sınırlamalar)

20 Aralık 2026 taslağı. Yalnız kayıtlarla doğrulanmış bilgiler kullanıldı. Resmî seri tamamlanırsa köşeli parantezli cümleler güncellenir.

## 8. Deney ortamı

Deneyler iki bilgisayarlı düzende yürütüldü. Servisler, veritabanı ve izleme bileşenleri denetleyici makinede, yük üreticisi ayrı bir makinede çalıştı. Böylece yük üreticisinin işlemci ve bellek tüketimi ölçülen servislerle aynı kaynakları paylaşmadı.

| Rol | Donanım ve yazılım |
|---|---|
| Denetleyici ve servisler | AMD Ryzen 5 5600H (6 çekirdek, 12 iş parçacığı), işletim sistemine görünen 13,9 GiB RAM, Windows 11 Pro, Docker Engine 29.10.2 |
| Yük üreticisi | Acer Nitro AN515-55, Intel Core i5-10300H, 8 GB RAM, k6 v2.3.0 |
| Bağlantı | Aynı yerel ağ; denetleyici Wi-Fi ile bağlı (üreticinin bağlantı türü kayıtlı değil). HTTP (REST, GraphQL) 8080, gRPC 9091 portu, Windows `portproxy` yönlendirmesiyle |

Servis sürümü `f5230d954ab7648b193c6ca5fe98eafeef62e755`, test kaynağı `974c54a2bebb48a5c5a734759d50785edd4bc345` olarak sabitlendi. Veri kümesi 1.000 hasta, 10.080 rapor ve 100.800 kalemden oluşur; SHA-256 özeti `a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d`. Yedi konteynerin imaj özeti ile CPU ve bellek sınırları onay kaydıyla karşılaştırıldı ve eşleşti. Laboratuvar servisi 2 CPU ve 1 GiB bellekle sınırlandı.

Denetleyici her koşuda yük üreticisine beş saniyede bir canlılık sinyali gönderdi. Sinyal 25 saniye kesilirse üreticideki k6 süreci durduruldu. Üretici ve denetleyici kendi kaynak eşiklerini izledi. Bellek, sayfalama, işlemci veya toparlanma eşiklerinden biri aşıldığında koşu durduruldu ve geçersiz sayıldı. Ham sonuç, özet ve telemetri dosyaları SHA-256 özetleriyle denetleyiciye aktarıldı ve doğrulandı.

Ağ gecikmesi ve bant genişliği ayrıca ölçülmedi.

## 13. Sınırlamalar

- **Tek makinede üretici kapasitesi.** İlk denemelerde yük üreticisi ile servisler aynı bilgisayardaydı. 50 sanal kullanıcıda REST ve GraphQL koşuları 150 saniye tamamlandı, gRPC koşularının tamamı ana makine işlemci doygunluğu nedeniyle durduruldu. Bu düzende üreticinin servislerle kaynak yarışı dışlanamadığı için iki makineli düzene geçildi.
- **Üretici belleği.** Yük üreticisinde 8 GB RAM vardır. İki makineli REST 50 sanal kullanıcı denemesi 101. saniyede sürekli sayfalama eşiği aşıldığı için durduruldu. Sayfalamanın nedeni belirli bir uygulamaya bağlanamadı. [Acer incelemesinin sonucu eklenecek.]
- **Ağ yolu.** Servislere erişim Windows yönlendirmesine bağlıdır. 20 Aralık'ta yönlendirmenin dinlemediği bir dönem tespit edildi ve düzeltildi. Aynı gün başlatılan iki kısa doğrulama koşusu başarısız oldu ve geçersiz sayıldı; yönlendirme kesintisiyle ilişkisi kanıtlanmadı.
- **Kablosuz ağ.** Denetleyici kablosuz bağlantılıdır. Ölçülen süreler yerel ağın gecikmesini ve değişkenliğini içerir. Bu katkı ayrıca ölçülmediği için süreler yalnız servis işlem süresi olarak yorumlanamaz.
- **Örneklem.** Planlanan tasarım her karşılaştırma için üç bağımsız tekrardır. Bu, anlamlılık testi için küçük bir örneklemdir; sonuçlar betimsel olarak sunulur.
- **Resmî seri.** [Resmî seri tamamlanmadıysa:] Teslim tarihine kadar kabul kurallarını geçen resmî karşılaştırmalı koşu elde edilmedi. Bu nedenle protokoller arasında gecikme, işlem hızı veya kaynak maliyeti karşılaştırması raporlanmadı. Toplam 69 koşu kaydının 20'si geçersiz, 48'i hazırlık ve pilot kanıtıdır; ayrıntılar kanıt kabul tablosundadır.
- **Kapsam.** S1 senaryosu ilk gereksinim belgesindeki vital veri yerine hasta özetini kullanır. Bu fark gereksinim izlenebilirliğinde açıkça belirtilmiştir.
- **Genellenebilirlik.** Sonuçlar bu donanım, veri dağılımı ve konteyner sınırları için geçerlidir; başka ortamlara doğrudan genellenemez.
