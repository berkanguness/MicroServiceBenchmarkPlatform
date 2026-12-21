# Gece raporu — 21 Aralık 2026

## Sabah eki (21 Aralık 2026, 10:55 — elle eklendi; aşağıdaki otomatik rapor değiştirilmedi)

- **Zincirin bitişi:** Gece zinciri (PID 4504) en son 02:49:49'da `close-environment` adımını kaydetti; bu rapor 02:49:50'de üretildi. Ardından süreç `report` adımını kaydetmeden sonlandı ve `git` adımı hiç çalışmadı. Çıktı dosyaya yönlendirilmediği ve Windows uygulama günlüğünde olay bulunmadığı için sonlanma nedeni: **NEDEN BİLİNMİYOR**. 02:50–10:30 arasında başka iş yapılmadı. Bu dosya, sonuçlar ve envanter sabah elle commit'lendi.
- **S8b:** 9 denemenin hiçbirinde DB kesintisi uygulanmadı (`sonuclar/gece-zincir/s8b-run1.out`: her satırda `outage injected False`). Acer `k6.started` işaretini yazdı (her deneme klasöründe var), ancak denetleyici işareti okuyamadı. Okuma hatasının nedeni bu kayıtlarla belirlenemedi. Tekrar çağrısı boş betik yoluyla başladı (`s8b-rerun.err`: "-File '' … The path is empty", çıkış 64); bu, zincir betiğindeki bir hatadır. S8b sonucu bu gece için **KARAR VERİLEMEDİ**. Düzeltilmiş çalıştırıcıyla (`36ee83a`) 11:01–12:05 arasında yapılan yeni seride 9/9 deneme geçerli ve geçti; üç protokolde **SAĞLANDI** (resmî S8 değildir). Kanıt: `sonuclar/s8b-run2/SONUC.md`, envanter: `SHA-ENVANTERI-SABAH.md`.
- **İstemci iptali:** Aşağıdaki "SAĞLANMADI" etiketi önceden kayıtlı kuralın sonucudur. Ölçüt ölçüt ayrım `sonuclar/istemci-iptali/DEGERLENDIRME.md`'dedir: ihlal yalnız "tam 100 sonraki istek" sayım ölçütündedir (101/0); sızıntı, hata, havuz boşalması ihlali yoktur; GraphQL'de sunucu tarafı iptal gözlenemez ve doğrulanmamıştır.
- **Ham kanıt arşivi:** 5 MiB üstü dosyalar (S8b `points.csv.gz`, ~8 MB × 6) Git'e eklenmedi. Gece klasörlerinin tamamı `C:\Users\Merve\AppData\Local\YM491\Kanit-Arsiv\gece-20261221\` altında; 573 dosyanın SHA-256 listesi `sonuclar/gece-zincir/HAM-ARSIV-SHA256.txt` (liste dosyasının SHA-256'sı `271c6e60c740f1ee0372878436597a2c53b74c0b7cff079b47ea9036f87ec846`).

Otomatik üretildi (`make-night-report.mjs`, 2026-12-20T23:49:50.269Z). Kaynak: `gece-night-chain-status.json`, `gece-night-chain.log` ve deney klasörleri. Gece başlangıcı 01:12:48 (+03:00); 09:30'dan sonra yeni yük yok; kesin bitiş 10:30.

| Görev | Deney | Gereksinim sonucu | Başlangıç → bitiş | Kanıt |
|---|---|---|---|---|
| 1. İzleme ON/OFF ek yükü ≤ %3 | yürütüldü | **SAĞLANMADI** | 20 Ara 23:08 → — | `sonuclar/izleme-ek-yuku/` |
| 2. İstemci iptali | yürütüldü | **SAĞLANMADI** | — → — | `sonuclar/istemci-iptali/` |
| 3. S8b yük altında DB kesintisi | yürütüldü | **KARAR VERİLEMEDİ** | — → — | `sonuclar/s8b/` |
| 4. S2 ağ/bayt tablosu | mevcut veriden üretildi | ölçüm değil (tablo) | 01:18 → 01:20 | `sonuclar/ag-bayt/AG-BAYT.md` |

