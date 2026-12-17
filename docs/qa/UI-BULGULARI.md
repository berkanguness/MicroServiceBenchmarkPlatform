# UI/E2E QA Bulguları - 15.12.2026

Playwright: 11 test, 7 başarılı, 4 başarısız.
Tek Chromium worker, localhost, 40.9 saniye.

## Açık bulgular

| ID | Öncelik | Bulgu |
|---|---|---|
| T03 | Orta | Arama değiştiğinde önceki hasta detayı ekranda kalıyor. |
| T05 | Yüksek | Performans ekranında GraphQL ve gRPC seçenekleri eksik. |
| T06 | Yüksek | Laboratuvar ekranı API verisi yerine sabit örnek kayıtlar gösteriyor. |
| T09 | Düşük | Türkçe arayüzde HTML lang değeri en olarak tanımlanmış. |

## Kaynak kod incelemesinden ek bulgu

Hasta kayıt formu kalıcı veritabanı kaydı yapmadan başarı mesajı gösteriyor.
Bu bulgu henüz otomatik test ile doğrulanmadı.

## Başarılı kontroller

- REST API ve PostgreSQL veri tutarlılığı
- Ana sayfa ve laboratuvar ekranı
- Küçük REST performans ekranı akışı
- Geçersiz arama
- Responsive görünüm kontrolü

Negatif kontrol beklenen şekilde sonuçlandı.
Konsol kontrolünün kapsamı ayrıca iyileştirilecek.

## Ekipten beklenen

Frontend bulgularının değerlendirilmesi ve düzeltme sonrası yeniden test edilmesi.

Frontend kaynak koduna QA tarafından müdahale edilmedi.
Bu çalışma resmi k6 performans ölçümü değildir.

## 16 Aralık 2026 • yerel doğrulama

Aynı frontend kaynaklarıyla 11 kontrolden 7 geçti. Altısı işlevsel kontrol, biri kontrollü negatif denetimdir. Test bazında konsol ve ağ kayıtları bağımsız tutuldu. T03 filtrelenen liste ile açık detayın ayrışması, T05 protokol seçenekleri, T06 API'den alınan ilk hasta adına karşılık satır bulunamaması ve T09 html lang=en tekrarlandı. İlk başarısız beklentiden sonraki kontroller hakkında çıkarım yapılmadı.

T04 ilk çalışmada ölçüm profilindeki CORS kısıtı nedeniyle 10 tarayıcı isteği başarısız olmasına rağmen ekran tamamlanmış göründü. Test artık iki uç için beşer adet HTTP 200 ve canlı sonuç bekliyor. [UI profilinde](../../tests/ui/README.md) 10/10 başarılı. T04'ü açık frontend hatası olarak saymıyoruz. T01 doğrudan PostgreSQL ile API eşleşmesini ayrıca doğruladı.
