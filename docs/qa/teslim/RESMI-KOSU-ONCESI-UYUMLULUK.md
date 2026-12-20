# Resmî koşu öncesi iki makine uyumluluk listesi

20 Aralık 2026. Resmî benchmark yalnız bu listedeki bütün satırlar her iki makinede doğrulandıktan ve yeni onay kaydı oluşturulduktan sonra başlatılır. Güvenlik eşikleri değiştirilmez. Eski approval ve ready kayıtları değiştirilmez.

## Kimlikler

| Öğe | Beklenen | Merve (denetleyici), 20 Ara | Acer (üretici) |
|---|---|---|---|
| QA commit | `974c54a2bebb48a5c5a734759d50785edd4bc345` | ✅ `QA-674fcb41` HEAD, temiz | `%LOCALAPPDATA%\YM491\Remote-Generator-fa1416f` HEAD aynı olmalı, `git status --porcelain --untracked-files=no` boş olmalı |
| Worker dosyası SHA-256 | `732592bc3addb89253594a93b37e39a9a5ef5dcaacd5cc54be384b1860f62446` (`tests/k6/remote-k6.ps1`, CRLF çalışma kopyası) | ✅ | `%LOCALAPPDATA%\YM491\remote-k6.ps1` için `Get-FileHash` aynı değeri vermeli |
| `load.js` SHA-256 | `faa41ffb6a4e326f87d055ac246358c82c0faba7783abbc7bef66810fe90d079` | ✅ | Üretici deposundaki `tests\k6\load.js` aynı olmalı |
| Backend SHA | `f5230d954ab7648b193c6ca5fe98eafeef62e755` | ✅ `/actuator/info` | — |
| Dataset checksum | `a6d4e0a7…d7d` | ✅ `/actuator/info` | — |
| İmaj digest ve CPU/RAM limitleri | Onay kaydındaki 7 konteyner | ✅ 7/7 eşleşti | — |
| k6 | v2.3.0 | — | `k6 version` |
| Ağ yolu | `192.168.1.48:8080` HTTP, `:9091` TCP | ✅ (portproxy düzeltildikten sonra) | Acer'dan `Test-NetConnection` ile iki port |

Not: `git config core.autocrlf=true`. Worker hash'i bayt düzeyinde karşılaştırılır. Üretici kopyası farklı satır sonuyla oluşturulduysa hash tutmaz.

## Onay durumu

Çalıştırıcı (`run.ps1`), onay kaydındaki `qaSha` değerini denetleyicinin `git rev-parse HEAD` çıktısıyla karşılaştırır. Mevcut `approval-s2-50-two-machine-20261220.json` kaydı `23be5ff` içindir. `974c54a` ile çalıştırılan resmî denemede **Campaign identity mismatch** ile durur. Gereken:

1. `974c54a` için yeni bir onay kaydı. Bu operatör kararıdır; ajan tarafından oluşturulmaz.
2. Mevcut kayıtta `safetyApproved=false`, `highLoadApproved=false`, `lowerLoadEvidence` ve `generatorCapacityEvidence` boş. `run.ps1` kapıları: `s1-200`, `spike`, `high`, `s8` profilleri, VU ≥ 200 veya süre > 120 s için `safetyApproved=true` ve `lowerLoadEvidence`; `high` ve `spike` için ayrıca `highLoadApproved=true` ve `generatorCapacityEvidence` gerekir. Yani görev 5–7 ve 9 bu kanıtlar olmadan başlamaz. S2 50 VU (görev 3–4) için yeni `qaSha` ile tarihli onay (`approved`, `approvalRef`, `approvedBy`, `approvedAt`) yeterlidir; kaynak koruması ve smoke kapıları yine çalışır.
3. Sıra: smoke 44/44 → üç kısa koşu → alt yük kanıtı → üretici kapasitesi. Bu adımlar geçmeden yük artırılmaz.

## Başlatma öncesi son kontrol (operatör)

- [ ] Acer ajanı paging nedenini ve 50 VU için yeterli boş RAM'i raporladı.
- [ ] İki makinede QA commit, worker hash ve `load.js` hash'i eşleşti.
- [ ] Acer'dan 8080 ve 9091 erişimi doğrulandı.
- [ ] Yeni onay kaydı oluşturuldu ve SHA'sı not edildi.
- [ ] Controller `QA-674fcb41` klasöründen çalışacak (sonuçlar `QA-674fcb41/tests/k6/results` altına yazılır; `Frozen-9db12327` sonuçları ayrı kalır).
