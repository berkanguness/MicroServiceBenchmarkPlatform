# YM491 teslim paketi • 20 Aralık 2026

Bu paket QA dalındaki teslim belgelerini, doğrulanmış kanıtları ve açık işleri tek yerde toplar. Resmî benchmark sonucu içermez; o bölümler veri beklediği açıkça işaretlenerek bırakıldı.

## Sürüm kimlikleri

| Öğe | Değer | Doğrulama |
|---|---|---|
| QA dalı | `azra/closure-remote-fix-20261220` | — |
| QA kaynağı (paket öncesi) | `674fcb41efc33083ed1ea9d7f9e058fa680b2797` | origin'de mevcut |
| Backend (çalışan) | `f5230d954ab7648b193c6ca5fe98eafeef62e755` | `/actuator/info`, 20 Ara |
| Veri kümesi checksum | `a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d` | `approval-s2-50-two-machine-20261220.json` kaydı |
| k6 | v2.3.0 | `run.json` kayıtları |

## Paket içeriği

| Dosya | Amaç |
|---|---|
| [RESMI-KOSU-ONCESI-UYUMLULUK.md](RESMI-KOSU-ONCESI-UYUMLULUK.md) | İki makine sürüm uyumu ve onay kapıları kontrol listesi |
| [RAPOR-ISKELETI.md](RAPOR-ISKELETI.md) | Final raporun 16 bölümü, kaynak metinleri, durumları ve eksikleri |
| [KANIT-KABUL-TABLOSU.md](KANIT-KABUL-TABLOSU.md) | 69 koşunun kararı ve dışlama gerekçeleri |
| [kanit/results-sha256-20261220.txt](kanit/results-sha256-20261220.txt) | Denetleyicideki 782 sonuç dosyasının SHA-256 envanteri (1,4 GB ham veri repo dışında kalır) |
| [kanit/controller-audit-20261220.json](kanit/controller-audit-20261220.json) | 19 iki makineli koşunun salt okunur denetim çıktısı |
| `tests/k6/evidence-acceptance.mjs` | Kabul tablosunu ham kayıtlardan yeniden üreten salt okunur betik |
| [../FINAL-RAPOR-VE-DEMO.md](../FINAL-RAPOR-VE-DEMO.md) | Rapor metni, sunum akışı, jüri cevapları |
| [../SUNUM.html](../SUNUM.html) | Sunum |
| [../KAPANIS-20-ARALIK.md](../KAPANIS-20-ARALIK.md) | 14 görevlik kapanış tablosu |

## 20 Aralık doğrulamaları (Merve / denetleyici)

| Kontrol | Sonuç |
|---|---|
| Heartbeat düzeltmesi | `23be5ff` her iki dalda da mevcut |
| Node unit testleri (`674fcb4`) | 131/131 geçti |
| Docker | 8 konteyner çalışıyor. lab-result, patient, frontend, postgres, cadvisor healthy. |
| Readiness | lab-result `:8081` UP, patient `:8085` UP. Prometheus, Grafana ve exporter yanıt veriyor. |
| Acer → backend yolu | `portproxy` dinleyicileri kapalıydı. `iphlpsvc` yeniden başlatıldıktan sonra `192.168.1.48:8080` HTTP yanıt veriyor, `:9091` TCP açık. Firewall kurallarına dokunulmadı. |
| Ham kanıt bütünlüğü | Envanter alındı. Sonuç klasöründe hiçbir dosya değiştirilmedi veya silinmedi. |

## 14 görevin durumu

| No | Görev | Durum | Not |
|---|---|---|---|
| 1 | İki bilgisayar, SSH, watchdog | PASS | |
| 2 | S2 gRPC pilotu ve hazırlık | PASS | `d0e3ce39`, `619c31de` |
| 3 | S2 50 VU, 3 protokol × 3 tekrar | FAIL | `e0434ff9` sustained-paging (Acer) |
| 4 | S2b GraphQL × 3 | BLOCKED | 3'e bağlı |
| 5 | S1 200 VU × 120 s | BLOCKED | Üretici kapasitesi kanıtı gerekli |
| 6 | 500 VU kapasite | BLOCKED | |
| 7 | Spike | BLOCKED | |
| 8 | 18 senaryo planı | PASS | |
| 9 | Uzak S8 fazları | PENDING | Kod hazır, canlı kanıt yok |
| 10 | DB kesintisi / iptal | BLOCKED | İzole ortam ve onay gerekli |
| 11 | İzleme açık/kapalı %3 | BLOCKED | |
| 12 | Çift taraflı ham kanıt kabulü | PENDING | Denetleyici tarafı tamamlandı (bu paket). Üretici tarafı hash eşleşmesi Acer'dan gelecek. |
| 13 | Karşılaştırmalı performans analizi | PENDING | Resmî seri yok |
| 14 | Nihai rapor ve teslim paketi | PENDING | İskelet ve paket hazır. Ekip bölümleri ve sonuçlar bekliyor. |

PASS: 3/14. Görev 12 ve 14'te Acer'dan bağımsız kısımlar tamamlandı.

## Engeller

1. **Acer paging.** 8 GB RAM'li üreticide 50 VU REST, 101. saniyede `sustained-paging` ile durdu. Acer ajanı inceliyor. Güvenlik eşikleri değiştirilmedi.
2. **Resmî seri onayı.** Onay kaydında `safetyApproved=false`, `highLoadApproved=false`. Acer hazır ve onay verilmeden resmî koşu başlatılmaz.
3. **Commit eşleşmesi.** Yeni koşudan önce üretici kopyası denetleyiciyle aynı QA commit'inde ve aynı worker hash'inde olmalı.

## Resmî seri gelmezse teslim

Rapor, bölüm 10–11'i "veri yok" olarak işaretleyip doğrulama altyapısını, eşdeğerlik kanıtını, kaynak korumalı çalıştırıcıyı ve dışlanan koşuları sunar. Protokol sıralaması veya üstünlük iddiası yapılmaz.
