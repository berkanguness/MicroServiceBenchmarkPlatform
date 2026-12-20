# S1 eşit 0,5 s düşünme süresi • değişiklik ve uyum notu

20 Aralık 2026. Dal `azra/s1-think-time`, taban `5a48a43` (S2 sabit hız + uzak çıkış kodu düzeltmesi). Guard eşikleri değişmedi. **Ekip onayı alınana kadar resmî koşu başlatılmaz.**

## Gerekçe

Kampanya `6e689e36` ilk S1 50 VU koşusu `28e92301063d47e49fdf781d22a317d6` (REST, düşünme 0) üreticide `sustained-paging` ile 101. saniyede durdu. Koşu ≈ 2.300 iterasyon/s üretti ve 100 s'de 1.253 MB ham k6 JSON yazdı (geçerli S2 koşularında 150 s'de 105–193 MB). Boş RAM 2,6–2,8 GB'ta sabitti. S1 gRPC 10 VU ön ölçümü (`4f1fa52c`) istemci maliyetini ≈ 0,035 host-% / (iterasyon/s) gösterdi; düşünme 0 ile 200 VU'da gRPC k6 CPU'su %70 eşiğini aşar. Sınırlayıcı olan istek hızıdır.

## Değişiklik

| Dosya | Değişiklik |
|---|---|
| `tests/k6/final-suite.json` | S1 (`s1-200`, 200 VU) ve S4 merdiveni (S1, 1–100 VU) için `thinkTimeSeconds: 0.5`. Genel varsayılan 0 kalır. |
| `tests/k6/run-final-suite.ps1` | Plan satırlarına `thinkTimeSeconds` taşınır. |
| `tests/k6/campaign.mjs` | `THINK_TIME_SECONDS` sabit `'0'` yerine satırdan okunur. |
| `tests/k6/lib/trial.mjs` | Ölçülen koşunun `config.pause` değeri plan satırıyla eşleşmezse koşu reddedilir. |
| `tests/k6/unit/think-time.test.mjs` | Plan, kampanya ve doğrulama testleri. Doğrulama satırı olmadan test başarısız olur. Tüm birim testleri 135/135. |

REST, GraphQL (`load.js`) ve gRPC (`load-grpc.js`) aynı `sleep(c.pause)` çağrısını isteğin ardından uygular; üç protokol eşit koşuldadır. S2, S2b, S3, S5, S8, S9 ve S10 düşünme süresi 0'da kalır. S9 `arrival-rate` k6 yapılandırmasında düşünme sıfır olmak zorundadır.

Kapsam dışı: S1 iş yükünü kullanan 500 VU (`high`) ve `spike` satırları 0'da kalır. Bu üreticiyle ulaşılamadıkları için çalıştırılmayacaklar; çalıştırılacaksa ayrıca karar gerekir.

## Talimat Rev.2 uyumu

| Talimat S1 şartı | Durum |
|---|---|
| Her protokol için 200 VU | Korunur (REST, GraphQL, gRPC × 3 tekrar) |
| 120 s ölçüm | Korunur |
| Isınma ölçüme dahil değil | Korunur (30 s ısınma ayrı) |
| Düşünme süresi | Talimatta belirtilmez |

Değişiklik Talimat Rev.2 ile çelişmez. Ancak [deney planındaki](../DENEY-PLANI.md) "Think time 0 saniye, bütün protokollerde aynı; kapalı VU modeli" ekip kararından sapmadır. Bu nedenle:

1. Ekip onayı gerekir. S1 için "0,5 s, bütün protokollerde aynı, kapalı VU modeli" olarak güncellenir.
2. Raporda S1 sonuçlarının 0,5 s düşünme süreli kapalı model olduğu ve gerekçesi yazılır. Önceki düşünme 0 S1 pilotlarıyla birleştirilmez.
3. Onay kayıtları yeni commit için yeniden oluşturulur: S1 50 VU (`allowed=["S4"]`), ardından S1 200 VU (`allowed=["S1"]`, `safetyApproved=true`, `lowerLoadEvidence`).

## Beklenen yük (tahmin, ölçüm değil)

200 VU ve 0,5 s ile ≈ 385 iterasyon/s; gRPC k6 CPU ≈ %14; ham çıktı ≈ 2 MB/s. 50 VU basamağında ≈ 95 iterasyon/s. İlk resmî koşuda guard aktiftir.
