# Windows masaüstü yöneticisi

Bu dizin kaynak kopyasıdır. Ayrı bir klasöre kopyalayın ve boş logs, reports, state alt dizinleri oluşturun. config/local.json yerelde kalır. repo değeri QA checkout dizini, source değeri mevcut Compose .env ve docker-compose.override.yml dosyalarının dizinidir. branch alanı azratuncsezen-qa-performance-roadmap, project alanı ym491local olmalıdır. Yerel kurulum güncelleyicisi var olan lab-postgres ve ym491local_lab-pgdata için tasarlanmıştır. Boş makinede veri oluşturmaz.

BASLAT.cmd menüyü açar. 3 seçeneği bir değişiklik öncesinde geri dönüş bilgisini yazar. 6 içindeki YEREL seçimi kampanya izni oluşturmaz. 14 geçici UI konteyneri açar. Kaynak yardımcısı Spotify ve Docker Desktop pencerelerine normal kapatma isteği gönderebilir. Etkin Visual Studio BackgroundDownload görevinin yalnız o çalıştırmasını durdurabilir. Sistem görev zamanlaması ve k6 koruma eşikleri değiştirilmez. Diğer bilgisayarlarda kullanmadan önce bu davranışları inceleyin.

Yerel config, izinler, loglar, ham deneyler, kullanıcı adresleri ve durum dosyaları depoya alınmaz.