Testin çalışmış olması gereksinimin sağlandığı anlamına gelmez; sonuç sütunu önceden kayıtlı kurallardan gelir. S8b ve istemci iptali resmî kampanya S8 sonucu değildir.

## 1. İzleme ON/OFF

Kapsam: yalnız uygulama içi izleme (Spring Actuator Prometheus uç noktası ve Micrometer kaydı, `bench-nomon` profili). Prometheus sunucusu, Grafana ve cAdvisor gibi dış bileşenler iki kolda da aynı durumdaydı; sonuç bütün izleme sisteminin ek yükü değildir.

| Protokol | Geçerli çift | p95 Δ% medyan | CPU-s Δ% medyan | Sonuç |
|---|---|---|---|---|
| rest | 5/5 | 0.00 | 12.48 | > %3 (sağlanmadı) |
| graphql | 5/5 | 0.00 | 0.92 | ≤ %3 (sağlandı) |
| grpc | 4/5 | 0.00 | 2.79 | eksik (4/5 geçerli çift; karar verilmedi) |

**Analiz çıktısı:** karar verilemedi (eksik çift var). **Gereksinim sonucu:** SAĞLANMADI (ön kayıt: gereksinim yalnız üç protokolde de sağlanırsa karşılanır).

Geçerli çiftlerde yayılım ve kol sırası (sonucu değiştirmez; yorum için):

| Protokol | CPU-s Δ% min…maks | p95 Δ% min…maks | İlk koşan kol (OFF/ON sayısı) |
|---|---|---|---|
| rest | -8.9…23.7 | 0.0…14.3 | 5/0 |
| graphql | -13.6…8.9 | -12.5…33.3 | 2/3 |
| grpc | -1.7…15.0 | 0.0…16.7 | 3/1 |

Çift içi farklar geniş bir aralığa yayılıyor. REST çiftlerinin hepsinde rastgele sıra OFF kolunu önce koşturdu; sıra etkisi bu deneyde ayrıştırılamaz (hipotez, kanıtlanmadı). Sonuç önceden kayıtlı kurala göre verilmiştir; sonuç sınır altına düşene kadar yeniden koşulmadı.

Geçersiz denemeler (silinmedi): p1 grpc OFF a1; p1 grpc ON a2; p2 graphql ON a1; p3 grpc OFF a1; p3 grpc ON a1; p4 graphql OFF a1; p5 grpc OFF a1; p5 grpc ON a1. Geçersizlik gerekçesi önceden kayıtlı kuraldır (başlayan işlem tam 24.000, düşen 0). Kök neden: 1/gRPC OFF ve 5/gRPC OFF'ta aynı anda kaynak olayları kayıtlı (Merve paging sıçraması; Acer'da Windows bileşen hizmeti); 23.999 durumları ve 3/gRPC'deki birkaç iterasyonluk düşüş için **NEDEN BİLİNMİYOR** (hipotez: k6 sahne kapanışında son isteğin zamanlaması; doğrudan kanıt yok).

## 2. İstemci iptali

| Protokol | Tekrar | İptal edilen | Sunucu CLIENT_ABORTED | Havuz boşalma (s) | Sızıntı | Sonraki normal | pass | Kaynak kural |
|---|---|---|---|---|---|---|---|---|
| rest | 1 | 601 | 38 | 0.6 | 0 | 101/100, hata 0 | false | false |
| graphql | 1 | 600 | 0 | 0.5 | 0 | 101/100, hata 0 | false | false |
| grpc | 1 | 20 | 2 | 0.6 | 0 | 101/100, hata 0 | false | false |
| rest | 2 | 601 | 55 | 0.5 | 0 | 100/100, hata 0 | true | true |
| graphql | 2 | 601 | 0 | 0.5 | 0 | 101/100, hata 0 | false | false |
| grpc | 2 | 15 | 0 | 0.5 | 0 | 100/100, hata 0 | true | false |
| rest | 3 | 601 | 26 | 0.5 | 0 | 101/100, hata 0 | false | false |
| graphql | 3 | 601 | 0 | 0.5 | 0 | 101/100, hata 0 | false | false |
| grpc | 3 | 317 | 3 | 0.5 | 0 | 101/100, hata 0 | false | false |

