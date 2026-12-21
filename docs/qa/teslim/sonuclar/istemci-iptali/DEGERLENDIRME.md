# İstemci iptali — sonuçların değerlendirilmesi (21 Aralık 2026, sabah)

Kaynak: `results.json` (qaSha `c2d20b78c47041c98bac6b07683a1c1fd8ac75c1`, backend `f5230d954ab7648b193c6ca5fe98eafeef62e755`, veri kümesi `a6d4e0a7…dfd7d`). Deneme 01:38–01:54 arasında koştu; 9/9 deneme tamamlandı, k6 çıkışı 0, servis her denemeden sonra sağlıklı. Önceden kayıtlı kural (`tests/k6/client-cancel/PROTOKOL.md`, Ek 1 dahil) değiştirilmedi; bu belge yalnız sonuçları ölçüt ölçüt ayırır.

## Ölçüt ölçüt sonuçlar

| Protokol | Tekrar | İptal edilen | Havuz boşalma ≤ 5 s | Sızıntı = 0 | Sonraki hata = 0 | Sonraki başarılı = 100 | Sağlık | Sunucu `CLIENT_ABORTED` | `pass` | Kaynak kural |
|---|---|---|---|---|---|---|---|---|---|---|
| REST | 1 | 601 | ✅ 0,6 | ✅ | ✅ | ❌ 101 | ✅ | 38 | false | false |
| REST | 2 | 601 | ✅ 0,5 | ✅ | ✅ | ✅ 100 | ✅ | 55 | true | **true** |
| REST | 3 | 601 | ✅ 0,5 | ✅ | ✅ | ❌ 101 | ✅ | 26 | false | false |
| GraphQL | 1 | 600 | ✅ 0,5 | ✅ | ✅ | ❌ 101 | ✅ | 0 (gözlenemez) | false | false |
| GraphQL | 2 | 601 | ✅ 0,5 | ✅ | ✅ | ❌ 101 | ✅ | 0 (gözlenemez) | false | false |
| GraphQL | 3 | 601 | ✅ 0,5 | ✅ | ✅ | ❌ 101 | ✅ | 0 (gözlenemez) | false | false |
| gRPC | 1 | 20 (581 zaman aşımına rağmen tamamlandı) | ✅ 0,6 | ✅ | ✅ | ❌ 101 | ✅ | 2 | false | false |
| gRPC | 2 | 15 (585 tamamlandı) | ✅ 0,5 | ✅ | ✅ | ✅ 100 | ✅ | 0 | true | false |
| gRPC | 3 | 317 (284 tamamlandı) | ✅ 0,5 | ✅ | ✅ | ❌ 101 | ✅ | 3 | false | false |

## İki ayrı durum

**1. Kabul ölçütünün ihlali.** Dokuz denemenin hiçbirinde iptal sonrası bağlantı havuzu 5 saniyeden geç boşalmadı, bağlantı sızıntısı olmadı, sonraki normal isteklerde hata olmadı ve servis sağlıksız olmadı. İhlal edilen tek ölçüt "sonraki başarılı istek tam 100" sayısıdır: 7 denemede 101 başarılı istek sayıldı (hata 0). Önceden kayıtlı kural "100 / 0" dediği için bu denemeler kurala göre `pass = false`'dur; kural sonradan gevşetilmedi.
- Gözlem: aynı +1 iptal fazında da görülüyor (saniyede 20 × 30 s = 600 beklenirken 601).
- Kök neden: **NEDEN BİLİNMİYOR.** Hipotez: k6 `constant-arrival-rate` senaryosunun sınırında bir ek iterasyon başlaması (ON/OFF'taki 23.999 ile aynı aile); doğrudan kanıt yok.

**2. Sunucu tarafı iptalin gözlenememesi.** Bu bir ihlal değil, ölçüm eksikliğidir:
- GraphQL servisi `CLIENT_ABORTED` kodunu hiç üretmez (`GraphQlExceptionResolver`), bu yüzden üç GraphQL denemesinde sunucu tarafı iptal **doğrulanmadı**.
- gRPC 2. tekrarda 15 iptal edilen çağrının hiçbiri sunucuda `CLIENT_ABORTED` olarak sayılmadı; bu tekrar için de sunucu tarafı iptal doğrulanmadı.
- REST'te üç denemede de sunucu iptali gözlendi (26–55).

## Gereksinim sonucu (önceden kayıtlı kurala göre)

| Protokol | Kural sonucu | Gerekçe |
|---|---|---|
| REST | **SAĞLANMADI** | 2/3 denemede yalnız "tam 100" sayım ölçütü ihlal edildi (101/0). Esas ölçütlerde ihlal yok; sunucu iptali 3/3 gözlendi. |
| GraphQL | **SAĞLANMADI** (sayım ölçütü) + sunucu iptali **doğrulanmadı** | 3/3 denemede 101/0. Sayım ölçütü olmasaydı sonuç KARAR VERİLEMEDİ olurdu, çünkü sunucu iptali bu protokolde gözlenemez. Sunucu iptalinin gözlenememesi tek başına SAĞLANMADI sayılmadı. |
| gRPC | **SAĞLANMADI** (sayım ölçütü) | 2/3 denemede 101/0; 2. tekrarda sunucu iptali gözlenmedi. Zaman aşımı taban medyanın yarısı olduğundan çağrıların çoğu süresi dolmadan tamamlandı. |

Rapora önerilen tek cümle: *"İstemci iptali denemesinde 9 denemenin hiçbirinde bağlantı sızıntısı, iptal sonrası hata veya 5 s'yi aşan havuz boşalması görülmedi; ancak önceden kayıtlı 'tam 100 sonraki istek' ölçütü 7 denemede 101 sayıldığı için kural sonucu sağlanmadı olarak raporlanmıştır, GraphQL'de sunucu tarafı iptal ise gözlenemediği için doğrulanmamıştır."*

Bu deneme resmî kampanya S8 sonucu değildir.
