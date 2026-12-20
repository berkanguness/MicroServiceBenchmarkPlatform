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
