# Kanıt yedeği: GitHub'da ve GitHub dışında tutulan kayıtlar (21 Aralık 2026)

Bu belge, QA kanıtlarının nerede durduğunu ve nasıl doğrulandığını kaydeder. Git'te 5 MiB üstü dosya eklememe kuralı değiştirilmedi.

## 1. GitHub'da olanlar

| Kayıt | Konum | Durum |
|---|---|---|
| Teslim paketi (QA metni, kapsam eşleştirmesi, analiz tabloları, kampanya kayıtları, k6 özetleri, Grafana görüntüleri, SHA listeleri) | `azra/final-delivery-20261221`; #76 ve #77 ile main'de, son değişiklikler PR #78'de | GitHub'da |
| Ölçüm kodu (koşuların üretildiği sürümler: `974c54a` (main eşdeğeri `9c25e74`), `2c30cc8`, `2697fa9`, `aac2df6`, `dc6d73a`) | `azra/olcum-20261220`, `azra/olcum-yuksek-20261220`, `azra/s9-warm-validation`; main'de | GitHub'da |
| Kullanılmamış 20 VU planı | `archive/s2-20vu-plan-unused-20261220` (commit `42aeead88f28f9cec1df9df6e664ce63f5cc02ce`, Azra Tunçsezen) | GitHub'da, yalnız arşiv |

**Eksik sürüm kaydının tamamlanması:** `714aeb2c` kampanyasının `qaSha` değeri `974c54a2bebb48a5c5a734759d50785edd4bc345`'tir. Kampanyada beş geçerli koşu (S2: REST 1, GraphQL 1; S2b: GraphQL 3) ve iki geçersiz gRPC denemesi vardır. Bu beş geçerli koşu 56 ana koşunun içindedir. Kaynak: `sonuclar/kampanyalar/714aeb2c.jsonl`.

`974c54a`, önceki yanlış Git kimliğiyle oluşmuş tarihsel kaynak kaydıdır. Main'deki Azra Tunçsezen yazar/committer kimlikli eşdeğeri `9c25e7429cc8c2f398f8f49c061646acd33f42a3`'tür. İki commit'in Git dosya ağacı aynıdır: `72f7081b9e9e49f8c5b5302d9fcfff815be6ab84`. Kampanya kayıtlarının özgün `qaSha` değerleri değiştirilmemiştir.

**20 VU planı hakkında:** Commit, `tests/k6/final-suite.json` içinde S2 ve S2b'yi üç protokolde 20 VU ile koşacak 2 satırlık bir değişikliktir. Plan **hiç koşulmadı**. Ekip bunun yerine saniyede 50 istekli sabit hız planını (S9) onayladı. Kampanya kayıtlarındaki bütün koşular `974c54a`, `2c30cc8`, `2697fa9`, `aac2df6` veya `dc6d73a` sürümleriyle üretildi; hiçbir kayıtta `42aeead` veya eski karşılığı `f585799` geçmiyor. Bu plana ait çalışma klasöründe yalnız iki ön kontrol klasörü var (`20261220-142922-557-load-graphql`, `20261220-142924-040-load-graphql`); bunlarda yük koşusu ve `raw.json` yok. Teslim sonuçları bu plana dayanmıyor ve teslim planı değiştirilmedi. Dal merge edilmeyecek.

## 2. GitHub dışında tutulan büyük ham kanıtlar

