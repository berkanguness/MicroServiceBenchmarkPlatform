# YM491 Kritik Teslim Planı

> **15 Aralık 2026 • Yerel çalışma kararı.** Docker Desktop ve Compose aynı bilgisayarda localhost üzerinden çalışır. Eski adres bekleme kayıtları tarihçedir. Ortam kabulü yerel kaynak, sürüm, veri ve yöntem kontrolüdür. IP veya uzak sunucu teslimi gerekmez.
>
> QA görevi, main sürümünden yerel PatientService (8085) ve LabResultService (8080, 8081, 9091) kurmak, mevcut PostgreSQL verisini korumak, Prometheus, cAdvisor ve Grafana ile doğrulamaktır. PatientService main'de hazırdır. Ekipten yalnız eksik sözleşme, özellik ve ölçüm desteği beklenir. Aynı makinedeki yük üreticisi kaynak rekabeti yaratabilir. RAM, paging, CPU ve düşen iterasyonları kaydetmeden kapasite sonucu çıkarmayın. Resmî deney izinleri geçerlidir.


**Belge durumu:** Resmî kaynaklarla doğrulanmış çalışma planı; ders koordinatörünün güncel dönem takvimi ve teslim duyurusu yerine geçmez.  
**Kontrol tarihi:** 14 Aralık 2026  
**Proje:** Mikroservis Mimarilerinde İletişim Protokollerinin Başarım Analizi ve Kıyaslanması  
**Kapsam:** Ekip teslimleri, final ürün/demo, final raporu ve sunum; Azra'nın QA ve performans kanıtları.

## 1. Kritik karar: güncel teslim tarihi doğrulanmalı

Bu dosyanın hazırlandığı tarihte erişilebilen resmî ders kaynakları aynı haftaları vermiyor:

| Kaynak | Kaynaktaki takvim bilgisi |
|---|---|
| **2026 Bahar Bilgilendirme** | Gereksinim dokümanı 5. hafta sonu; ilerleme sunumu/raporu yaklaşık 8. hafta; kod inceleme yaklaşık 12. hafta; final sunumları 15 Haziran için planlanmış. |
| **Notlandırma** sunumu | Öneri 2. hafta; gereksinim ve talimat 4. hafta; ilerleme sunumu/raporu 7. hafta; kod inceleme 10. hafta; final teslimleri dönem sonunda. |
| **2020–21 Güz Proje El Kitabı** | İlerleme sunumu 8. hafta; final sunumu 16–17. hafta. Bu eski rehber ayrıca en az üç danışman görüşmesini ve proje bileşenlerini sıralıyor. |

2026 Bahar belgesindeki 15 Haziran tarihi mevcut kontrol tarihinden önce kaldığından **aktif dönemin final teslim tarihi olarak kullanılamaz**. Haftalar ve dönemler arasındaki farkı çözmek için danışman/koordinatörden yazılı olarak şu bilgiler alınmalı: aktif dönemin kesin final raporu ve sunum tarihleri; kod/ürün teslim tarihi; teslim kanalı ve dosya biçimi; basılı/elektronik kopya şartı; jüri/demo süresi; danışman görüşmesi şartının güncel döneme uygulanması. Bu yanıt gelene kadar aşağıdaki T− takvimi yalnız operasyonel öneridir.

## 2. Doğrulanan notlandırma ve resmî teslim kuralları

### Notlandırma sunumunda belirtilen puan ağırlıkları

| Aşama | Puan |
|---|---:|
| Öneri formu | 5 |
| Gereksinim belirleme dokümanı | 5 |
| Talimat dokümanı | 5 |
| İlerleme sunumu | 5 |
| İlerleme raporu | 10 |
| Kod inceleme toplantısı | 10 |
| Final sunumu | 10 |
| Final ürün değerlendirmesi | 30 |
| Final raporu | 20 |
| **Toplam** | **100** |

Dolayısıyla kalan dönemde en yüksek ağırlıklı ve birbirine bağlı teslimler **final ürünü/demo (%30), final raporu (%20) ve final sunumudur (%10)**. Erken dönem kalemlerinin (öneri, gereksinim, talimat, ilerleme ve kod inceleme) teslim edildiği ayrıca kanıtlanmalı; geçmişe dönük yapılmamış teslim tamamlanmış gibi gösterilmemelidir. Eski el kitabındaki gereksinim belgesi ağırlığı ile Notlandırma sunumu farklı olduğundan güncel puanlamada Notlandırma sunumu esas alınmış, fark kayıt altına alınmıştır.

### Uygulanabilirliği teyit edilmesi gereken resmî koşullar

