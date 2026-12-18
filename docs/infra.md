# Altyapı (Docker Compose) Kullanım Kılavuzu

Bu doküman, projenin Docker ortamını (PostgreSQL + Prometheus + cAdvisor + Grafana) nasıl çalıştıracağını anlatır.

## Gereksinimler
- Docker Desktop (Windows / Mac) veya Docker Engine + Compose (Linux)

## İlk kurulum
1. `.env.example` dosyasını kopyalayıp adını `.env` yap:
   ```
   cp .env.example .env
   ```
2. `.env` içindeki değerleri doldur:

| Değişken | Ne işe yarar |
|---|---|
| `LAB_DB_PASSWORD` | PostgreSQL (`labdb`) kullanıcısı `lab`'ın şifresi |
| `GRAFANA_ADMIN_PASSWORD` | Grafana `admin` kullanıcısının şifresi |

`.env` dosyası `.gitignore`'dadır, **asla commit'lenmez**. `GRAFANA_ADMIN_PASSWORD` veya `LAB_DB_PASSWORD` eksikse `docker compose up` açıklayıcı bir hata verir ve hiçbir servis başlamaz, bu yüzden ikisini de doldur.

## Çalıştırma
```
docker compose up -d --build   # hepsini arka planda başlat (kod değiştiyse yeniden derler)
docker compose ps         # durumlarına bak
docker compose logs grafana --tail 30
docker compose down       # durdur (veri korunur)
```

## Servisler ve portlar

| Servis | Adres | Not |
|---|---|---|
| Prometheus | http://localhost:9090 | Metrikleri toplar (15 sn'de bir, 7 gün saklanır). Targets: Status → Targets. Sadece bu bilgisayardan erişilir (`127.0.0.1`) |
| cAdvisor | http://localhost:8082 | Konteyner CPU / RAM / ağ metriklerini üretir. Sadece bu bilgisayardan erişilir (`127.0.0.1`) |
| Grafana | http://localhost:3000 | Sadece bu bilgisayardan erişilir (`127.0.0.1`) |
| LabResultService | http://localhost:8080 (REST), localhost:9091 (gRPC), http://localhost:8081/actuator/prometheus (metrikler) | PostgreSQL hazır olunca başlar, ilk açılışta örnek veriyi (1000 hasta) kendisi yükler. Deneme: http://localhost:8080/api/v1/patients/1/summary |
| PatientService | http://localhost:8085/api/bff/patients/1/lab?protocol=rest | LabResultService'e REST, gRPC veya GraphQL ile bağlanan BFF (`protocol=rest`, `grpc` ya da `graphql`). LabResultService `healthy` olunca başlar |
| Frontend | http://localhost:5173 | Hastane arayüzü (nginx). `/api/bff/` isteklerini PatientService'e, diğer `/api/` isteklerini LabResultService'e yönlendirir |

## Grafana'ya giriş
- Kullanıcı: `admin`
- Şifre: `.env` içindeki `GRAFANA_ADMIN_PASSWORD`
- Prometheus veri kaynağı ve **Konteyner İzleme** dashboard'u otomatik yüklenir (provisioning), elle kurulum gerekmez.
- Dashboard dosyadan yüklendiği için arayüzden kaydedilemez (Grafana "Cannot save provisioned dashboard" der). Değişiklik için JSON'u dışa aktarıp `monitoring/grafana/provisioning/dashboards/konteyner-izleme.json` dosyasına yazın.

