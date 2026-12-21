# YM491 • İki bilgisayarlı teknik kapanış, 20 Aralık

Bu kayıt Acer üreticisinden doğrulanan bulguları ve denetleyicide gereken tamamlamaları ayırır. Başlangıç QA 23be5ffd4cc24cc808eb33276b0039fb0a8fdbdf, beklenen backend f5230d954ab7648b193c6ca5fe98eafeef62e755. Güncel main ayrı tutulur. Dondurulmuş sürümlere merge veya rebase uygulanmaz.

## Kanıt ayrımı

- Acer'da 17 koşu dizininde 80 kayıtlı dosya özeti eşleşti. Bu yalnız üretici tarafının bütünlük kontrolüdür. Kayıp veya hiç üretilmemiş ham çıktı yerine veri eklenmedi.
- 8ce147… smoke 44/44 ve ardından üç S1 hazırlığı 39/39 geçti. d0e3ce… S2 gRPC 1 VU 290/290. Bu kayıtlar eski hazırlık ve pilot kanıtıdır.
- e0434ff95cf24431811bcd0003625508 S2 REST denemesinde son üç yük örneği 19.257, 20.840, 16.534 sayfa/sn. Boş RAM 3.124, 2.869, 2.731 MiB. k6 çalışma kümesi 126,3–132,4 MiB. sustained-paging, geçersiz. Belirli bir uygulamaya nedensellik atfedilemez.
- 95d32d93dd9e47e382d997b456bf93af smoke, gRPC connect aşamasında context deadline exceeded. Kimlik aynı, k6 ve worker 0, kontroller 0/0. Bu başarısızlığı tamamlanma sayacıyla yakala. 13e47f… REST S1 1 VU, iki istek zaman aşımı, k6 ve worker 99. Önceki PowerShell kodlamasında 99 → 1 dönüşümü yeniden üretildi. İlk olayın SSH kodu için controller kaydı gereklidir.
- Controller üzerinde tests/k6/controller-audit.ps1 betiğine -Results ile eski sonuç klasörünü verin. Yerel dosyaları salt okunur denetler. Eski run.json içinde ayrı sshExitCode yoksa boş kalır. Controller çıkışını SSH kodu saymayın. İki kayıt için controller-ssh.stderr.log, controller-heartbeat.json ve generator-run.json dosyalarını yerinde karşılaştırın.
- Merve'de Docker Compose varsayılan yayınları loopback adresindedir. Gerçekte kullanılan override, önceden çalışan yönlendirme, dinleyici ve iki servis bağlantısını denetleyin. Acer'dan erişim zaman aşımı kaynağını doğrulamadan güvenlik duvarını değiştirmeyin. Yerel readiness, SHA, checksum, imaj ve limitleri önceki kanıtla karşılaştırın.
- Yeni QA iki makinede aynı commit ve aynı worker hash'i taşımalı. Üretici kopyası ile denetleyici eşleşmeden çalıştırmayın. Eski approval ve ready kayıtlarını değiştirmeyin. Yeni izin ve hazırlık kanıtı oluşturun. Smoke 44/44, üç kısa koşu, alt yük kanıtı ve üretici kapasitesi geçmeden yük artırmayın.

## Kapsam

Gereksinim Rev.2 İG-1–5 ve 4.1, Talimat Rev.2 adım 5–12, İlerleme Raporu bölüm 5–6 esas alındı. S1 özeti ve vital kapsamı ayrı değerlendirilir. S2 üç protokolde aynı 1.000 kalem, S2b yalnız test adı ve değer. S2b tek başına protokol üstünlüğü göstermez. Serileştirme süresi yalnız bağımsız sayaçla raporlanır.

|No|Görev|Durum|
|---|---|---|
|1|İki bilgisayar, SSH ve watchdog önceki işlevsel kanıtı|PASS|
|2|Önceki S2 gRPC pilotu ve hazırlık|PASS|
|3|S2 50 VU, üç protokol × üç tekrar|FAIL|
|4|S2b GraphQL × üç tekrar|BLOCKED|
|5|S1 200 VU × 120 sn|BLOCKED|
|6|500 VU kapasite|BLOCKED|
|7|Spike|BLOCKED|
|8|18 senaryo planı, satır sayısı ve bağımlılık denetimi|PASS|
|9|Uzak S8 fazları ve toparlanma|PENDING — kod ve sentetik denetim hazır, canlı kanıt yok|
|10|DB kesintisi, istemci iptali ve toparlanma|BLOCKED|
|11|Eşli izleme açık/kapalı ve %3|BLOCKED|
|12|Çift taraflı ham kanıt kabulü|PENDING — denetleyici tarafı 20 Ara tamamlandı ([teslim/KANIT-KABUL-TABLOSU.md](teslim/KANIT-KABUL-TABLOSU.md)), üretici tarafı Acer|
|13|Karşılaştırmalı performans analizi|PENDING|
|14|Nihai rapor ve teslim paketi|PENDING — iskelet ve paket hazır ([teslim/TESLIM-PAKETI.md](teslim/TESLIM-PAKETI.md)), sonuçlar ve ekip bölümleri bekliyor|

Çekirdek doğrudan 48 satır, en az 2 sa 24 dk. Buna 30 izleme koşusu eklenince 3 sa 54 dk. Kalan 18 hata alt deneyi ayrıca süre gerektirir. 96/204/330 planı korunur. Önerilen ve tam planın doğrudan 156 koşusu en az 9 sa 28 dk 39 sn. Tam planın süreli alt sınırı 17 sa 16 dk 39 sn. Kurulum, kararlılık, tekrar ve kesinti beklemeleri ayrıca eklenir.

S3, S5 karma yükler, S4 kapasite eğrisi, S8 doygunluk, S9 sabit hız ve S10 bağlantı karşılaştırması genişletilmiş plandadır. S6 cache, S7 boyut, S11 uçtan uca iz, S13 serileştirme, S14 yazma, S15 gecikme ve S16 sorgu telemetrisi için özel kanıt gerekir. S12 ve S17 geçerli kaynak kayıtlarından türetilir. Zorunlu hata deneyleri ve serileştirme taahhüdü ayrı takip edilir.

Geçerli resmî seri elde edilmedi. p95/p99, toplam ve başarılı işlem/s, hata oranı, CPU, RAM, ağ ve mesaj boyutu bekliyor. Eksik değer sıfır değildir. Başarısız koşular kanıt listesinde kalır. Farklı QA, backend, donanım veya izleme profillerini aynı tekrar grubunda birleştirmeyin.
