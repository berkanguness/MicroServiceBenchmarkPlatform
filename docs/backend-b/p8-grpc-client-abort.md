# P8 — gRPC istemci iptali kontrolü (Backend B)

Kaynak: `docs/backend-a/implementation-contract.md` §10 P8 (2), R8, §7.4.

## Ortam
- Tarih (UTC): 2026-12-17T15:05:11Z – 2026-12-17T15:08Z
- Commit: d68be30
- `docker compose up -d --build lab-result-service`, profil `bench,seed`, reflection kapalı
- İstemci: grpcurl 1.9.4, proto `services/CommonProto/src/main/proto/lab.proto`
- Servis boştaydı (eşzamanlı yük yok)

## Komut
```
grpcurl -plaintext -max-time 0.005 -import-path services/CommonProto/src/main/proto -proto lab.proto \
  -d '{"patient_id": 1}' 127.0.0.1:9091 hospital.LabService/GetPatientLabHistory
```
İlk tur 20 deneme, ardından grpcurl çıktısını görmek için 5 deneme daha.

## Sonuç
| Kontrol | Sonuç |
|---|---|
| İstemci: `DeadlineExceeded` | 13 / 25 (ilk tur 10/20, ikinci tur 3/5) |
| Bağlantı aşamasında zaman aşımı (`Failed to dial target host ... context deadline exceeded`) | 12 / 25; bu istekler sunucuya ulaşmadı, sayılmadı |
| `lab_errors_total{protocol="GRPC",code="CLIENT_ABORTED"}` | önce 0.0, sonra 8.0 (artış 8) |
| WARN satırı (stack trace yok) | var, örnek: `WARN ... [grpc-worker-11] c.b.l.config.MicrometerLabErrorRecorder : lab error protocol=GRPC code=CLIENT_ABORTED cause=none` |
| ERROR / Exception satırı | 0 |
| `hikaricp_connections_active` | 0.0 |
| Sonraki normal istek (hasta 3, `GetPatientSummary`) | başarılı |
| `grpc_server_*` ölçümleri (bench) | var, 8 satır |
| gRPC işleyici thread'leri | `grpc-worker-N` (RFC 0001 §3.1, sabit 200 thread'lik havuz) |

**Karar:** PASSED

## Notlar
- Sunucu sayacı (8) istemci tarafındaki `DeadlineExceeded` sayısından (13) düşük. Sözleşme P8'e göre beklenen bir durum: cevabın son baytı yazıldıktan sonra gelen iptal sunucuda fark edilmez.
- `grpc_server_*` ölçümleri ilk gRPC çağrısından önce görünmez (sayaçlar ilk çağrıda oluşur). Bu kontrolde ilk turdan önce 0, sonra 8 satırdı.
- Diğer gRPC hata kodları (INTERNAL, INVALID_ARGUMENT, PATIENT_NOT_FOUND, UNAVAILABLE) kontrol boyunca 0 kaldı.