# S8b — yük altında PostgreSQL kesintisi: ön kayıt

Bu dosya ilk denemeden önce commit'lendi. Kurallar ölçümden sonra değiştirilmez.

**Bu deney resmî kampanya S8 sonucu değildir.** Resmî S8 (`final-suite.json`, satır `S8-fault-subtests`) "authorized injection procedure absent" gerekçesiyle plan dışıdır. 20 Aralık'taki düşük yüklü DB denemesi (`docs/qa/teslim/sonuclar/db-kesintisi/`) ayrı bir dayanıklılık kanıtı olarak kalır ve bu deneyle birleştirilmez.

## Kaynak kurallar ve uzlaştırma

| Kaynak | Kural |
|---|---|
| `tests/k6/lib/evidence.mjs:52` (S8b) | `errors > 0`, `outageSeconds === 10`, `reconnectSeconds <= 60`, `recoverySeconds <= 180` |
| `tests/k6/lib/evidence.mjs:50` (S8 ortak) | yalıtılmış, hazır, veri kümesi öncesi = sonrası = beklenen |
| `tests/k6/lib/s8-recovery.mjs` `S8_ACCEPTANCE` | 30 s kararlılık penceresi, başarılı verim ≥ hedefin %90'ı, toparlanma hata oranı < %1, protokol başına 3 tekrar |
| `tests/k6/final-suite.json:107` | üç protokol × üç tekrar |
| Gereksinim Rev.2 §3.3 Güvenilirlik | bağlantı kopmaları loglanmalı, hata oranları (% HTTP 5xx, gRPC hata kodu) kaydedilmeli |
| İlerleme Raporu §6 | DB kesintisi, istemci iptali ve toparlanma ayrı testlerde değerlendirilir |

Uzlaştırma: `evidence.mjs` eşikleri aynen kullanılır. `reconnectSeconds` ve `recoverySeconds` tanımları kodda yazılı olmadığı için aşağıda tanımlanır; pencere ve oran değerleri `S8_ACCEPTANCE`'tan alınır. Kesintinin kaynak kurala göre tam 10 s olması gerekir; uygulamada ölçülen süre ±1 s içinde değilse deneme **geçersiz** sayılır (sonuç değil, enjeksiyon hatası).

## Düzen

- Ortam: backend `f5230d954ab7648b193c6ca5fe98eafeef62e755`, veri kümesi `a6d4e0a7…dfd7d`, izleme ON (`bench,seed`). Dağıtım değiştirilmez.
- Yük: Acer'dan açık model S1, 200 istek/s, 50 ön ayrılmış / en fazla 100 VU, istek zaman aşımı 30 s, 30 s ısınma + **300 s ölçüm**. (Ölçüm 300 s seçildi: kesinti 60. saniyede, yeniden başlatma 70. saniyede; ardından 230 s gözlem, 180 s toparlanma sınırının ve son 30 s penceresinin gözlenebilmesi için.)
- Hata enjeksiyonu (Merve): ölçümün 60. saniyesinde `docker stop -t 10 lab-postgres`; durdurma tamamlandıktan tam 10 s sonra `docker start lab-postgres`. Yalnız `lab-postgres` konteynerine dokunulur.
- Güvenli kapanış: çalıştırıcı `try/finally` ile her durumda `lab-postgres`'i yeniden çalıştırır.
- Sıra: 3 tekrar × 3 protokol, protokol sırası tekrardan tekrara kaydırılır (`plan.json`).
- Güvenlik: iki makinede de mevcut guard (`resource-guard.psm1`) değişmeden açık. Acer bakım penceresinde (tek saatlerde xx:40–xx:53) deneme başlatılmaz.
- Kayıt: k6 her örneği `points.csv.gz` (ms zaman damgası) olarak yazar; Merve olay zamanlarını `events.json`'a yazar.

## Ölçülen zamanlar (deneme başına ayrı ayrı)

- `stopCommandAt`, `stoppedAt` (kesinti başlangıcı), `startCommandAt` (yeniden başlatma, t0), `postgresHealthyAt` (hazır olma).
- İlk hata (durdurmadan sonra), ilk başarılı yanıt (t0'dan sonra, `reconnectSeconds`), kalıcı toparlanma (`recoverySeconds`).
- Hata sayısı (başarısız ölçülen işlemler + düşen iterasyonlar), hatalı isteklerin HTTP/gRPC durum kodları. GraphQL hataları HTTP 200 gövdesinde dönebildiği için durum kodu tablosunda görünmeyebilir; hata sayısına k6 içerik doğrulamasıyla girer.
- Servis sağlığı ve yeniden başlama sayacı (`RestartCount`), veri kümesi checksum'ı öncesi ve sonrası.

## Tanımlar

- `reconnectSeconds` = t0'dan sonra tamamlanan ilk başarılı ölçülen işlemin zamanı − t0.
- `recoverySeconds` = t0'dan itibaren 1 s adımlarla en erken R öyle ki: R'den ölçüm sonuna kadar her tam 30 s penceresinde başarılı işlem ≥ 0,9 × 200 × 30, ve [R, ölçüm sonu) aralığında (başarısız + düşen) / toplam < %1.

## Geçerlilik ve karar

- Deneme geçersiz: k6 başlamadı veya çıkış ≠ 0; herhangi bir guard durması; kesinti enjekte edilmedi; ölçülen kesinti 10 ± 1 s dışında; `points.csv.gz` yok.
- Geçersiz deneme **bir kez** yeniden koşulur (`-Rerun r<n>/<protokol>`, deneme 2). Yeniden koşu da geçersizse o yuva karar dışı kalır.
- Geçerli deneme GEÇER: `errors > 0` ve kesinti 10 s ve `reconnectSeconds ≤ 60` ve `recoverySeconds ≤ 180` ve veri kümesi öncesi = sonrası = beklenen ve servis sonrasında sağlıklı.
- Protokol: geçerli denemelerden biri kalırsa SAĞLANMADI; 3 geçerli denemenin hepsi geçerse SAĞLANDI; 3'ten az geçerli deneme varsa KARAR VERİLEMEDİ.
- Genel: herhangi bir protokol SAĞLANMADI ise SAĞLANMADI; üçü de SAĞLANDI ise SAĞLANDI; aksi halde KARAR VERİLEMEDİ.
- Servis yeniden başlama sayacındaki artış ayrıca raporlanır (kaynak kuralda eşik yok).

## Dosyalar

`run-s8b.ps1` (Merve), `acer-s8b-k6.ps1` (Acer, `monitoring-overhead/acer-guarded-k6.ps1` ile aynı guard ve yük betiği; ek olarak CSV çıktısı), `analyze-s8b.mjs`, birim testleri `tests/k6/unit/s8b-analyze.test.mjs`.