- **Önlisans-Lisans Bitirme Projesi Yönlendirilmiş Çalışma Yönergesi**, Madde 9(3–5): çalışma yazım kılavuzuna uygun hazırlanır; sunum öncesi koordinatör intihal raporu alır ve oran %30'u geçmemelidir; gerekiyorsa düzeltme sonrası nihai rapor dosyaya eklenir. Yönerge en az bir basılı/meta kopya ve bir elektronik USB kopyasının imza karşılığı teslimini söyler. Güncel YM491/492 duyurusu farklı bir teslim yöntemi tanımlıyorsa koordinatörden yazılı teyit alınmalıdır.
- Aynı Yönerge, Madde 10: sunuma uygun bulunan çalışma akademik takvimdeki tarihte en az üç kişilik jüriye sunulur ve tutanakla kayıt altına alınır.
- **2020–21 Güz Proje El Kitabı** final raporunu bölümün tez yazım kurallarına göre hazırlamayı, yararlanılan kaynakları belirtmeyi ve final tesliminde rapor/kod/arayüz/veritabanı/demo bileşenlerini sağlamayı ister. Ayrıca ilerleme ve final sunumlarına katılımı ve en az üç danışman görüşmesini başarısızlık koşulları arasında sayar. Bu el kitabı eski dönem belgesidir; özellikle toplantı zorunluluğu ve fiziksel ortam şartı güncel ders sorumlusuna teyit edilmelidir.
- 2026 Bahar Bilgilendirme, final raporu için paylaşılan rapor şablonunun kullanılmasını belirtir. Yönerge de ilgili bölümün güncel yazım kılavuzuna uymayı ister. Eski örnek tez/el kitabı, güncel şablonun yerine geçmez.

## 3. Teslim iş paketleri ve kabul kanıtları

| Öncelik | İş paketi ve başarı ölçütü | Sorumlu(lar) / bağımlılık | Kanıt |
|---|---|---|---|
| **P0 — hemen** | Aktif dönem takvimini, son tarihleri, teslim biçimini, demo/jüri koşullarını ve en az üç danışman görüşmesi şartının geçerliliğini yazılı teyit et. Hafta/tarih çelişkisini kapat. | Azra ekip adına koordinasyon; danışman/koordinatör kararı | Resmî duyuru veya yazılı e-posta; tarih ve teslim kanalı proje günlüğüne kaydedilmiş |
| **P0 — hemen** | Final kapsamını Rev.2 Gereksinim Analiz Belgesi ve Talimat Şablonu ile satır satır eşleştir; yorum farklarını danışmana sor. Özellikle gereksinimdeki “vital bulgu” ile mevcut veri modelindeki hasta/son tahlil anlamı ve belgelerdeki Spring Boot sürümü farkı netleştirilmeli. | Ekip + danışman; backend doğruları Berkay/Berkan, ortam Doruk, UI Aylin, QA kanıtı Azra | Gereksinim → bileşen → test/demo → kanıt matrisi; açık kararlar/sahip/tarih |
| **P1 — ürün/demo** | Temiz kurulumdan sistemin başlatılması, servis readiness'i, veri kümesi doğrulaması ve üç protokol seçeneğinin demo akışı uçtan uca çalışmalı. Uygulama gereksinimlerini karşılamayan ekran veya servis “tamamlandı” sayılmamalı. | Doruk: Compose/izleme; Berkay: LabResultService/DB/REST/GraphQL; Berkan: Patient Service/BFF/gRPC/protobuf/yönlendirme; Aylin: frontend; Azra: kabul ve QA | Kurulum/runbook; image ve commit SHA; dataset sayıları/checksum; UI akış kaydı; smoke ve eşdeğerlik kayıtları |
| **P1 — gerçek QA ve benchmark** | QA branch'i ile çalışan backend/image SHA'sı, veri checksum'ı, kaynak limitleri ve zaman eşlemeli telemetry doğrulandıktan; yöntem ekipçe onaylandıktan sonra test et. S1, S2, GraphQL-only S2b ve zorunlu gereksinimler aynen korunur. Başarısız/guard ile kesilmiş koşular rapordan çıkarılmaz. | Azra yürütür; servis erişimi ve sürümler Berkay/Berkan/Doruk'a bağlı | Ham JSON, özet/CSV, run ID, ortam kaydı/hash, raw k6, host/container/Prometheus telemetry, protokol sırası ve tekrar metadatası |
| **P1 — rapor** | Final raporunu güncel bölüm şablonunda tamamla: problem/amaç ve gereksinimler, ilgili çalışma ve kaynaklar, yöntem/tasarım, uygulama, test/deney yöntemi, sonuçlar, sınırlamalar, tartışma/sonuç, kaynakça ve ekler. Gerçek ölçüm ile mock/birim/smoke/pilot kanıtı açıkça ayrılmalı. | Ekip ortak; her bölümün teknik doğrusu ilgili sahibinde; Azra test/sonuç bölümü | Şablon kontrol listesi; gereksinim izlenebilirliği; kaynakça; raporda her tablo/grafiğin run verisine izlenebilir bağlantısı |
| **P1 — sunum/demo** | Final sunumu ürünün çalışan akışını ve araştırma sorusunu, yöntemi, ölçülmüş sonuçları, kısıtları ve başarısız/eksik testleri anlaşılır biçimde anlatmalı. Sunum/değerlendirmeye katılımı ve soru-cevap sorumlularını teyit et. | Ekip; demo akışı Aylin/Doruk; protokoller Berkay/Berkan; deney sonuçları Azra | Süreli prova; çalışan demo; yedek ekran kaydı; jüri soruları ve cevap sahipleri |
| **P1 — bütünlük/format** | Koordinatörün intihal raporu alması için son rapor zamanında verilmeli; yönergedeki %30 üst sınır aşılmamalı. Kaynak gösterimi, tez yazım biçimi, tablolar/şekiller ve ekler denetlenmeli. | Ekip; danışman/koordinatör intihal sürecini yürütür | Nihai rapor ve intihal raporu; bölüm yazım kılavuzuna göre son kontrol |
| **P1 — teslim paketi** | Güncel resmî kanala rapor, kaynak kodu, arayüz, veri/veritabanı teslim bileşenleri ve çalıştırılabilir demo/runbook ile yükle/teslim et. Fiziksel/USB kopyası güncel yönergeye göre hazırlanmalı. | Ekip; ürün bileşenleri kendi sahiplerinde | Teslim manifesti, dosya SHA-256'ları, yükleme/teslim alındı kanıtı, bağımsız temiz ortamda son açılış |
| **P2 — süreç kayıtları** | Zaman planı/Gantt, görev ve saat kayıtları, kararlar, danışman toplantıları ve açık riskler güncel tutulmalı. El kitabının toplantı öncesi kısa rapor, tamamlanan/kalan işler ve demo beklentisi güncel danışmana teyit edilmeli. | Tüm ekip; Azra kendi iş ve QA kayıtlarını tutar | Tarihli time log, Gantt, toplantı tutanağı ve onay/aksiyon listesi |

