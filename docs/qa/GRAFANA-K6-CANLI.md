# k6 ölçüm penceresini Grafana'ya bağlama

Varsayılan backend ve mevcut yedi servis korunur. `docker-compose.qa-live.yml` açıkça kullanıldığında tek salt okunur QA okuyucusu eklenir. `monitoring/prometheus-qa-live.yml` mevcut üç scrape hedefini korur, `qa-live-k6` hedefini ekler. Backend timer/histogram ayarları değiştirilmez.

Okuyucu mevcut `tests/k6/results/*-load-*/raw.json` dosyalarını artımlı okur. Yalnız `qa_operation_ms`, `qa_successes` ve `qa_operations` dikkate alınır; genel HTTP metriğindeki ısınma istekleri alınmaz. Kimlik, protokol ve senaryo etiketleri eşleşmelidir. p95/p99 ilerleyen ölçüm penceresinin kümülatif yüzdelikleridir; bitmiş ve doğrulanmış k6 summary'si asıl kayıttır. S8'in tüm-koşu yüzdeliği gösterilmez; faz raporu kullanılır. Geçersiz run.json görülen koşu yayımdan çıkarılır. Koşu eskiyse veya okuyucu dosyaya yetişememişse örnek yaşı panelde görülür; 45 saniyeden eski yüzdelikler çizilmez.

Grafana UID: `ym491-k6-live`. p95/p99, canlı başarı eğimi, uygulama CPU/belleği ve örnek yaşı aynı panodadır. Başarı eğimi, Prometheus örneklerinden yaklaşık canlı hızdır; nihai successfulRps, ölçüm süresine göre k6 summary'den alınır. Pilot ve resmî profiller ayrı etiketlenir. Bu paneller tek başına resmî kıyaslama veya başarı kararı vermez.

`tests/portable/Night-Acceptance.ps1` frontend/k6/UI kontrollerini, kodlama deneyini, Grafana dosya provisioning'ini, scrape hedefini ve 1 VU REST canlı veri yolunu sırayla sınar. Sonuçları yalnız yerel results altında tutar. Mevcut monitoring konteynerleri yeni dosya bağlarıyla yeniden oluşturulabilir; PostgreSQL, LabResultService ve PatientService yeniden başlatılmaz. Hedef project ve mevcut parola değerleri çalışan yerel konteynerlerden okunur; loga veya Git'e yazılmaz.

Yalnız kod kontrolleri için `-SkipLive` kullanılabilir; bu durumda canlı kabul tamamlandı sayılmaz. Gece kontrolü resmî yük kampanyası başlatmaz.