Protokol sonuçları: REST SAĞLANMADI, GraphQL SAĞLANMADI, gRPC SAĞLANMADI. GraphQL'de sunucu `CLIENT_ABORTED` üretmediği için sunucu tarafı iptal gözlenemez ve doğrulanmış sayılmaz.

## 3. S8b

| Tekrar | Protokol | Deneme | Geçerli | Kesinti (s) | Hata | Yeniden bağlanma (s) | Toparlanma (s) | PG sağlıklı (s) | Veri kümesi | Restart sayacı | Sonuç |
|---|---|---|---|---|---|---|---|---|---|---|---|
| r1 | graphql | 1 | HAYIR: outage not injected | — | — | — | — | — | aynı | 0 | — |
| r1 | grpc | 1 | HAYIR: outage not injected | — | — | — | — | — | aynı | 0 | — |
| r1 | rest | 1 | HAYIR: outage not injected | — | — | — | — | — | aynı | 0 | — |
| r2 | graphql | 1 | HAYIR: outage not injected | — | — | — | — | — | aynı | 0 | — |
| r2 | grpc | 1 | HAYIR: outage not injected | — | — | — | — | — | aynı | 0 | — |
| r2 | rest | 1 | HAYIR: outage not injected | — | — | — | — | — | aynı | 0 | — |
| r3 | graphql | 1 | HAYIR: outage not injected | — | — | — | — | — | aynı | 0 | — |
| r3 | grpc | 1 | HAYIR: outage not injected | — | — | — | — | — | aynı | 0 | — |
| r3 | rest | 1 | HAYIR: outage not injected | — | — | — | — | — | aynı | 0 | — |

- rest: KARAR VERİLEMEDİ (0/3 geçerli deneme) (0/3 geçerli, 0 geçti)
- graphql: KARAR VERİLEMEDİ (0/3 geçerli deneme) (0/3 geçerli, 0 geçti)
- grpc: KARAR VERİLEMEDİ (0/3 geçerli deneme) (0/3 geçerli, 0 geçti)

**Genel:** KARAR VERİLEMEDİ

## Zincir adımları