## 4. QA deneylerinin gerçek teslim durumu

Mevcut QA teslimi bir **test altyapısı ve kontrollü koşu planıdır**, tamamlanmış final performans karşılaştırması değildir:

- `tests/k6/final-suite.json` S1/S2/S2b/S3/S5, S4 basamakları ve S8 için 111 ardışık koşu planlar. Plan-only çıktısı doğrulanmıştır; koşu planının yaklaşık alt sınırı **6 saat 1 dakika 39 saniye** olup preflight, servis toparlanması ve tekrar denemelerini içermez.
- S8 için 180 saniye maksimum/60 saniye hedef recovery, baseline p95'ine göre en çok +%10, başarılı throughput en az %90, QA hatası <%1, Hikari pending/timeout deltası 0, readiness UP, restart/OOM ve veri bütünlüğü hatası 0, kesintisiz 30 saniye ve protokol başına üç tekrar önerilmiştir. Bu eşikler araştırma gerekçeleriyle [S8 metodoloji belgesinde](qa/S8-METODOLOJI-VE-KAYNAKLAR.md) açıklanmıştır; **ekip onayı bekleyen öneridir**. Onay kaydı olmadan S8 resmi benchmark koşusu başlatılmaz.
- Mevcut Hikari/200 VU gözlemleri kısa kapasite pilotudur; resmi benchmark veya nihai kabul sonucu değildir. `docs/qa/DOGRULAMA.md` içinde koşu türü, değerler ve sınırlamalar korunmalıdır.
- Canlı S8/nihai kampanya henüz doğrulanmış değildir. Koşu başına gerçek backend/readiness, dataset, SHA, host/k6/container kaynakları ve zaman eşlemeli Prometheus/cAdvisor telemetrisi eksikse sonuç `not-verified` veya güvenlik nedeniyle kesildiyse `invalid-experiment` olarak raporlanır; başarılı sayılmaz.
- S6 cache ve S7 payload boyutu testleri iptal değildir; doğrulanabilir cache-state kontrolü/telemetrisi ve protokoller arası eşdeğer payload sözleşmesi bekler. Mevcut backend'in desteklemediği kapsam ölçülmüş gibi yazılmaz.
- QA'nın sorumluluğu ölçüm, doğruluk, izlenebilirlik ve bulguları raporlamaktır; diğer ekip üyelerinin servis/arayüz/altyapı kodunu sahiplenmek değildir.

