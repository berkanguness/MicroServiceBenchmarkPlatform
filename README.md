# 🏥 Hospital Microservices Benchmark Platform
> **YM491 Araştırma Projesi**  
> Mikroservis Mimarilerinde İletişim Protokollerinin Başarım Analizi (REST vs. gRPC vs. GraphQL)

## 📌 Proje Hakkında
Bu proje; hasta ve laboratuvar tahlil sistemleri senaryosu üzerinden REST, gRPC ve GraphQL protokollerinin gecikme (latency), saniye başına istek (RPS), ağ yükü (payload boyutu) ve donanım kaynak tüketimini (CPU/RAM) deneysel olarak karşılaştırmaktadır.

## 🛠️ Mimari ve Teknoloji Yığını
- **Backend:** Java 21, Spring Boot 4.1.1, Maven
- **Frontend:** React, TypeScript, Tailwind CSS, Vite
- **Protokoller:** REST (JSON), gRPC (HTTP/2 + Protobuf), GraphQL
- **Veritabanı:** PostgreSQL
- **Yük Testi:** k6
- **Gözlemlenebilirlik:** Prometheus, cAdvisor, Grafana
- **Altyapı:** Docker & Docker Compose

## 🚀 Hızlı Başlangıç (Quick Start)

Gereken: Docker Desktop (açık ve çalışır durumda) ve Git. Başka bir şey kurmak gerekmez.

```powershell
git clone https://github.com/berkanguness/MicroServiceBenchmarkPlatform.git
cd MicroServiceBenchmarkPlatform
Copy-Item .env.example .env        # macOS/Linux: cp .env.example .env  (sonra .env içindeki iki şifreyi değiştir)
docker compose up -d --build
```

İlk çalıştırmada imajlar indirilir ve build edilir (birkaç dakika sürebilir). Hazır olunca:

| Ne | Adres |
|---|---|
| Frontend | http://localhost:5173 |
| LabResultService | http://localhost:8080 |
| PatientService (BFF) | http://localhost:8085 |
| Grafana | http://localhost:3000 (kullanıcı `admin`, şifre `.env` içindeki `GRAFANA_ADMIN_PASSWORD`) |
| Prometheus | http://localhost:9090 |

Durumu görmek için `docker compose ps`, durdurmak için `docker compose down` (`-v` ekleme, veritabanı verisini siler).

k6 smoke testi: `docker compose run --rm k6`

Ayrıntılar için [docs/infra.md](docs/infra.md).
