# Teknik kapanış ve QA devri — 18 Aralık

Bu dal #71–74 birleşik kaynağını, 78f98e1 gece düzeltmelerini ve #75 Backend A kanıtlarını bir araya getirir. Main değiştirilmez. Dört ekip üyesinden yeni özellik geliştirmesi beklenmez; ortak yük kabulü #49 kapsamında QA tarafında sürer.

## Bu gece kapatılan kaynak işleri

- k6 PATH dışında `.copilot/tools/k6` altında da bulunur. Aynı çözüm gece kontrolü, CLI ve web koşucusunun kullandığı PowerShell koşucusunda geçerlidir.
- #75'teki dokuz registry manifest-list digest'i Compose ve Dockerfile'lara uygulanır. PostgreSQL 17.12 Testcontainers ile aynı digest'i kullanır. Canlı QA okuyucusunun onuncu (Node 24) digest'i mevcut yerel imajdan alınır; registry'de doğrulanmadan sabitlenmiş sayılmaz.
- Eski QA dalını indiren kurulum yerine tam SHA'lı Git bundle ile temiz 16 GB kurulumu hazırlanır. Backend bu kaynaktan derlenir ve `/actuator/info` SHA'sı eşleşir. Resmî ölçüm onayı otomatik verilmez.
- Tamamlanmış gerçek pilotun p95 ve başarılı RPS değerleri k6 UI grafiklerinde masaüstü ve mobil görünümde kontrol edilir. Bu son görsel kontrol salt okunur yeniden gösterimdir; başka bir yük başlatmaz. Gerçek UI'dan k6 başlatma kanıtı #73'te ayrıca vardır.
- Her yeni kaynakta Node regresyonları, frontend derlemesi, Playwright, Java kodlama deneyi, Grafana/Prometheus ve 1 VU gerçek pilot kabulü çalışır. `technical-closure.json` yalnız hepsi geçince yazılır. Windows'a özgü beş test Linux hazırlık ortamında atlanır; Windows'taki tam çıktı esastır.

## Kapsam sınırı ve çalışma ortamı

İmajların kaynakta sabitlenmesi, hâlen çalışan eski backend/PostgreSQL'in sessizce güncellendiği anlamına gelmez. Bu geceki son kabul mevcut backend'in gerçek SHA'sını ayrıca kaydeder. Yeni 16 GB makinede sabit kaynak/imajlar kurulup yeniden doğrulanır; bu normal QA ortam hazırlığıdır. Temiz kurulum o makinede denenmeden denenmiş sayılmaz.

Son İlerleme Raporu ile uyumlu S1 hasta özeti korunur. İlk gereksinimdeki vital ifadesiyle fark raporlanır; danışman onayı varmış gibi gösterilmez. Yeni vital uçları, veri veya proto eklenmez.

## Hafta sonu Azra'nın işleri

1. 16 GB temiz kurulum, SHA/full checksum, smoke, gerçek CPU/RAM ve k6 kapasite basamakları.
2. Protokoller arası S1/S2 tekrarları; S2b dar seçimini ayrı tutma. S1 hedefi 200 VU / 120 saniyedir.
3. #49: 50 → 200 → 500 VU ve spike. 200 VU'da protokol hatası olmaması; 500/spike doygunluğu ve güvenli duruşların dürüst kaydı. 500'ün hatasız olması bitiş şartı değildir.
4. Resmî koşularda REST/GraphQL/gRPC aynı ve en az 30 saniye istemci timeout'u. Gece kısa pilotunun 5 saniye ayarı bu kampanyanın yerine geçmez.
5. REST iptal yolunu 200 VU sırasında tekrar deneme. Sunucu tarafı tetiklenmezse `denenemedi` kaydı korunur; geçer sayılmaz. GraphQL'in sözleşmedeki kısıtı ayrı raporlanır.
6. İzleme açık/kapalı eşleştirmesi, hata/toparlanma ve %3 hedefinin ölçülmesi. Yeni QA okuyucusu da kullanılan izleme düzeninde açıkça kaydedilir.
7. Ham kanıtlar, geçerlilik ayrımı, istatistik/grafik, final rapor ve sunum.

18 senaryo korunur. 330 genişletilmiş satırın tamamı zorunlu çekirdek deney, rapor ve sunumun önüne geçirilmez. Ekip üyelerinin geliştirmesinin bitmesi ortak deneylerin yapılmış olduğu anlamına gelmez.
