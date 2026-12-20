# Analiz çıktıları

`tests/k6/report.mjs`, `../kosular/` altındaki 56 doğrulanmış resmî koşu üzerinde 20 Aralık 23:43'te çalıştırıldı. Ham `raw.json` dosyaları kullanılmadı. Komut:

    node tests/k6/report.mjs --output-dir docs/qa/teslim/sonuclar/analiz <56 doğrulanmış koşu klasörü>

Sonuç: 8 karşılaştırma grubu; hiçbir koşu dışlanmadı.

**Gruplar:**
- S1 50 VU
- S2 50 VU (iki kampanya, iki ayrı grup)
- S2b
- S9 (sabit 50 istek/s)
- spike
- 500 VU
- S1 200 VU

**Okurken dikkat:**
- **"completed; review approval/metadata" etiketi:** Rapor aracı yalnız koşu klasörünü görür; onay ve kampanya kayıtlarını görmez. Koşuların doğrulanmış olduğunun kanıtı `../kampanyalar/*.jsonl` kayıtlarıdır (`status: verified`).
- **CPU ve RAM değerleri:** İşlem başına CPU ve RAM, Docker istatistiklerinden yapılan tahminlerdir.
- **Docker RX+TX:** Konteynerin toplam trafiğidir; protokol yükü (payload) değildir.
- **İstatistiksel anlamlılık:** Rapor istatistiksel anlamlılık iddia etmez. Her grupta protokol başına n = 3 tekrar vardır.
