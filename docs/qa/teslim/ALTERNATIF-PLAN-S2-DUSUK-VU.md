# Alternatif deney planı • S2 / S2b düşük VU, üç protokol eşit koşul

20 Aralık 2026 önerisi. Uygulanması için operatör onayı ve yeni kampanya gerekir. Guard eşikleri değişmez. Mevcut geçerli sonuçlar korunur.

## Gerekçe

S2 50 VU'da gRPC yükü üreticide (Acer) CPU sınırına takıldı ([kayıt](GRPC-50VU-KAPASITE-SINIRI.md)). Üç protokolü eşit koşulda karşılaştırmak için VU sayısı, en ağır istemci olan gRPC'nin güvenle üretilebileceği seviyeye indirilir ve **üç protokole aynı** uygulanır. Düşünme süresi 0, ısınma 30 s, ölçüm 120 s, istek zaman aşımı 30 s, protokol sırası rotasyonu ve 3 tekrar aynen kalır. Değişen tek değişken VU'dur.

## VU seçimi

Ölçülen gRPC maliyeti: 50 VU'da ≈ 260 iterasyon/s ve k6 için host CPU'nun ≈ %80'i. Yani VU başına ≈ %1,6 k6 CPU. Gecikme sabit kabul edilirse:

| VU | Tahmini k6 CPU (host %) | Eşik %70 (k6), %95 (host) için pay |
|---|---|---|
| 25 | ≈ 40 | orta |
| **20** | **≈ 32** | **önerilen, yaklaşık 2 kat pay** |
| 10 | ≈ 16 | yedek |

Tahmin doğrusal varsayıma dayanır. Bu yüzden resmî seri öncesi 10 VU ölçüm koşusuyla doğrulanır (adım 2). Resmî 20 VU koşusunda da guard aktiftir; sınır aşılırsa koşu geçersiz sayılır ve seri durur.

## Adımlar ve süre

