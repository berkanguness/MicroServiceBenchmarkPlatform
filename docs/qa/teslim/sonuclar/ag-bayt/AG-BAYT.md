# S2 ağ yükü ve bayt tablosu

Yeni ölçüm yoktur; doğrulanmış koşuların mevcut kayıtlarından üretildi (`make-bytes.mjs`). Değerler protokol başına koşu medyanıdır; **n** gerçek koşu sayısıdır.

| Grup | İş yükü | Protokol | n | Yanıt gövdesi (bayt, k6 `qa_http_response_body_bytes`) | k6 alınan / iterasyon (bayt) | k6 gönderilen / iterasyon (bayt) | Docker RX+TX / başarılı işlem (bayt, **tahmin**) |
|---|---|---|---|---:|---:|---:|---:|
| group-2 | S2 50 VU (kampanya 07b20776) | rest | 3 | 118.970 | 119.134 | 102 | 213.229 |
| group-2 | S2 50 VU (kampanya 07b20776) | graphql | 3 | 121.203 | 121.350 | 431 | 216.437 |
| group-6 | S2 50 VU (kampanya 714aeb2c, tek koşu) | rest | 1 | 118.970 | 119.163 | 102 | 213.986 |
| group-6 | S2 50 VU (kampanya 714aeb2c, tek koşu) | graphql | 1 | 121.203 | 121.353 | 431 | 216.445 |
| group-3 | S9: S2 işlemi, sabit 50 istek/s | rest | 3 | 118.970 | 119.209 | 102 | 206.708 |
| group-3 | S9: S2 işlemi, sabit 50 istek/s | graphql | 3 | 121.203 | 121.442 | 431 | 222.406 |
| group-3 | S9: S2 işlemi, sabit 50 istek/s | grpc | 3 | — | 45.254 | 92 | 133.333 |
| group-7 | S2b: GraphQL alan seçimi | graphql | 3 | 49.700 | 49.860 | 321 | 141.633 |

## Ölçümlerin kapsamı ve birimi

- **Yanıt gövdesi:** k6'nın ölçüm penceresinde başarılı yanıtların HTTP gövde uzunluğu (bayt). Başlıklar dahil değildir. gRPC için k6 betiği gövde boyutunu kaydetmez; bu sütun gRPC'de boştur.
- **k6 alınan / gönderilen:** k6'nın yerleşik `data_received` ve `data_sent` sayaçları (Acer'da, istemci tarafında), koşunun tamamı (ısınma dahil) bölü toplam iterasyon. HTTP başlıklarını ve gRPC/HTTP/2 çerçevelemesini içerir; TCP/IP başlıklarını içermez. Gövde boyutuna eşit değildir.
- **Docker RX+TX:** `lab-result-service` konteynerinin ağ arayüzü sayaçlarından analiz betiğinin yaptığı **tahmin**; servisin veritabanı trafiğini de içerir. Yük ağı trafiği olarak sunulmamalıdır.
- **İstek gövdesi:** ayrı bir metrik olarak kaydedilmedi; istemci tarafı gönderilen bayt sütunu isteği başlıklarıyla birlikte gösterir.
- **Serileştirme süresi:** ayrı ölçülmedi (S13 plan dışı). Sayı verilmez; sınırlılıktır.

## Karşılaştırmalar

- **Aynı alanlar, üç protokol:** group-3 (S9). Üç protokol de S2 işlemini aynı sabit hızda çalıştırdı.
- **GraphQL alan seçimi:** group-7 (S2b), aynı işlemin daraltılmış alan kümesi. group-2 ile karşılaştırılırken iki ayrı kampanya olduğu unutulmamalıdır.
- **group-6:** REST ve GraphQL'de birer koşu; tekrar sonucu değildir, yayılım hesaplanamaz.
