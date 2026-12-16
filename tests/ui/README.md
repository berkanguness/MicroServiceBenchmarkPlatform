# Yerel UI denetimi

Masaüstünde 14 seçeneği kullanılır. Tek Chromium çalışanı ve 11 kontrol vardır. k6 süreçleri ve bekleyen kampanya kilidi denetlenir. Ham kayıt ve trace paylaşılmaz.

LabResultService ölçüm profili tarayıcıya CORS izni vermez. Bu yüzden menü aynı imajdan sadece UI için geçici bir servis açar. Varsayılan profilde seed ve Flyway kapalıdır. PostgreSQL bağlantısında default_transaction_read_only etkinleştirilir. Sadece http://127.0.0.1:4173 kaynağına izin verilir. Chromium'un localhost:8080 TCP hedefi 127.0.0.1:18080'e yönlendirilir. Tarayıcı güvenliği korunur. Yanıt taklidi yapılmaz. API denetimleri de bu porta gider. Bu yöntem frontend'in bench profiline doğrudan bağlanabildiğini kanıtlamaz.

Menü dışında Playwright çalıştırıldığında varsayılan hedef 8080'dir. CORS kapalıysa T04 başarısız olmalıdır. Önceden üretilen sonuç için tests/ui dizininde `npm run report -- <kimlik>` kullanılır. Kimlik, ui-review- sonrasındaki kısımdır. Teste özgü tanı kaydı yoksa ilgili başarılı görünen sonuç doğrulanmamış sayılır. Çıktılar ui.md, ui.csv ve ui-summary.json'dur. Başarısız veya eksik pakette çıkış kodu 1 olur.
