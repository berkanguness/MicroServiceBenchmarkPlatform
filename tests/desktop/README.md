# Windows masaüstü yöneticisi

Bu dizin kaynak kopyasıdır. Ayrı bir klasöre kopyalayın ve boş logs, reports, state alt dizinleri oluşturun. config/local.json yerelde kalır. repo değeri QA checkout dizini, source değeri mevcut Compose .env ve docker-compose.override.yml dosyalarının dizinidir. branch alanı azra/qa-final-acceptance, project alanı ym491local olmalıdır. Yerel kurulum güncelleyicisi var olan lab-postgres ve ym491local_lab-pgdata için tasarlanmıştır. Boş makinede temiz kurulum için QA checkout içindeki KURULUM.ps1 kullanılır. Ayrı kurulum paketinde KUR.cmd bu betiği çağırır. Hazır Docker Desktop, Git, PowerShell 7, Node 22+, npm, Chromium ve k6 gerekir. Kurulum yedi sürekli servisi başlatır. k6 profili plan denetiminde kalır.

BASLAT.cmd menüyü açar. 3 seçeneği bir değişiklik öncesinde geri dönüş bilgisini yazar. 6 içindeki YEREL seçimi kampanya izni oluşturmaz. 14, QA checkout içindeki frontend üretim paketini Vite ile yerel BFF üzerinden Playwright çalıştırır. PR #71 birleştirilene kadar yeni arayüzü ayrı kaynak dizininde sınayın. Kaynak yardımcısı Spotify ve Docker Desktop pencerelerine normal kapatma isteği gönderebilir. Etkin Visual Studio BackgroundDownload görevinin yalnız o çalıştırmasını durdurabilir. Sistem görev zamanlaması ve k6 koruma eşikleri değiştirilmez. Diğer bilgisayarlarda kullanmadan önce bu davranışları inceleyin.

Yerel config, izinler, loglar, ham deneyler, kullanıcı adresleri ve durum dosyaları depoya alınmaz.

## Yeni Windows bilgisayarinda ilk kurulum

Gereksinimler: Git, Node.js, npm, Docker Desktop, PowerShell 7 ve k6.

QA dalinda, depo ana dizininden:

    pwsh -NoProfile -File tests/desktop/KURULUM.ps1

Gercek kurulum icin:

    pwsh -NoProfile -File tests/desktop/KURULUM.ps1 -Apply

Kurulum mevcut proje konteynerlerini ve volume'larini korur.
Parolalar yerelde uretilir ve Git'e eklenmez.
Derlemeler seri yapilir ve kaynak kontrolu uygulanir.
Kurulum sonrasinda masaustundeki BASLAT.cmd kullanilir.

Dogrulama durumu: Plan testi basarili.
Temiz bilgisayarda gercek kurulum testi bekliyor.
Resmi benchmark izni olusturulmaz.
