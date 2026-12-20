# İstemci iptali denemesi — önceden kayıtlı protokol

**Kaynak:** İlerleme Raporu §6, s.6: "Veri tabanı kesintisi, istemci iptali ve toparlanma davranışları ayrı testlerde değerlendirilecektir."

**Kapsam:**
- Resmî olmayan, düşük yüklü dayanıklılık denemesi. Resmî kampanya satırı değildir ve S8 sonucu yerine geçmez.
- Merve'de yerel k6 kullanılır. Servis izleme açık modda (`bench,seed`) çalışır; ON/OFF deneyi bittikten sonra koşulur.
- Kurallar ilk koşudan önce commit edilmiştir.

## Akış (her protokol için: REST, GraphQL, gRPC)
1. **Taban ölçüm:** S2 (hasta 1, 1.000 kalem), saniyede 5 istek, 10 s, normal zaman aşımı. Medyan gecikme alınır.
2. **İstemci zaman aşımı:** taban medyanın yarısı (en az 1 ms). İstek sunucuda sürerken istemci vazgeçer. HTTP'de istek iptal edilir, gRPC'de deadline aşılır.
3. **İptal fazı:** saniyede 20 istek, 30 s, kısa zaman aşımıyla.
4. **Sonrası:** 40. saniyeden itibaren saniyede 5 istek, 20 s, normal zaman aşımıyla. Toplam 100 istek.
5. **Gözlem:** Deneme boyunca ve iptal fazından sonraki 30 s'de saniyede bir örnek alınır:
   - `hikaricp_connections_active` ve `hikaricp_connections_pending`;
   - `lab_errors_total{code="CLIENT_ABORTED",protocol=…}`.

## Ölçütler ve geçme kuralı (önceden sabit)
| Ölçüt | Tanım | Geçme |
|---|---|---|
| cancelled | İptal fazında istemcinin zaman aşımıyla bıraktığı istek sayısı | > 0 (deneme gerçekten iptal üretti) |
| releasedSeconds | İptal fazı bittikten sonra aktif ve bekleyen bağlantının ilk kez 0 olduğu ana kadar geçen süre | ≤ 5 s |
| leakedConnections | Son örnekte (iptalden ≥ 30 s sonra) aktif bağlantı | 0 |
| afterOk / afterErrors | Sonraki normal isteklerde başarılı / hatalı sayısı | 100 / 0 |
| healthyAfter | Konteyner sağlık durumu | healthy |

**Ek olarak raporlanan ama geçme kuralına girmeyen değer:**
- `serverClientAborted`: sunucunun kaydettiği `CLIENT_ABORTED` artışı.
- Servis bu kodu REST'te yalnız yanıt yazılırken bağlantı kopmuşsa, gRPC'de iptal edilen çağrıda kaydeder.
- GraphQL'de bu kod hiç üretilmez (`GraphQlExceptionResolver`). Bu yüzden GraphQL için sunucu tarafı iptal gözlemi yoktur; yalnız bağlantı havuzunun boşalması ve sızıntı olmaması değerlendirilir.

## Sınırlar
- Tek deneme, düşük yük. Yük altında iptal (doyumda) ölçülmez.
- Zaman aşımı taban medyana göre seçildiği için iptal oranı protokole göre değişir; protokoller arası "iptal maliyeti" karşılaştırması yapılmaz.

## Ek 1 — kaynak kural uzlaştırması (21 Aralık 2026, ilk koşudan önce)

İlk koşudan önce kaynak kodla karşılaştırıldı; ölçüt ve eşikler değişmedi, aşağıdakiler eklendi:

- `tests/k6/lib/evidence.mjs:53` S8c kuralı `cancelled > 0 && releasedSeconds <= 5 && leakedConnections === 0 && serverCancelled === true` ister. `tests/k6/final-suite.json:107` hata alt testlerini üç protokol × üç tekrar olarak tanımlar.
- Bu yüzden deneme **protokol başına 3 tekrar** koşulur (`-Repetitions 3`).
- Her deneme için iki karar raporlanır: (a) bu protokolün yukarıdaki geçme kuralı (`pass`), (b) kaynak kural (`sourceRulePass = pass && serverCancelled`), `serverCancelled = serverClientAborted > 0`.
- Gereksinim sonucu kaynak kurala göre verilir: bir protokolün 3 denemesinin hepsi `sourceRulePass` ise SAĞLANDI; herhangi biri `pass` değilse SAĞLANMADI; `pass` olup sunucu tarafı iptal gözlenemiyorsa (GraphQL'de bu kod hiç üretilmez) sunucu tarafı iptal **doğrulanmadı** ve sonuç KARAR VERİLEMEDİ.
- Bu deneme resmî S8 sonucu değildir; ON/OFF ve S8b ile çakıştırılmaz.