| # | Adım | Süre |
|---|---|---|
| 0 | Mevcut S2b (50 VU) serisinin bitmesi | ≈ 12 dk (çalışıyor) |
| 1 | Kod: `final-suite.json` içinde S2 ve S2b `vus` 50 → 20; `azra/remote-exit-code-fix` (`6d4337c`) düzeltmesiyle aynı commit; birim testleri; push. Acer'ın yeni SHA'ya geçmesi ve hash doğrulaması | ≈ 20 dk |
| 2 | Kapasite ölçümü: gRPC S2, 10 VU, 60 s, `shakedown` (resmî değil, onay gerektirmez; çalıştırıcı shakedown'u en fazla 10 VU / 60 s ile sınırlar). Kabul: sürekli k6 CPU ≤ %20 (20 VU için ≈ %40 öngörü), host < %60, paging yok. Daha yüksekse resmî seri 10 VU ile yapılır | ≈ 4 dk |
| 3 | Yeni onay kaydı (yeni `qaSha`, `allowed=["S2","S2b"]`) | ≈ 5 dk, operatör |
| 4 | Hazırlık (`--prepare`): smoke + üç kısa koşu | ≈ 8 dk |
| 5 | S2 @ 20 VU: 3 protokol × 3 tekrar = 9 koşu | ≈ 35 dk |
| 6 | S2b @ 20 VU: GraphQL × 3 | ≈ 12 dk |
| 7 | Kanıt denetimi, kabul tablosu, `report.mjs` analizi | ≈ 10 dk |

**Toplam ≈ 1 sa 35 dk** (onay beklemesi hariç). 10 VU'ya düşülürse adım 1–2 bir kez daha tekrarlanır, yaklaşık 25 dk eklenir.

## Mevcut sonuçlar

- Kampanya `714aeb2c` (50 VU) kayıtları silinmez veya değiştirilmez. REST `1ab8b808`, GraphQL `2b1c8317` ve çalışmakta olan S2b @ 50 VU koşuları geçerli kanıt olarak kalır.
- 50 VU ve 20 VU grupları **birleştirilmez**. Farklı VU, farklı deney koşuludur.
- 50 VU sonuçları raporda "REST ve GraphQL 50 VU, gRPC üretici kapasitesi nedeniyle ölçülemedi" olarak ayrı ve tek tekrar olarak verilir; protokol karşılaştırmasına girmez.

## Teslim gereksinimlerine etkisi

| Gereksinim | Etki |
|---|---|
| Talimat Rev.2, S2 (hasta 1, 100 rapor / 1.000 sonuç) | İş yükü aynı. Talimat S2 için VU belirtmiyor; 50 VU proje planının seçimiydi ([DENEY-PLANI](../DENEY-PLANI.md)). 20 VU gerekçesiyle raporlanır. |
| S2b ayrı seri | S2 GraphQL ile aynı VU'da karşılaştırılması gerektiği için 20 VU'da yeniden koşulur. |
| Görev 3 (S2) ve 4 (S2b) | 20 VU serisi geçerse PASS olur. 50 VU satırı "gRPC üretici kapasitesi" notuyla FAIL kalır. |
| Görev 5 (S1 200 VU, Talimat zorunlu) | **Risk.** S1 yanıtı S2'den küçük, ama 200 VU gRPC aynı üreticide büyük olasılıkla CPU sınırına takılır. Ayrıca `safetyApproved` ve alt yük kanıtı gerekir. Bu plan S1'i çözmez; raporda sınırlama olarak yazılmalı veya daha güçlü bir üretici gerekir. |
| Görev 6–7 (500 VU, spike) | Bu üreticiyle gRPC için ulaşılamaz. Sınırlama olarak raporlanır. |
| Rapor bölüm 10 ve 13 | Sonuç tablosu 20 VU grubundan doldurulur. Sınırlamalar bölümüne üretici kapasitesi ve VU değişikliği eklenir. |
| Kod ve sürüm | Yeni QA SHA. Rapor ve sunumda sürüm kimlikleri güncellenir. |

## 20 Aralık ön ölçüm sonucu • 20 VU planı uygulanamaz

| runId | Yük (resmî değil, `shakedown`, Acer) | Sonuç |
|---|---|---|
| `7a3ce5244ea6432f9882a0a40d4663ee` | S2 gRPC, 10 VU, düşünme 0 | `load-generator-saturated`: k6 host CPU %62–78 (eşik %70, 3 örnek), host %84–99. ≈ 160–165 iterasyon/s. |
| `4f1fa52c4d704ed6a0127b8c88bc65d4` | S1 gRPC, 10 VU, düşünme 0 | Tamamlandı. k6 host CPU %5–8, ≈ 200 iterasyon/s. Denetleyici CPU %8–24. |

Doğrusal varsayım yanlıştır. Düşünme süresi 0 olan kapalı modelde VU azalınca her VU daha sık istek gönderir; istemci darboğazında toplam hız ve k6 CPU'su düşmez. S2 gRPC için istemci maliyeti ≈ 0,3–0,45 host-% × (iterasyon/s) olduğundan sınırlayıcı olan VU değil **istek hızıdır**. 20 VU (ve 10 VU) kapalı model, guard eşikleri değişmeden geçemez. Commit `f585799` bu nedenle kullanılmaz.

S1 yanıtı küçük olduğundan gRPC istemci maliyeti S2'nin yaklaşık 1/10'udur. S2'deki darboğaz S1'e doğrudan taşınmaz.

## Revize öneri • S2 sabit istek hızı (açık model)

- Mevcut S9 `arrival-rate` profili (k6 `constant-arrival-rate`, düşünme 0, düşen iterasyon kabul edilmez, başlatılan = hız × süre) S2 işlemiyle kullanılır. Üç protokole **aynı hız** uygulanır.
- Önerilen hız **50 istek/s**, `preAllocatedVUs=20`, `maxVUs=50`. Gerekçe: gRPC istemci CPU tahmini ≈ %15–23 (eşik %70); GraphQL S2'nin ölçülen üst sınırı ≈ 127/s, REST ≈ 190/s, yani hız her iki sunucu yolunun da altında kalır.
- Uygulama: `final-suite.json` S9 işlemini S2 yapan küçük bir değişiklik, yeni commit, onayda `s9.rate/pre/max` ve `profileApprovals["arrival-rate"]`. S9 bugün "ekip ortak hız onayı" bekliyor olarak işaretlidir; bu onay da gerekir.
- Uzak arrival-rate ön ölçümü çalıştırıcıda izinli değildir (yalnız yerel S9 pilotu). Resmî ilk koşuda guard aktiftir.
- Süre: kod ve Acer güncellemesi ≈ 20 dk, onay ≈ 5 dk, hazırlık ≈ 8 dk, 9 koşu ≈ 35 dk, denetim ≈ 10 dk. **Toplam ≈ 1 sa 20 dk.**
- Sınır: S2b sabit hız modunda desteklenmez (S9 işlemleri S1/S2). Mevcut S2b @ 50 VU (3/3 doğrulandı) kapalı modelde kalır; S2 GraphQL @ 50 VU yalnız 1 tekrardır.

## Ekip onayı • 20 Aralık 2026

Ekip, S2 için üç protokolde ortak **sabit 50 istek/sn, preAllocatedVUs 20, maxVUs 50** planını onayladı (S9 `arrival-rate`, operasyon S2).

- Kod: `azra/s2-arrival-rate` → `5a48a43f684588b651f59788d05ef1a956155ae3` (çıkış kodu düzeltmesi `6d4337c` dahil). Guard eşikleri değişmedi.
- Onay kaydı taslağı: `tests/k6/results/approval-s9-s2-50rps-5a48a43-TASLAK.json`. Ekip onayı `profileApprovals["arrival-rate"]` alanına yazıldı. Operatör alanları (`approved`, `shakedownApproved`, `approvedBy`, `approvedAt`, `approvalRef`) kampanya başlatılırken doldurulur; dosya hazırlıktan sonra değiştirilmez.
- Sıra: S1 50 VU (kampanya `6e689e36`) → S1 200 VU → Acer `5a48a43`'e geçer → hash ve sürüm doğrulaması → onay → `--prepare` → `recommended S9 --execute` (9 koşu).
- Kabul: kampanya kuralları ve ek olarak `startedOperations = 50 × 120`, düşen iterasyon 0.