## Sık karşılaşılan durumlar
- **Şifreyi `.env`'de değiştirdim ama giriş çalışmıyor:** Grafana şifreyi ilk açılışta kendi volume'una yazar. Verileri silmeden sıfırlamak için: `docker compose exec grafana grafana cli admin reset-admin-password '<yeni-şifre>'`. PostgreSQL şifresi de ilk kurulumda oluşturulur. Sonraki değişiklik, yetkili bir bağlantıyla rol parolasını değiştirip uygulama ayarlarını eşitlemeyi gerektirir; volume silmek gerekmez.
- **Port zaten kullanımda hatası:** Aynı portu kullanan başka bir program var, onu kapat.
- **CPU/Bellek panelleri "No data" gösteriyor:** cAdvisor'un Docker/containerd'e bağlanıp bağlanmadığına bak: `docker compose logs cadvisor | grep "container factory"` (Windows PowerShell'de `grep` yerine `Select-String "container factory"`). docker veya containerd satırında "failed" yazıyorsa konteyner bazlı metrik gelmez.

## cAdvisor notları
- cAdvisor v0.61.1 kullanılır (Docker 29 ile uyumlu). Docker ve containerd soketlerine `--docker` ve `--containerd` bayraklarıyla bağlanır (`docker-compose.yml`'de ekli).
- Dashboard'da konteynerler `lab-grafana` gibi adlarıyla görünür. Ağ trafiği konteyner başına (`eth0`, gelen ve giden) ölçülür.

## Ortamı tamamen sıfırlama
`docker compose down -v` tüm volume'ları siler (PostgreSQL, Prometheus ve Grafana verisi dahil). Sadece gerçekten sıfırdan başlamak istediğinde kullan, sonra `docker compose up -d` ile yeniden kur.

## k6 (yük testi)

k6 normal `docker compose up` ile başlamaz, ayrı bir profildir (`grafana/k6:2.3.0`). Smoke testi:

    docker compose run --rm k6
    docker compose run --rm -e PROTOCOL=graphql k6

Test dosyaları `tests/k6` klasöründen okunur, servise Docker ağı içinde `http://lab-result-service:8080` adresiyle ulaşır. Varsayılan protokol `rest`.

k6, servislerden ayrı bir CPU çekirdeğinde çalıştırılmalıdır (ölçümü etkilemesin). Çekirdek `K6_CPUSET` ile verilir, varsayılan `0`:

    $env:K6_CPUSET="10-11"; docker compose run --rm k6

## Kaynak limitleri

| Servis | CPU | RAM |
|---|---|---|
| lab-result-service | 2 | 1 GiB |
| patient-service | 1 | 512 MiB |
| postgres | 2 | 1 GiB |
| frontend | 0.5 | 128 MiB |

İki Java servisinde GC ve heap sabittir (ölçümlerde dalgalanma olmasın diye):

- lab-result-service: `-XX:+UseG1GC -Xms512m -Xmx512m -XX:ActiveProcessorCount=2 -XX:+ExitOnOutOfMemoryError`
- patient-service: `-XX:+UseG1GC -Xms256m -Xmx256m -XX:ActiveProcessorCount=1 -XX:+ExitOnOutOfMemoryError`

Not: yalnızca `MaxRAMPercentage` ile JVM, 2 CPU / 1 GiB'ta SerialGC seçer ve heap'i dinamik büyütür.

## Üç protokollü Compose smoke ve kayıt

k6 servisi `lab-result-service:9091` gRPC adresini ve salt okunur `/proto/lab.proto` dosyasını kullanır. Sonuçlar `tests/k6/results/compose-smoke/` altında saklanır; kaynak betikleri salt okunur kalır. İlk kullanımda bu klasörü oluşturun (Linux'ta komutu çalıştıran kullanıcının yazma izni olmalı).

PowerShell:

```powershell
New-Item -ItemType Directory -Force tests/k6/results/compose-smoke | Out-Null
$id = [guid]::NewGuid().ToString('N')
docker compose run --rm --no-deps -e PROTOCOL=all -e "SUMMARY_PATH=/results/$id.json" k6
if ($LASTEXITCODE -ne 0) { throw 'Smoke basarisiz; kaydi inceleyin.' }
```

Mevcut servisler önceden hazır olmalı. Bu komut 1 VU / 1 iterasyon işlevsel smoke çalıştırır. Resmî kampanya veya kapasite testi değildir. Tekrarlarda benzersiz sonuç adı kullanın. Ana makinede k6 kullanımı ve konteyner k6 kullanımı farklı üretici ortamlarıdır; sonuçlarını aynı kampanyada birleştirmeyin.

## Son altyapı kabulü

`node tests/k6/verify-infra.mjs` kurulum değiştirmeden Compose bağlarını, yerel Docker bağlamını, yedi servisi, PostgreSQL volume'ünü ve mevcut SHA/veri/BFF/telemetri kapılarını denetler. Rapora parola veya ham hasta gövdesi yazmaz; sonuç `tests/k6/results/infra-*.json` altındadır. Kontrol mevcut servisleri yeniden başlatmaz.

`bench` ve `bench,bench-nomon` profilleri kodda hazırdır. İzleme açık/kapalı ek yük sonucu ancak QA'nın eş koşullu deneylerinden sonra kabul edilir. Bu bir yapılandırma kontrolüyle tamamlanmış sayılmaz.

Mevcut Grafana panosu canlı CPU, RAM ve ağı gösterir. Backend sözleşmesi percentile histogramlarını kapalı tutar; olmayan histogramlardan p95/p99 üretilmez. p95/p99 kaynağı k6 ölçüm penceresidir. Grafana'da bu yüzdeliklerin de gösterilmesi talebi için k6 verisinin ayrı bir veri yolu ile Grafana'ya aktarılması gerekir; mevcut pano bunu sağlamaz. Bu belge bu açığı kapanmış göstermez.

Yeni 16 GB bilgisayarda temiz kurulum ve birleşmiş sürüm kabulü ayrıca yürütülür. Bunlar yeni özellik geliştirme görevi değil, son QA/DevOps kabul kanıtıdır.