```
{
 "r1-wait-onoff": {
  "startedAt": "2026-12-21T01:36:48.5006619+03:00",
  "lastLog": [
   "01:37:42 restoring monitoring ON (bench,seed)",
   "01:37:56 restored modeVerified=True"
  ],
  "status": "finished",
  "endedAt": "2026-12-21T01:38:08.5618559+03:00",
  "minutes": 1.3,
  "normal": {
   "at": "2026-12-21T01:38:08.8131937+03:00",
   "postgres": "healthy",
   "service": "healthy",
   "monitoringOn": true,
   "backend": "f5230d954ab7648b193c6ca5fe98eafeef62e755",
   "dataset": "a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d",
   "healthy": true
  }
 },
 "r1-onoff-analysis": {
  "startedAt": "2026-12-21T01:38:08.9271792+03:00",
  "overall": "karar verilemedi (eksik ├ğift var)",
  "status": "finished",
  "endedAt": "2026-12-21T01:38:09.0410606+03:00",
  "minutes": 0,
  "normal": {
   "at": "2026-12-21T01:38:09.2095275+03:00",
   "postgres": "healthy",
   "service": "healthy",
   "monitoringOn": true,
   "backend": "f5230d954ab7648b193c6ca5fe98eafeef62e755",
   "dataset": "a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d",
   "healthy": true
  }
 },
 "cancel-run1-child": {
  "deadline": "2026-12-21T02:08:09.3225469+03:00",
  "pid": 16072
 },
 "r1-cancel": {
  "startedAt": "2026-12-21T01:38:09.3170189+03:00",
  "exit": 0,
  "status": "finished",
  "endedAt": "2026-12-21T01:54:16.1095597+03:00",
  "minutes": 16.1,
  "normal": {
   "at": "2026-12-21T01:54:16.2661434+03:00",
   "postgres": "healthy",
   "service": "healthy",
   "monitoringOn": true,
   "backend": "f5230d954ab7648b193c6ca5fe98eafeef62e755",
   "dataset": "a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d",
   "healthy": true
  }
 },
 "s8b-run1-child": {
  "deadline": "2026-12-21T04:32:16.3618597+03:00",
  "pid": 14640
 },
 "s8b-rerun-child": {
  "deadline": "2026-12-21T04:32:16.3618597+03:00",
  "pid": 10396
 },
 "r1-s8b": {
  "startedAt": "2026-12-21T01:54:16.3619375+03:00",
  "exit": 0,
  "notRun": [],
  "rerun": {
   "exit": 64,
   "keys": [
    "r1/graphql",
    "r1/grpc",
    "r1/rest",
    "r2/graphql",
    "r2/grpc",
    "r2/rest",
    "r3/graphql",
    "r3/grpc",
    "r3/rest"
   ],
   "timedOut": false
  },
  "invalidAttempt1": [
   "r1/graphql",
   "r1/grpc",
   "r1/rest",
   "r2/graphql",
   "r2/grpc",
   "r2/rest",
   "r3/graphql",
   "r3/grpc",
   "r3/rest"
  ],
  "status": "finished",
  "endedAt": "2026-12-21T02:49:28.5426293+03:00",
  "minutes": 55.2,
  "normal": {
   "at": "2026-12-21T02:49:28.6948559+03:00",
   "postgres": "healthy",
   "service": "healthy",
   "monitoringOn": true,
   "backend": "f5230d954ab7648b193c6ca5fe98eafeef62e755",
   "dataset": "a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d",
   "healthy": true
  }
 },
 "r2-cancel": {
  "startedAt": "2026-12-21T02:49:28.8011877+03:00",
  "status": "not needed",
  "endedAt": "2026-12-21T02:49:28.8045571+03:00",
  "minutes": 0,
  "normal": {
   "at": "2026-12-21T02:49:28.9552186+03:00",
   "postgres": "healthy",
   "service": "healthy",
   "monitoringOn": true,
   "backend": "f5230d954ab7648b193c6ca5fe98eafeef62e755",
   "dataset": "a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d",
   "healthy": true
  }
 },
 "r2-s8b": {
  "startedAt": "2026-12-21T02:49:29.0611181+03:00",
  "invalidAfterRerun": "see analysis",
  "status": "not needed (no unstarted slots)",
  "endedAt": "2026-12-21T02:49:35.3938287+03:00",
  "minutes": 0.1,
  "normal": {
   "at": "2026-12-21T02:49:35.5446255+03:00",
   "postgres": "healthy",
   "service": "healthy",
   "monitoringOn": true,
   "backend": "f5230d954ab7648b193c6ca5fe98eafeef62e755",
   "dataset": "a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d",
   "healthy": true
  }
 },
 "r3-cancel": {
  "startedAt": "2026-12-21T02:49:35.6494099+03:00",
  "status": "not needed",
  "endedAt": "2026-12-21T02:49:35.6516575+03:00",
  "minutes": 0,
  "normal": {
   "at": "2026-12-21T02:49:35.8231090+03:00",
   "postgres": "healthy",
   "service": "healthy",
   "monitoringOn": true,
   "backend": "f5230d954ab7648b193c6ca5fe98eafeef62e755",
   "dataset": "a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d",
   "healthy": true
  }
 },
 "r3-s8b": {
  "startedAt": "2026-12-21T02:49:35.9306570+03:00",
  "invalidAfterRerun": "see analysis",
  "status": "not needed (no unstarted slots)",
  "endedAt": "2026-12-21T02:49:42.1935907+03:00",
  "minutes": 0.1,
  "normal": {
   "at": "2026-12-21T02:49:42.3438845+03:00",
   "postgres": "healthy",
   "service": "healthy",
   "monitoringOn": true,
   "backend": "f5230d954ab7648b193c6ca5fe98eafeef62e755",
   "dataset": "a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d",
   "healthy": true
  }
 },
 "s8b-analysis": {
  "startedAt": "2026-12-21T02:49:42.4484944+03:00",
  "overall": "KARAR VER─░LEMED─░",
  "status": "finished",
  "endedAt": "2026-12-21T02:49:48.8269386+03:00",
  "minutes": 0.1,
  "normal": {
   "at": "2026-12-21T02:49:48.9821512+03:00",
   "postgres": "healthy",
   "service": "healthy",
   "monitoringOn": true,
   "backend": "f5230d954ab7648b193c6ca5fe98eafeef62e755",
   "dataset": "a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d",
   "healthy": true
  }
 },
 "close-environment": {
  "startedAt": "2026-12-21T02:49:49.0851932+03:00",
  "note": "database started if needed, service and monitoring checked",
  "status": "finished",
  "endedAt": "2026-12-21T02:49:49.0860696+03:00",
  "minutes": 0,
  "normal": {
   "at": "2026-12-21T02:49:49.2428993+03:00",
   "postgres": "healthy",
   "service": "healthy",
   "monitoringOn": true,
   "backend": "f5230d954ab7648b193c6ca5fe98eafeef62e755",
   "dataset": "a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d",
   "healthy": true
  }
 }
}
```