Güncel ayrıntılar: [deney planı](qa/DENEY-PLANI.md), [QA doğrulama kaydı](qa/DOGRULAMA.md), [k6 çalıştırma ve çıktı belgeleri](../tests/k6/README.md).

## 5. T tarihine bağlı operasyonel takvim

**T**, koordinatörün yazılı olarak doğruladığı final raporu/ürün teslim tarihidir. Aşağıdaki aralıklar dersin resmî tarihleri değil, risk azaltmak için önerilen çalışma sırasıdır:

| Hedef pencere | Çıktı / kapı |
|---|---|
| **Tarih teyidiyle aynı gün** | Son tarihler/teslim koşulları; ekip görev sahipleri; danışman kararları; Rev.2 gereksinim farkları kapatılır. |
| **T−10 ila T−7 iş günü** | Entegre release candidate, temiz kurulum ve veri doğrulaması; smoke/eşdeğerlik; resmi deney ortamı ve yöntem onayı. Güvenli kaynak ve backend kapıları geçmeden 200 VU'ya yükselme yapılmaz. |
| **T−7 ila T−4 iş günü** | Ekip onaylı deneyler kontrollü ve protokol sıralaması kayıtlı biçimde yürütülür; her koşudan sonra toparlanma/validity kontrol edilir. 111 koşuluk tam suite için en az 6 saat 1 dakika 39 saniye saf alt sınır ve kesinti/telemetry için ayrı rezerv ayrılır. |
| **T−5 ila T−3 iş günü** | Sonuç analizi, p90/p95/p99 ve tekrar değişkenliği; başarılı RPS/hata oranı; başarılı işlem başına CPU/RAM/ağ; sınırlılıklar; karşılaştırmalı tablo/grafikler. Eksik koşular görünür bırakılır. |
| **T−3 ila T−2 iş günü** | Final raporu tamamlanır; kaynaklar, format, gereksinim izlenebilirliği ve similarity kontrolüne hazırlık; danışman geri bildirimi. |
| **T−2 ila T−1 iş günü** | Sunum ve demo provası; temiz ortamda son ürün çalıştırma; teslim manifesti/checksum; fiziksel/elektronik teslim ayrıntılarını teyit. |
| **T** | Rapor/ürün teslimi, jüri sunumu ve demo; teslim alındısı ve sunum katılım kanıtı saklanır. |

Eğer koordinatörün belirttiği T bu takvimden daha erkense, önce P0/P1 karar ve teslim koşulları ele alınmalı; ekip kapasitesi, test kapsamı veya kabul kriteri danışman onayı olmadan düşürülmemelidir. Gerçekleştirilemeyen deneyler gerekçesi ve kanıtıyla “bekliyor/uygulanamadı” olarak raporlanır.

## 6. Kaynak belgeler ve izlenebilirlik

**Ders kaynakları** bu oturumda sağlanan `YM-491-492` arşivinden yerel olarak incelendi; belge metinleri bu plana kopyalanmamış, yalnız teslim ve takvim kararları özetlenmiştir:

1. `1- 2026 Bahar Bilgilendirme.docx`, “İlerleme Sunumu ve Rapor”, “Kod İnceleme Toplantısı”, “Final Sunumu ve Final Raporu” bölümleri.
2. `2- Notlandırma.pptx`, “Proje Aşaması / Puan / Değerlendiren / Son Tarih” tablosu.
3. `Önlisans-Lisans Bitirme Projesi Yönlendirilmiş Çalışma Yönergesi.pdf`, Madde 9–10; belge üzerinde 6 Mart 2025 tarihli elektronik imza bilgisi.
4. `YM_Bitirme_Projesi_El_Kitabı_Güz2020.docx`, “Final Sunumu”, “Final Raporu”, “Proje Teslimi”, “Puanlama” ve “Geçmek için zorunlu şartlar” bölümleri. Eski dönem dokümanı olduğu için güncel uygulaması teyit gerektirir.
5. `tez yazım klavuzu.pdf` ve `6- örnek-tez-şablonu.docx`, biçim için yardımcı kaynaklardır; güncel bölüm şablonu/kılavuzu önceliklidir.
6. Projeye özgü QA gereksinim/ilerleme durumu: bu depodaki [`docs/qa/DOGRULAMA.md`](qa/DOGRULAMA.md) ve [`docs/qa/DENEY-PLANI.md`](qa/DENEY-PLANI.md). Bu kayıtlar resmi ders takvimi değildir.

