# Azra'nın kapsamı: gereksinim → sorumlu → kanıt → açık iş

İlk sürüm 20 Aralık 2026 23:05; eşleştirme 21 Aralık 2026 11:00 itibarıyla güncellendi. Kaynaklar, araçla okunan üç asıl belgedir. A1–A17 planı yalnız yardımcı kaynaktır, gereksinim kaynağı olarak kullanılmadı.

## Kaynak belgelerin doğrulanması
| Belge | Yerel yol | SHA-256 | Çıkarım |
|---|---|---|---|
| Talimat Şablonu Rev.2 | `C:\Users\Merve\Downloads\Talimat Şablonu - Rev.2.docx` | `258ec5d4…aa318d` (beklenenle aynı) | `document.xml`: 62 paragraf (59 dolu), 2 tablo (13 ve 5 satır); başlık tablosu 4, alt bilgi tablosu 2 satır. Doküman No YM491-INST-001, Rev. 2, 23/10/2026; hazırlayan Azra Tunçsezen. |
| Gereksinim Analiz Rev.2 | `C:\Users\Merve\Downloads\YM491 Araştırma Projesi - Gereksinim Analiz Belgesi - Rev.2.docx` | `2a8e4608…d4a23` (beklenenle aynı) | 88 paragraf (82 dolu), tablo yok. |
| İlerleme Raporu | `C:\Users\Merve\Downloads\İlerleme Raporu.pdf` | `eaa8ee6c…b231c9` (beklenenle aynı) | 6 sayfa, `pdftotext` ile sayfa başına 44/252/255/225/268/86 kelime. |

**Belgelerden alıntılar:**
- **Talimat ¶2 (SORUMLU KİŞİ):** "Azra Tunçsezen: k6 yük testleri (Senaryo 1 ve 2), testlerin koşturulması, kalite kontrol, performans (p95/RPS/CPU) analizi ve raporlama."
- **Talimat tablo 1, adım 10:** "İzleme açık ve kapalı eş koşullu deneylerle izleme kaynaklı ek yük hesaplanır." / "…en fazla %3 ek yük sınırı ölçümle kontrol edilir ve kullanılan hesap yöntemi kaydedilir."
- **Gereksinim ¶42 (§3.3):** "Performans: Ölçüm araçlarının (Prometheus agent/Actuator) kendisi sistem performansına %3'ten fazla ek yük bindirmemelidir."
- **Gereksinim ¶50–51:** Senaryo 1, 200 VU ile 2 dakika, p95 ve p99. Senaryo 2, 1.000 satırlık geçmiş; GraphQL alan seçimi, ağ yükü ve serileştirme süreleri.
- **İlerleme Raporu s.6, §6:** "Veri tabanı kesintisi, istemci iptali ve toparlanma davranışları ayrı testlerde değerlendirilecektir."

## Eşleştirme (21 Aralık 2026, 12:10 durumu)

Sütunlar: belge gereksinimi → sorumlu → mevcut kanıt → açık iş → sonuç. "Sonuç" sütununda **SAĞLANDI / SAĞLANMADI / KARAR VERİLEMEDİ / KISMİ / BEKLİYOR** yalnız kanıta göre verilir; testin koşmuş olması gereksinimin sağlandığı anlamına gelmez. "—" Azra'nın sorumluluğu olmayan satırdır.