## Git dışında tutulan büyük dosyalar (5 MiB üstü)

- `C:\Users\Merve\AppData\Local\Temp\claude\7dde00475c211018\f78e19e2-5425-4de1-a11d-c790fc0fa50b\scratchpad\s8b-run1\r1-graphql-a1-bb0617a0\points.csv.gz` — 8028404 bayt — `572ae12115e1b2d4f40322b2f3cc2215e138df3f539f427fb88d6f0b2a4dd53d`
- `C:\Users\Merve\AppData\Local\Temp\claude\7dde00475c211018\f78e19e2-5425-4de1-a11d-c790fc0fa50b\scratchpad\s8b-run1\r1-rest-a1-cbbe73a6\points.csv.gz` — 8023876 bayt — `c66b11863f3e971eb83597da9bf29672febd3fd740f8829f0e456b51f37a3e47`
- `C:\Users\Merve\AppData\Local\Temp\claude\7dde00475c211018\f78e19e2-5425-4de1-a11d-c790fc0fa50b\scratchpad\s8b-run1\r2-graphql-a1-b9ebdc5f\points.csv.gz` — 8051651 bayt — `f591a5d91d3a066c4077490110d56d494e6a517ce30d084319c3afb8828b8c8b`
- `C:\Users\Merve\AppData\Local\Temp\claude\7dde00475c211018\f78e19e2-5425-4de1-a11d-c790fc0fa50b\scratchpad\s8b-run1\r2-rest-a1-43f5fad7\points.csv.gz` — 7978436 bayt — `596dd080ae28566e21ca50f0622ccb5604281aca8102770c768ce1f6428765a9`
- `C:\Users\Merve\AppData\Local\Temp\claude\7dde00475c211018\f78e19e2-5425-4de1-a11d-c790fc0fa50b\scratchpad\s8b-run1\r3-graphql-a1-b8356c89\points.csv.gz` — 8027407 bayt — `3c08c1c4210dc313f02aea803e69b44be5fe3f22280d67dd6687906eba81f54e`
- `C:\Users\Merve\AppData\Local\Temp\claude\7dde00475c211018\f78e19e2-5425-4de1-a11d-c790fc0fa50b\scratchpad\s8b-run1\r3-rest-a1-0be651bf\points.csv.gz` — 8016755 bayt — `9f7513da429ac69aef793d9b607bfc1831d55c23366fa623bb9c63be6af8716a`
