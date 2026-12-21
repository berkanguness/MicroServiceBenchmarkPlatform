# Web arayüzü ekran görüntüleri

**Çekim zamanı:** 21 Aralık 2026, 13:11 (Europe/Istanbul).

**Kaynak:** Çalışan uygulamanın kendisi: `lab-frontend` konteyneri, `http://127.0.0.1:5173/`. Görüntüler Playwright Chromium ile, 1600 piksel genişlikte, tam sayfa alındı. Hiçbir servis yeniden başlatılmadı. Yeni test, kampanya ya da örnek veri üretilmedi.

| Dosya | Bayt | SHA-256 |
|---|---:|---|
| `01-laboratuvar-sonuclari.png` | 130885 | `48e31effbd9a4fdb8734048a330d434d6b76a2c67a9ddfe021860cf4ab20d398` |
| `02-performans-testi.png` | 94643 | `fb6b3a3c713df51df78f0ced1b930476cd4ab826804e339177566b139bc89cc7` |

## 1. Laboratuvar Sonuçları (`01-laboratuvar-sonuclari.png`)

Hasta tahlil listesi ve seçili hastanın (Deniz Güler) son raporunun ayrıntısı görünüyor. Veriler, PatientService (BFF) üzerinden REST ile mevcut sentetik veri kümesinden okundu. Listede hasta adı, T.C. numarası, son tahlil türü ve tarihi ile durum (Tamamlandı, Kritik Değer, Rapor Yok) yer alıyor. Sağ panelde 10 test kalemi, değerleri, birimleri ve normal aralık durumları gösteriliyor. Alt satırda bu tek isteğin tarayıcıda ölçülen süresi ve yanıt boyutu var. Bu değer tanıtım amaçlıdır; resmî ölçüm değildir.

Sayfa açılırken arayüz, listeyi doldurmak için her hasta için bir okuma isteği gönderir (`GET /api/bff/patients/{id}/lab`). Bunlar normal sayfa yüklemesidir, yük testi değildir.

Ad ve T.C. numaraları sentetik veri kümesindendir; gerçek kişilere ait değildir.

## 2. Performans Testi (`02-performans-testi.png`)

**Sonuç gösterilmiyor; görüntü yapılandırma ekranıdır.** Bu ekran sonuçları yalnız tarayıcı belleğinde tutar. Sonuçlar ancak "Performans Testini Başlat" düğmesine basılınca oluşur ve kalıcı olarak saklanmaz. Yeni test başlatılmaması istendiği için düğmeye basılmadı. Bu yüzden ekranda "Başarılı sonuç yok" ve "Karşılaştırma sonuçlarını görmek için… tıklayın" yazıları görünüyor.

Görünen yapılandırma şudur: üç protokol sırayla, S1 Hasta özeti, 2 VU, 10 saniye (varsayılan değerler). Alttaki "Gerçek k6 deneyleri" bölümünde "Yerel k6 koşucusu bağlı değil" yazıyor; yerel pilot koşucusu çalıştırılmadı.

Ekrandaki kendi notunun da belirttiği gibi, bu ekran tanıtım amaçlıdır. Resmî performans sonuçları k6 ile ölçüldü ve `../analiz/report.md` ile `latency-*.svg` dosyalarındadır.

**Görsel not:** İki ekranda da sayfa başlığı koyu zemin üzerinde koyu renkle yazılıyor ve zor okunuyor. Bu, uygulamanın kendi tasarımıdır; görüntü üzerinde değişiklik yapılmadı.
