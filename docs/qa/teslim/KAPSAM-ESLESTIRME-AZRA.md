# Azra'nın kapsamı: gereksinim → sorumlu → kanıt → açık iş

20 Aralık 2026, 23:05 durumu. Kaynaklar, araçla okunan üç asıl belgedir. A1–A17 planı yalnız yardımcı kaynaktır, gereksinim kaynağı olarak kullanılmadı.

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

## Eşleştirme
**Durum anahtarı:**
- ✅ Kanıtla tamam.
- 🟡 Kısmi; açık kısmı yazılı.
- ⏳ Çalışıyor.
- ❌ Yapılmadı.
- — Azra'nın sorumluluğu değil.

| # | Gereksinim (kaynak) | Sorumlu | Mevcut kanıt | Durum | Açık iş |
|---|---|---|---|---|---|
| 1 | Ortam ve sürüm kaydı (T1) | Doruk/Berkay; Azra doğrulama | Her kampanyada `verify-deployment` kaydı: backend `f5230d9`, 7 imaj, limitler, veri kümesi | ✅ (doğrulama payı) | — |
| 2 | `docker-compose up --build` ile başlatma (T2, G §3.3 Kullanılabilirlik) | Doruk | Bugün yeniden derleme yapılmadı; ortam dondurulmuş imajlarla çalıştı | — (bugün doğrulanmadı) | — |
| 3 | Şema ve sentetik veri (T3) | Berkay | Her koşuda veri kümesi checksum'ı `a6d4e0a7…`, `full` doğrulama | — (Azra kanıtı tutarlı) | — |
| 4 | UI ve benchmark paneli (T4, İG-5) | Aylin; Azra kabul testi | `sonuclar/ui/`: 11/11 kontrol, konsol hatası ve 5xx yok | ✅ (test payı) | — |
| 5 | Üç protokolde eşdeğer sorgu, hata alanları (T5) | Azra (kalite kontrol) | Her kampanya hazırlığında smoke (44 kontrol) ve sözleşme doğrulayıcı | ✅ | — |
| 6 | 50 VU, 500 VU, spike (T6, İG-2) | Azra | S1 50 VU 9/9, 500 VU 9/9, spike 50→500→50 9/9. Hepsi iki makineli resmî koşu. | ✅ | Raporda sapma yazılmalı: 0,5 s eşit düşünme süresi (ekip onayı). |
| 7 | Senaryo 1: 200 VU, 2 dk, p95/p99 (T7, G ¶50) | Azra | S1 200 VU 9/9 (kampanya `b30256ac`), ısınma ölçüm dışı | 🟡 | Ölçüm tamam. Karşılaştırma tablosu ve p95/p99 grafikleri henüz yok. Grafana ekran görüntüsü alınmadı. |
| 8 | Senaryo 2 ve S2b (T8, G ¶51) | Azra | S2 REST 3/3 ve GraphQL 3/3 (50 VU kapalı model); S9 sabit 50 istek/s üç protokol 9/9; S2b 3/3. gRPC S2 50 VU kapalı modelde üretilemedi (kayıtlı). | 🟡 | Ağ yükü ve bayt tablosu çıkarılmadı. Serileştirme süresi ayrıca ölçülmedi; Talimat adım 8'e göre raporlanmaz, sınırlılık olarak yazılmalı. |
| 9 | p95/p99, işlem/s, hata %, CPU, RAM, ağ (T9, İG-3) | Azra | Her doğrulanmış koşuda k6 özeti ve backend telemetrisi (`sonuclar/kosular/`) | 🟡 | Senaryo bazında özet tablo yok (`report.mjs`). |
| 10 | İzleme açık/kapalı ek yükü ≤ %3 (T10, G ¶42) | Azra (ölçüm); Doruk (izleme altyapısı) | Önceden kayıtlı protokol `5486978`, çalıştırıcı düzeltmesi `a04ab45`; 5 çift × 3 protokol çalışıyor | ⏳ | Seri bitince analiz ve sonuç. Karar kuralı önceden sabit. |
| 11 | Ham çıktılar, tekrarlar, tablo ve grafikler (T11) | Azra | 66 koşu kaydı (56 doğrulanmış, 10 geçersiz ve nedenli), `RAW-SHA256.txt`, kampanya günlükleri | 🟡 | Karşılaştırmalı tablo ve grafikler eksik. |
| 12 | Raporlama, yapılmayanların beyanı (T12) | Ekip; Azra QA kısmı | `OLCUM-DURUMU-20-ARALIK.md`, `sonuclar/README.md` | 🟡 | QA yöntem ve sınırlılık metni güncellenmeli. PR açılmadı. Final rapor bugün kapsam dışı. |
| 13 | Güvenilirlik: çökme ve kopma günlükleri, % 5xx / gRPC kodu (G ¶41) | Azra (test) | k6 hata nedeni sayaçları; DB denemesinde 503 / UNAVAILABLE / GraphQL hata kodları | 🟡 | Yük altındaki toparlanma (resmî S8) yapılmadı. |
| 14 | DB kesintisi (İR §6) | Azra | `sonuclar/db-kesintisi/`: düşük yükte (5 istek/s) resmî olmayan deneme, toparlanma 0,9 s | 🟡 | **Resmî S8 sonucu değildir.** Yük altında kesinti ve toparlanma ölçülmedi. |
| 15 | İstemci iptali (İR §6) | Azra (test) | Yok | ❌ | Deneme hazırlanacak: istemci zaman aşımıyla iptal, sunucuda bağlantı havuzunun ≤5 s içinde boşalması, sızıntı olmaması. |
| 16 | Toparlanma davranışı (İR §6) | Azra | Yalnız DB denemesindeki toparlanma | 🟡 | Yük altında toparlanma (S8) yapılmadı. |
| 17 | RPS kapasitesi (G §1.3 amaç) | Azra (analiz) | Sabit yükte işlem/s değerleri var; doyum gösterilmedi | 🟡 | Raporda "kısmen karşılandı": kapasite (doyum) deneyi yapılmadı. |