Rev.2 Gereksinim Analiz Belgesi, Rev.2 Talimat Şablonu ve güncel ilerleme raporunun yerel kaynakları önceki QA doğrulama kaydında belirtilmiştir; bunların güncel kopyaları bu depoda sürümlenmediği için nihai teslim öncesinde ekip tarafından tekrar kontrol edilip sürüm/tarih bilgileri kayıt altına alınmalıdır.

## 15 Aralık doğrulanmış güncelleme

- [#58](https://github.com/berkanguness/MicroServiceBenchmarkPlatform/pull/58) ve [#62](https://github.com/berkanguness/MicroServiceBenchmarkPlatform/pull/62) main'e alındı. Doruk'un LabResultService sürüm aktarımı ve PatientService Compose tanımı mevcut. main 4f497f8 için altı servis listelendi. Yerel çalışan sistem önceki beş servisli kurulum. Doruk'tan aynı düzeltme tekrar istenmeyecek.
- #60, #63, #64 ve #65 inceleme anında açık. Bu çalışmalara dayanarak nihai veri, frontend veya kaynak kabulü verilmedi. Berkay tam veri ve Hikari kanıtını, Berkan BFF eşdeğerliği ve trace kayıtlarını, Doruk onaylı imaj ve limitleri, Aylin ekran ve uçtan uca demo akışını sağlamalı.
- Azra'nın S3, S5, S9 üç protokol pilotları ve izole k6 durdurma kontrolü doğrulandı. Güncel [pilot kanıtı](qa/DOGRULAMA.md) ve [kabul koşulları](qa/QA-DENEY-KABULU.md) esas alınır. Yeni sürümün canlı kontrolü henüz geçmedi.

### Günlük sıra • 21 Aralık planlama hedefi

15 Aralık QA doğrulama ve devir. 16 Aralık onaylı sürüm, seed, BFF ve smoke. 17 Aralık eşdeğer S1/S2/S2b ve güvenli alt basamaklar. 18 Aralık izin varsa 200 VU, ardından yeterli kapasite varsa 500 ve spike. 19 Aralık izleme çiftleri, izole tatbikat ve hazır ekler. 20 Aralık geçerli tekrarlar, grafikler, UI provası ve rapor. 21 Aralık kayıt denetimi ve teslim. Ön koşul gecikirse eksik ölçümler raporlanır, kullanıcı kararı olmadan kapsam azaltılmaz.

## 15 Aralık 2026 • ikinci denetim

21 Aralık teyitsiz hedeftir. 16 Aralık ortam ve vital kararı, 17–18 çekirdek, 19 ek koşular, 20 analiz ve demo, 21 paket kontrolü hedeflenir. Güvenlik veya izin eksikse kapsam açığını bildirin. Başarısız denemeleri gizlemeyin.

|Kümülatif plan|Yürütücü|Harici|Toplam|Otomatik ve harici tahmini süre|
|---|---:|---:|---:|---|
|Çekirdek|48|48|96|6 sa 42 dk – 9 sa 30 dk|
|Önerilen|156|48|204|15 sa 35 dk – 20 sa 11 dk|
|Tam|156|174|330|23 sa 59 dk – 30 sa 41 dk|

Süreli satırlar 78/186/312. Satır başına 60–120 sn geçiş ve 18 olay için ayrı ayrı 5–10 dk varsayımı kullanıldı. Tekrar koşuları, ekip bekleme ve ek toparlanma hariç. Yürütücü sayısı izin verilen koşu sayısı değildir. Şu anda izinli resmî koşu yok. Aktif iş tahmini ortam 2–3, yürütme gözetimi 4–6, analiz 4–7 ve teslim 2–4 saat. Gözetim makine süresiyle örtüşebilir.

## 16 Aralık 2026 • yerel doğrulama

Altı servisli main, veri kontrolü ve 44/44 smoke tamamlandı. Üç kısa yük denemesi kabul edildi. Tekrar gerektiren gRPC toparlanma ihlali nedeniyle üretici kapasitesi kanıtlanmış sayılmaz. Dört UI bulgusu açık. Öncelik vital sözleşmesi, izleme karşılaştırma ölçütü ve izinli kapasite basamaklarıdır. 96/204/330 planı korunur. Resmî grup yok. 21 Aralık teyitsiz hedeftir.
