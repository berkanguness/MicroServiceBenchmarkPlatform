# Resmî S2 / S2b serisi • çalışma sırası, komutlar ve kabul kriterleri

20 Aralık 2026. Kritik yol: kapılar → onay → hazırlık (smoke + kısa koşular) → S2 (9 koşu) → S2b (3 koşu) → kanıt denetimi. Guard eşikleri değiştirilmez. Geçersiz koşu kabul edilmez. Doğrulanmış (`verified`) satırlar kampanya tarafından otomatik atlanır; başarılı koşu tekrarlanmaz.

Bütün komutlar denetleyicide (Merve), `C:\Users\Merve\AppData\Local\YM491\QA-674fcb41` kökünde, PowerShell 7 ile çalıştırılır. Bu klasör `974c54a` commit'inde ve temiz kalmalıdır. Kampanya kirli checkout'ta durur.

## 0. Başlatma kapıları (hepsi ✅ olmadan adım 1'e geçilmez)

| Kapı | Doğrulayan | Durum |
|---|---|---|
| Denetleyici QA HEAD `974c54a2bebb48a5c5a734759d50785edd4bc345`, temiz | Merve ajanı | ✅ |
| Backend `f5230d9…`, dataset `a6d4e0a7…`, 7 imaj digest ve limit | Merve ajanı, `verify-deployment --bff` | ✅ (BFF 6/6, issues boş) |
| Acer → `192.168.1.48:8080` HTTP ve `:9091` TCP | Acer ajanı | bekleniyor |
| Acer `Remote-Generator-fa1416f` HEAD = `974c54a`, takip edilen dosyalarda değişiklik yok | Acer ajanı | bekleniyor |
| Acer `remote-k6.ps1` SHA-256 = `732592bc3addb89253594a93b37e39a9a5ef5dcaacd5cc54be384b1860f62446` | Acer ajanı | bekleniyor |
| Acer `tests\k6\load.js` SHA-256 = `faa41ffb6a4e326f87d055ac246358c82c0faba7783abbc7bef66810fe90d079` | Acer ajanı | bekleniyor |
| Acer READY, 7/7 kontrol, boş RAM | Acer ajanı | READY=True, 3096 MiB bildirildi |
| Onay kaydı (adım 1) | Operatör (Azra) | bekleniyor |

## 1. Onay kaydı (operatör kararı)

Taslak: `tests\k6\results\approval-s2-s2b-two-machine-974c54a-TASLAK.json`. Önceki onaydan farkları: `qaSha=974c54a…`, kanıt dosyası `deployment-1797762025284.json` (20 Ara BFF eşdeğerliği), `allowed=["S2","S2b"]`. İmaj, limit, topoloji, `cachePolicy`, `protocolOrder`, `repetition=3`, `monitoringMode` önceki onayla aynıdır.

Operatör taslağı inceler, sonra **yeni bir dosya** olarak kaydeder (taslak ve eski onaylar değiştirilmez):

```
tests\k6\results\approval-s2-s2b-two-machine-974c54a.json
```

Doldurulacak alanlar:

| Alan | Değer |
|---|---|
| `approved` | `true` |
| `shakedownApproved` | `true` |
| `approvedBy` | Onaylayan kişi |
| `approvedAt` | ISO-8601 UTC zaman, şimdiki zamandan ileri olamaz |
| `approvalRef` | Örn. `Azra ONAY S2/S2b two-machine 974c54a 2026-12-20` |

`safetyApproved`, `highLoadApproved`, `lowerLoadEvidence`, `generatorCapacityEvidence` **boş/false kalır**. S2 ve S2b (50 VU, 120 s) bu kapıları gerektirmez. Kampanya kimliği dosyanın SHA-256 özetidir. Dosya hazırlıktan sonra **değiştirilmemelidir**; değişirse yeni kampanya başlar ve hazırlık yeniden gerekir.

## 2. Hazırlık: smoke ve kısa koşular

```powershell
node tests/k6/campaign.mjs core all tests/k6/results/approval-s2-s2b-two-machine-974c54a.json --prepare
```

Acer üzerinden 4 koşu: smoke `all`, ardından REST, GraphQL, gRPC için S1 1 VU, 2 s ısınma, 10 s ölçüm. Süre ≈ 6–8 dk.