| # | Gereksinim (kaynak) | Sorumlu | Mevcut kanıt | Açık iş | Sonuç |
|---|---|---|---|---|---|
| 1 | Ortam ve sürüm kaydı (T1) | Doruk/Berkay; Azra doğrulama | Her kampanyada `verify-deployment`: backend `f5230d9`, imajlar, limitler, veri kümesi `a6d4e0a7…` | — | SAĞLANDI (doğrulama payı) |
| 2 | `docker-compose up --build` (T2, G §3.3 Kullanılabilirlik) | Doruk | Ölçümler dondurulmuş imajlarla; yeniden derleme bu çalışmada doğrulanmadı | Sahibinin doğrulaması | — |
| 3 | Şema ve sentetik veri (T3) | Berkay | Her koşuda veri kümesi checksum'ı aynı (`a6d4e0a7…`) | — | — (Azra kanıtı tutarlı) |
| 4 | UI ve benchmark paneli (T4, İG-5) | Aylin; Azra kabul testi | `sonuclar/ui/`: 11/11 kontrol, konsol hatası ve 5xx yok | — | SAĞLANDI (kabul testi payı) |
| 5 | Üç protokolde eşdeğer sorgu, hata alanları (T5) | Azra (kalite kontrol) | Her hazırlıkta smoke (44 kontrol) ve sözleşme doğrulayıcı | — | SAĞLANDI |
| 6 | 50 VU, 500 VU, spike (T6, İG-2) | Azra | S1 50 VU 9/9, 500 VU 9/9, spike 50→500→50 9/9 (iki makineli resmî koşular; `sonuclar/analiz/` group-1, -5, -4) | Raporda sapma: üç protokole eşit 0,5 s düşünme süresi (ekip onayı) | SAĞLANDI (sapma beyanıyla) |
| 7 | Senaryo 1: 200 VU, 2 dk, p95/p99 (T7, G ¶50) | Azra | S1 200 VU 9/9 (kampanya `b30256ac`); `analiz/report.md` group-8 ve `latency-8.svg`; Grafana konteyner CPU/bellek/ağ görüntüsü `sonuclar/grafana/02-S1-200VU-konteyner.png` | Grafana k6 p95/p99 panelleri resmî koşular için veri içermiyor (yalnız yerel canlı aktarıcı); p95/p99 k6 özetlerinden | SAĞLANDI (0,5 s düşünme süresiyle) |
| 8 | Senaryo 2: 1.000 satır, alan seçimi, ağ yükü, serileştirme (T8, G ¶51) | Azra | S2 50 VU REST/GraphQL 3/3; S9 sabit 50 istek/s üç protokol 9/9; S2b 3/3; `ag-bayt/AG-BAYT.md` | Serileştirme süresi ayrıca ölçülmedi; gRPC S2 50 VU kapalı modelde üretilemedi | KISMİ (serileştirme süresi yok) |
| 9 | p95/p99, işlem/s, hata %, CPU, RAM, ağ (T9, İG-3) | Azra | `analiz/report.md` (koşu ve tekrar tabloları), `estimated-resources.csv` | CPU/RAM işlem başına değerler Docker istatistiğinden tahmindir | SAĞLANDI (tahmin notuyla) |
| 10 | İzleme açık/kapalı ek yükü ≤ %3 (T10, G ¶42) | Azra (ölçüm); Doruk (izleme) | `sonuclar/izleme-ek-yuku/`: geçerli çift REST 5/5, GraphQL 5/5, gRPC 4/5; CPU-s medyan Δ REST %12,5, GraphQL %0,9 | Yalnız uygulama içi izleme ölçüldü; gRPC'de 5. çift yok; REST'te kol sırası etkisi ayrıştırılamadı | **SAĞLANMADI** |
| 11 | Ham çıktılar, tekrarlar, tablo ve grafikler (T11) | Azra | 56 doğrulanmış + 10 geçersiz resmî koşu, `RAW-SHA256.txt`, `analiz/` (8 grup, gerçek n), gece arşivi SHA listesi | — | SAĞLANDI |
| 12 | Raporlama, yapılmayanların beyanı (T12) | Ekip; Azra QA kısmı | `QA-YONTEM-SONUC-SINIRLILIK.md` (Berkan için hazır metin), `GECE-RAPORU.md`, PR #76 (merge edildi) ve sonraki commit'ler için yeni PR | Final rapor ekipte | SAĞLANDI (Azra QA payı) |
| 13 | Güvenilirlik: çökme/kopma günlükleri, % 5xx / gRPC kodu (G ¶41) | Azra (test) | k6 hata nedeni sayaçları; S8b'de hatalı durum kodları deneme başına kayıtlı (`sonuclar/s8b-run2/SONUC.md`) | — | SAĞLANDI (S8b kapsamında) |
| 14 | DB kesintisi (İR §6) | Azra | `sonuclar/s8b-run2/`: 200 istek/s yük altında 10 s kesinti, 3 protokol × 3 tekrar, 9/9 geçerli ve geçti; gece serisi (çalıştırıcı hatası) geçersiz; düşük yüklü deneme `sonuclar/db-kesintisi/` | Kesinti öncesi 53–82 hata/düşen: NEDEN BİLİNMİYOR | **SAĞLANDI** (S8b; resmî S8 değildir) |
| 15 | İstemci iptali (İR §6) | Azra (test) | `sonuclar/istemci-iptali/` 9/9 deneme, `DEGERLENDIRME.md` | Sayım ölçütü "tam 100" 7 denemede 101/0; GraphQL'de sunucu tarafı iptal gözlenemez | **SAĞLANMADI** (yalnız sayım ölçütü; sızıntı/hata/boşalma ihlali yok); GraphQL sunucu iptali **doğrulanmadı** |
| 16 | Toparlanma davranışı (İR §6) | Azra | S8b: ilk başarılı yanıt 0–0,64 s, kalıcı toparlanma 0 s (≤ 180 s), servis restart 0, veri kümesi aynı | — | **SAĞLANDI** (S8b; resmî S8 değildir) |
| 17 | RPS kapasitesi (G §1.3) | Azra (analiz) | Sabit yük ve VU basamaklarında işlem/s (ör. 500 VU ~977–978 işlem/s) | Doyum (kapasite sınırı) deneyi yapılmadı | KISMİ |

<!-- GECE-BASLANGIC -->
<!-- Gece rapor üretecinin bölümü yukarıdaki tabloya işlendi (21 Aralık, sabah). -->
<!-- GECE-BITIS -->