## Kalan iş ve süre (23:05 tahmini)
1. **İzleme ON/OFF serisi:** ~01:00'de biter (30 deneme; Acer bakım penceresi 23:42–23:53'te bekleme). Analiz ve belge ~20 dk.
2. **İstemci iptali denemesi:** ~1 sa (yazma ~40 dk, koşu ~15 dk). ON/OFF bitince koşulur.
3. **Özet tablolar ve grafikler** (madde 7, 8, 9, 11): ~2–2,5 sa.
4. **QA yöntem/sınırlılık metni ve SHA envanteri** (madde 12): ~45 dk.
5. **PR hazırlığı:** ~15 dk. PR'ı kullanıcı açacak; bu makinede `gh` yok.
6. **Resmî S8 (yük altında kesinti):** bu gece önerilmiyor. Onaylı hata enjeksiyonu gerektirir, ~1,5 sa ve risk taşır.

**Toplam:** ON/OFF sonrası ~4,5–5 sa aktif iş. Tahmini bitiş, aksama olmazsa ~05:30–06:00.

<!-- GECE-BASLANGIC -->
## Gece sonuçları (otomatik, 2026-12-20T23:49:50.272Z)

| # | Gereksinim (kaynak) | Sorumlu | Kanıt | Açık iş | Sonuç |
|---|---|---|---|---|---|
| 10 | İzleme açık/kapalı ek yükü ≤ %3 (Talimat adım 10, Gereksinim ¶42) | Azra | `sonuclar/izleme-ek-yuku/` | Karar için yeni, ayrı ön kayıtlı deney gerekir | **SAĞLANMADI** |
| 15 | İstemci iptali (İlerleme Raporu §6) | Azra | `sonuclar/istemci-iptali/` | GraphQL sunucu iptali gözlenemez; kalan açıklar raporda | **SAĞLANMADI** |
| 13, 14, 16 | Yük altında DB kesintisi ve toparlanma (İR §6, G ¶41) | Azra | `sonuclar/s8b/` (resmî S8 değildir) | Ayrıntı GECE-RAPORU.md | **KARAR VERİLEMEDİ** |
| 8 | Senaryo 2 ağ yükü (G ¶51) | Azra | `sonuclar/ag-bayt/AG-BAYT.md` | Serileştirme süresi ölçülmedi (sınırlılık) | tablo üretildi |
<!-- GECE-BITIS -->