**Orijinaller** (silinmedi, değiştirilmedi):
- Resmî 56 koşunun `raw.json` dosyaları: ölçüm çalışma klasörlerinde (`Olcum` 24, `S9-fix` 18, `Yuksek` 9, `QA-674fcb41` 5); toplam 13.354.488.999 bayt.
- Gece ve sabah kanıtları: `C:\Users\Merve\AppData\Local\YM491\Kanit-Arsiv\gece-20261221\` (573 dosya) ve `...\s8b-20261221-sabah\` (95 dosya).

**Envanterle karşılaştırma (21 Aralık, 12:4x):**

| Envanter (GitHub'da) | Dosya | Sonuç |
|---|---:|---|
| `sonuclar/RAW-SHA256.txt` | 56 | 56/56 bulundu, SHA-256 eşleşti; eksik 0, uyuşmazlık 0 |
| `sonuclar/gece-zincir/HAM-ARSIV-SHA256.txt` | 573 | Liste arşivdekiyle aynı; 573/573 eşleşti; listede olmayan dosya yok |
| `sonuclar/s8b-run2/HAM-ARSIV-SHA256.txt` | 95 | Liste arşivdekiyle aynı; 95/95 eşleşti; listede olmayan dosya yok |

**Aktarıma hazır yerel yedek:** `C:\Users\Merve\AppData\Local\YM491\Kanit-Yedek-OneDrive\`

| Arşiv | Bayt | SHA-256 | İçerik |
|---|---:|---|---|
| `QA-Ham-Kanitlar-resmi-56-raw-20261221.tar.gz` | 336.855.871 | `74d3c0d3f9d8fb00155157e110951900f1d5371799819c0e75c862bea5b75d74` | 56 resmî `raw.json` |
| `QA-Ham-Kanitlar-gece-ve-s8b-20261221.tar.gz` | 105.750.296 | `791a03ad939c6db11ad7689bcef4f4af7d88ef03ed4783efa925874ccfaca475` | 573 + 95 dosya ve iki SHA listesi |
| `MANIFEST-SHA256.txt` | — | `01990ca5ff88f2b02a24bda8ce15050974961bbaf4bf704e3f88c95eabb86037` | Arşivlerin ve içlerindeki her dosyanın SHA-256 değeri |

Arşivler `gzip -t` testinden geçti. İçlerindeki 56 + 668 dosyanın SHA-256 değerleri açılarak yeniden hesaplandı ve yukarıdaki envanterlerle birebir eşleşti.

## 3. OneDrive (okul hesabı, `2026G-GR-52/QA-Ham-Kanitlar`)

**Durum: Gece/S8b arşivi ve manifest paylaşılan teslim ZIP'inden doğrulandı. 56 ana koşunun ham arşivi için yükleme ve bulut doğrulaması bekleniyor.**

- Azra, 21 Aralık akşamı 56 ana koşunun ham arşivini henüz yüklemediğini ve yükleyeceğini bildirdi. Yükleme tamamlanmış sayılmadı. Gece/S8b arşivi ve manifest, daha önce paylaşılan teslim ZIP'inde mevcuttur.
- Bu bilgisayarda OneDrive istemcisi çalışmadığı ve okul hesabı oturumu bulunmadığı için bulut kopyaları buradan okunamadı. Bu yüzden boyut ve SHA-256 karşılaştırması yapılmadı.
- Doğrulama yolu: OneDrive'daki her dosyanın boyutu yukarıdaki tabloyla aynı olmalı (336.855.871, 105.750.296 bayt ve manifest). Tam doğrulama için dosyalar indirilip SHA-256 değerleri tabloyla karşılaştırılmalıdır.
- Yerel kopyalar `C:\Users\Merve\AppData\Local\YM491\Kanit-Yedek-OneDrive\`, orijinaller ise ölçüm klasörlerinde ve `Kanit-Arsiv` altında duruyor; hiçbiri silinmedi.

**Paylaşılan teslim ZIP'inin ek kontrolü:** `2026G-GR-52.zip` kopyasındaki gece/S8b arşivinin SHA-256 değeri `791a03ad939c6db11ad7689bcef4f4af7d88ef03ed4783efa925874ccfaca475`, manifestinki `01990ca5ff88f2b02a24bda8ce15050974961bbaf4bf704e3f88c95eabb86037` olarak doğrulandı. Gece/S8b arşivindeki 668 veri dosyası ve iki SHA listesi manifestle eşleşti. Resmî 56 ham koşunun 336.855.871 baytlık arşivi bu ZIP kopyasında yoktur; onun bulut kopyası doğrulanmış sayılmaz. Sonradan yüklenmesi durumunda ayrıca kontrol edilmelidir. Bu kontrol canlı OneDrive erişim izinlerini veya tüm klasörün güncel içeriğini doğrulamaz.
