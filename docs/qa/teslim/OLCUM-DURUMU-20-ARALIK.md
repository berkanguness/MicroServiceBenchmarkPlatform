# Resmî ölçüm durumu, geçersiz koşular ve sınırlılıklar • 20 Aralık 2026

Kaynak: kampanya günlükleri (`tests/k6/results/<kampanya>.jsonl`, depoya girmez; SHA-256 listesiyle bağlanır). Bu belge yalnız günlükte `verified` olan koşuları geçerli sayar. Guard eşikleri hiçbir koşuda değiştirilmedi.

## 1. Kampanyalar

| Kampanya | QA SHA | Onay kaydı | Kapsam |
|---|---|---|---|
| `714aeb2c` | `974c54a` (yeni karşılığı `9c25e74`, aynı ağaç) | `approval-s2-s2b-two-machine-974c54a.json` | S2, S2b @50 VU, düşünme 0 |
| `6e689e36` | `974c54a` | `approval-s1-50vu-two-machine-974c54a.json` | S1 50 VU, düşünme 0 (terk edildi) |
| `c21d23a4` | `b472ac4` (yeni karşılığı `13fad2f`) | `approval-s1-50vu-two-machine-b472ac4.json` | Hazırlıkta durdu, koşu yok |
| `07b20776` | `2c30cc8` | `approval-kalan-olcumler-2c30cc8.json` | S1 50 VU (düşünme 0,5 s), S2 REST/GraphQL @50 VU, S9 sabit 50 istek/s |

Topoloji bütün kampanyalarda iki makine: denetleyici ve servisler Merve (192.168.1.48), yük üreticisi Acer (192.168.1.36). Backend `f5230d9`, veri kümesi `a6d4e0a7…`.

## 2. Doğrulanmış resmî koşular (iki makine)

| İş yükü | Ayar | REST | GraphQL | gRPC | Kampanya |
|---|---|---|---|---|---|
| S1 50 VU (S4 basamağı) | 0,5 s düşünme, 120 s | `16d41c80`, `36c331f7`, `f5855b3e` | `932e8252`, `6510403f`, `68f245bb` | `880e0316`, `4fba5847`, `1828666a` | `07b20776` |
| S2 50 VU | düşünme 0, 120 s | `4713e496`, `8f71d836`, `01ed8ef0` | `91e71124`, `a93dfe2e`, `7450a2c1` | ölçülemez (bölüm 4) | `07b20776` |
| S2b 50 VU | düşünme 0, yalnız testName/resultValue | — | `95b88e57`, `6c0d35cd`, `9a60796a` | — | `714aeb2c` |
| S2 50 VU (ek kanıt) | düşünme 0 | `1ab8b808` | `2b1c8317` | — | `714aeb2c` |
| S9 (S2 işlemi) sabit 50 istek/s | 20/50 VU | sürüyor | sürüyor | sürüyor | `07b20776` |
| S1 200 VU | 0,5 s düşünme | bekliyor | bekliyor | bekliyor | yeni kampanya |

S2 GraphQL (`07b20776`) ile S2b (`714aeb2c`) farklı kampanyalardadır. Ölçülen kod aynıdır: backend, veri kümesi, 7 imaj ve limitleri, `load.js` (`faa41ffb…`), topoloji ve üretici aynı; QA SHA'ları arasındaki fark yalnız denetleyici tarafıdır (çıkış kodu aktarımı, düşünme süresi taşıma, protokol süzgeci; S2 için düşünme 0 değişmedi).

## 3. Geçersiz koşular (silinmedi, sonuçlara katılmaz)