**Kabul:** dört koşunun hepsinde çıkış 0; smoke 44/44 check; kimlik, topoloji ve üretici summary eşleşmesi; öncesi/sonrası dağıtım envanteri aynı. Başarıda `<kampanya>.jsonl.ready` yazılır ve "Preparation complete. No benchmark started." görünür. Bunlar yalnız hazırlık kanıtıdır.

## 3. S2 resmî seri (9 koşu)

```powershell
node tests/k6/campaign.mjs core S2 tests/k6/results/approval-s2-s2b-two-machine-974c54a.json --execute
```

Sıra (tekrar başına döner): 1 REST → GraphQL → gRPC, 2 GraphQL → gRPC → REST, 3 gRPC → REST → GraphQL. Her koşu 50 VU, 30 s ısınma, 120 s ölçüm, 30 s istek zaman aşımı. Koşu başına ≈ 3,5–4 dk; toplam ≈ 35 dk.

## 4. S2b resmî seri (3 koşu, GraphQL seçili alan)

```powershell
node tests/k6/campaign.mjs core S2b tests/k6/results/approval-s2-s2b-two-machine-974c54a.json --execute
```

≈ 12 dk. S2b, S2 ile eşdeğer iş yükü değildir; ayrı raporlanır.

## Koşu kabul kriterleri (`lib/trial.mjs`, otomatik)

Bir koşu yalnız bunların hepsi sağlanırsa `verified` olur:

- `run.exitCode=0`, güvenlik durdurması yok, toparlanma uyarısı yok.
- Summary: `status=completed`, `thresholdsPassed=true`, `incompleteOperations=0`, `evidence=backend`, `official=true`, pilot değil.
- Backend SHA, dataset, protokol, senaryo, profil, VU, ısınma ve süre onay ve plan satırıyla aynı.
- Ortam kaydı onay dosyasıyla birebir aynı; yürütme topolojisi onay ve üretici kaydında aynı.
- Üretici: `runId` aynı, worker ve k6 çıkış kodu 0; telemetri kapsamı tam; ham JSON mevcut ve parmak izi kaydedildi.
- Koşu öncesi ve sonrası dağıtım envanteri (imaj, limit, restart) değişmedi.

Ek olarak QA tarafında: `controller-audit.ps1` bulgusu yok ve `evidence-acceptance.mjs` tablosunda karar "Geçersiz" değil.

## Durma ve devam kuralları

- Kampanya ilk başarısız veya geçersiz koşuda **durur** ve satırı `failed`/`invalid` olarak günlüğe yazar. Geçersiz koşu silinmez, kabul edilmez.
- Güvenlik durdurmasından (ör. `sustained-paging`, `host-cpu-saturated`) sonra aynı komut **körlemesine yeniden çalıştırılmaz**. Önce neden Acer ve Merve kayıtlarıyla incelenir. Eşik değiştirilmez.
- Neden giderildikten sonra aynı komut yeniden çalıştırılır. `verified` satırlar atlanır, yalnız eksik satırlar koşar.
- Süreç aniden kapanırsa önce k6/PowerShell süreçlerinin bittiği doğrulanır, ardından yalnız dosya durumunu uzlaştıran komut çalıştırılır (yük başlatmaz):

```powershell
node tests/k6/campaign.mjs core all tests/k6/results/approval-s2-s2b-two-machine-974c54a.json --recover
```

## 5. Seri sonrası kanıt denetimi

```powershell
pwsh -NoProfile -File tests/k6/controller-audit.ps1 > audit-resmi.json
node tests/k6/evidence-acceptance.mjs --results tests/k6/results --audit audit-resmi.json --out tablo-resmi.md
```

Kampanya başarıyla biterse `report.mjs` analizi `tests/k6/results/analysis-<id>` altına yazar. Rapor bölüm 10 yalnız bu analizden ve `verified` satırlardan doldurulur.

## Riskler

- Acer'daki önceki 50 VU REST denemesi 101. saniyede `sustained-paging` ile durdu. 10 VU kontrol testinde 588 MB ham JSON yazıldı. 50 VU × 150 s için ham çıktı daha büyük olacaktır. İlk S2 koşusu sırasında Acer boş RAM ve sayfalama gözlenmelidir.
- `READY_FOR_MEASUREMENT=yes` kampanya tarafından ayarlanır; elle `run.ps1` ile resmî koşu başlatılmaz.
