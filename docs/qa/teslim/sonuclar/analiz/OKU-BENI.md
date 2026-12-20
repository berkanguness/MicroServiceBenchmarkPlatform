# Analiz çıktıları

`tests/k6/report.mjs`, `../kosular/` altındaki 56 doğrulanmış resmî koşu üzerinde 20 Aralık 23:43'te çalıştırıldı. Ham `raw.json` dosyaları kullanılmadı. Komut:

    node tests/k6/report.mjs --output-dir docs/qa/teslim/sonuclar/analiz <56 doğrulanmış koşu klasörü>

Sonuç: 8 karşılaştırma grubu; hiçbir koşu dışlanmadı.

**Gruplar ve gerçek tekrar sayıları** (`report.md` "Tekrarlar arası değişkenlik" tablolarındaki n):

| Grup | İş yükü | REST | GraphQL | gRPC | Not |
|---|---|---|---|---|---|
| group-1 | S1 50 VU | 3 | 3 | 3 | |
| group-2 | S2 50 VU (kampanya 07b20776) | 3 | 3 | 0 | gRPC S2 50 VU kapalı modelde üretilemedi (üretici CPU sınırı); bu grupta gRPC yok. |
| group-3 | S9: S2 işlemi, sabit 50 istek/s | 3 | 3 | 3 | Üç protokollü S2 karşılaştırması bu gruptur. |
| group-4 | Spike 50→500→50 VU | 3 | 3 | 3 | |
| group-5 | S1 500 VU | 3 | 3 | 3 | |
| group-6 | S2 50 VU (kampanya 714aeb2c) | **1** | **1** | 0 | **Tek koşu.** Tekrar sonucu değildir; SD/CV hesaplanamaz. group-2 ile birleştirilmedi (farklı kampanya ve QA SHA'sı). |
| group-7 | S2b (GraphQL alan seçimi) | — | 3 | — | Yalnız GraphQL. |
| group-8 | S1 200 VU | 3 | 3 | 3 | |

**Okurken dikkat:**
- **"completed; review approval/metadata" etiketi:** Rapor aracı yalnız koşu klasörünü görür; onay ve kampanya kayıtlarını görmez. Koşuların doğrulanmış olduğunun kanıtı `../kampanyalar/*.jsonl` kayıtlarıdır (`status: verified`).
- **CPU ve RAM değerleri:** İşlem başına CPU ve RAM, Docker istatistiklerinden yapılan tahminlerdir.
- **Docker RX+TX:** Konteynerin toplam trafiğidir; protokol yükü (payload) değildir.
- **İstatistiksel anlamlılık:** Rapor istatistiksel anlamlılık iddia etmez. Tekrar sayısı gruba ve protokole göre değişir (yukarıdaki tablo). En çok 3'tür, group-6'da 1'dir.