| Koşu | İş yükü | Neden |
|---|---|---|
| `e3680cbd` | S2 gRPC t1 | Acer `cmd.exe` 8.191 karakter sınırı; komut ≈ 8.416 karakter. SSH kabuğu PowerShell yapıldı. |
| `268def7d` | S2 gRPC t1 | Acer `host-cpu-saturated` (k6 %76–84). Üretici kapasite sınırı; tekrarlanmadı. |
| `28e92301` | S1 REST 50 VU, düşünme 0 | Acer `sustained-paging`; ≈ 2.300 it/s, 100 s'de 1.253 MB ham JSON. Düşünme süresi kararına yol açtı. |
| `76c7a502` | S1 gRPC 50 VU t1 | Merve ön kontrol `sustained-paging`; Windows bakımı (PcaPatchDbTask, Store güncellemesi). Yük başlamadı. Satır `880e0316` ile doğrulandı. |
| `2f18ba51` | S2 REST t1 | Acer yük sırasında `sustained-paging` (16–84 bin sayfa/s, boş RAM 3,5→2,2 GB, k6 CPU %4–6). Acer temizliğinden sonra `4713e496` ile doğrulandı. |

Hazırlık aşamasında düşen denemeler (kampanya günlüğüne girmez, klasörleri saklı): `78540766` (Git Bash sftp yol hatası), `64825d71` ve `53871d86` (Merve paging), `1b033ff3` (Acer'da kullanıcı uygulamalarının açılışı), `f956862f` (Merve'de Visual Studio arka plan indirmesi).

## 4. Karşılanmayan veya kısmi gereksinimler

| Gereksinim | Durum | Gerekçe |
|---|---|---|
| S2 gRPC @50 VU kapalı model | Ölçülemedi | Acer'da k6 CPU'su %70 sınırını aşıyor (`268def7d`). 10 VU ön ölçümü (`7a3ce524`) de doydu: sınır istek hızıdır. Üç protokol S2 karşılaştırması S9 sabit 50 istek/s ile yapılır. |
| RPS kapasitesi (Gereksinim Rev.2 amaç) | Kısmi | S2 düşünme 0 kapalı modelde REST ve GraphQL'in 50 VU'daki başarılı işlem/s değeri ölçüldü; doyum gösterilmediği için "kapasite" denmez. gRPC ve S1 için kapasite bu üreticiyle ölçülemez. |
| 500 VU ve spike (İG-2) | Yapılmadı | Bu üreticide düşünme 0 ile gRPC 50 VU bile doyuyor. 0,5 s düşünme ile 500 VU tahmini k6 CPU ≈ %34 olsa da bellek ve ham çıktı ölçülmedi; ek onay ve deneme süresi teslim takvimine sığmadı. |
| İzleme ek yükü ≤ %3 | Ölçülmedi | Monitoring kapalı profil LabResultService'in yeniden başlatılmasını ister; kampanya dağıtım envanterinin değişmesine izin vermez. Eşli ON/OFF deneyi yapılmadı. |
| DB kesintisi ve toparlanma (S8) | Yapılmadı | Onaylı hata enjeksiyon prosedürü yok; S8 eşikleri ekip onayı bekliyor. |
| Ağ gecikmesi (Wi-Fi + portproxy) | Ölçülmedi | Koşular Wi-Fi üzerinden; RTT kaydı yok. p99 değerleri ağ gürültüsü içerebilir. |

## 5. Ölçüm ortamına yapılan müdahaleler (geri alınabilir)

| Saat | Makine | Müdahale | Geri alma |
|---|---|---|---|
| 16:37 | Merve | Chrome, Edge, ChatGPT, Codex, WhatsApp, Steam, EA Desktop, Google Drive kapatıldı; VS `BackgroundDownload` süreci ve `EABackgroundService` durduruldu. WPS (editör) kapatılmadı. | Uygulamalar yeniden açılır; `Start-Service EABackgroundService` |
| 18:19 | Acer | ChatGPT ve Codex kapatıldı; Acer ajanının süreçleri korundu. | Uygulamalar yeniden açılır |
| 18:25 | Acer | VS `BackgroundDownload` süreci durduruldu; `\Microsoft\VisualStudio\Updates\BackgroundDownload` görevi devre dışı. | `Enable-ScheduledTask -TaskPath '\Microsoft\VisualStudio\Updates\' -TaskName 'BackgroundDownload'` |
| ~18:30 | Merve | Aynı görev kullanıcı tarafından yönetici PowerShell ile devre dışı (durum `Disabled` doğrulandı). | Yönetici: aynı `Enable-ScheduledTask` komutu |

Defender, güvenlik duvarı, sayfa dosyası ve guard eşikleri değiştirilmedi.
