# Bağımsız denetim yanıtı ve teslim planı • 20 Aralık 2026

Durum: bu belge yazılırken aktif benchmark yok (S1 kampanyası `c21d23a4` hazırlıkta durdu, kilit yok). Ölçüm ortamı değiştirilmedi. Guard eşikleri değişmedi.

## 1. Denetim bulguları ve yerel kanıt

| Bulgu | Yerel kanıtla karşılaştırma | Sonuç |
|---|---|---|
| Sıfır resmî ölçüm | Kampanya günlüklerinde **11 doğrulanmış resmî koşu** var (aşağıda). Ham sonuçlar `tests/k6/results/` altında ve `.gitignore` kapsamında; depoda yalnız SHA-256 listesi ve denetim çıktısı var. Depodan bakan denetim bu yüzden sıfır görür. | **Kısmen yanlış.** Resmî ölçüm var, ama depoda görünür değil ve zorunlu setlerin hiçbiri tamam değil. |
| QA kodu ve rapor taslakları ayrı dallarda | Doğru (bölüm 3). | Birleştirme planı aşağıda. |
| Yanlış Git yazar kimliği | Doğru. Bu makinenin global kimliği başka ekip üyesine ait; bugünkü 9 commit onunla atıldı (bölüm 2). | Gelecek commit'ler için düzeltildi; geçmiş yeniden yazılmadı. |
| Rapor tez şablonunda değil | Doğru. Şablon dosyası bu makinede bulunamadı (Downloads'ta yalnız Talimat Rev.2, Gereksinim Analiz Rev.2 ve İlerleme Raporu PDF'i var). | Şablon dosyası gerekli. |
| S2b için GraphQL S2 50 VU'dan iki tekrar eksik | Doğru: S2 GraphQL 50 VU yalnız tekrar 1 (`2b1c8317`). | Plan bölüm 4. |
| RPS kapasite hedefi revize tasarımda karşılanmıyor | Doğru (bölüm 5). | Karşılanmayan gereksinim olarak raporlanır; seçenekler aşağıda. |

### Doğrulanmış resmî koşular (kampanya günlüğü `status: verified`)

| Kampanya | QA SHA | Topoloji | Koşular |
|---|---|---|---|
| `714aeb2c` | `974c54a` | iki makine | S2 REST t1 `1ab8b808`, S2 GraphQL t1 `2b1c8317`, S2b GraphQL t1–t3 `95b88e57`, `6c0d35cd`, `9a60796a` |
| `16984f83` | `ab886c5` | tek makine | S2 REST t1 `cd832f7d`, S2 GraphQL t1 `daf75356` |
| `7a97b8d7` | `a53a8cd` | tek makine | S2 REST t1 `6eb5862e`, S2 GraphQL t1 `44441197` |
| `d13337dd` | `fa1416f` | tek makine | S2 REST t1 `ee376730`, S2 GraphQL t1 `66a22fc2` |

Tek makine koşuları farklı QA SHA ve topolojide; iki makine sonuçlarıyla birleştirilmez. Raporun ana seti iki makine kampanyalarıdır. Tam set: S2b 3/3. S1 200 VU 0/9, S2 (üç protokol) 2/9.

## 2. Git kimliği

- Global kimlik (`C:\Users\Merve\.gitconfig`) bu makinenin başka bir kullanıcısına aittir; değiştirilmedi.
- Her iki deponun yerel ayarına `Azra Tunçsezen <86585315+azratuncsezen@users.noreply.github.com>` yazıldı (önceki commit'lerinizde kullanılan GitHub noreply adresi). Bütün worktree'lerde yazar ve işleyici bu kimlik.
- Yanlış kimlikle atılmış commit'ler: `974c54a`, `e5a68a2`, `d8545a2`, `6d4337c`, `f585799`, `b1fcb8d`, `5a48a43`, `739acca`, `b472ac4`. Geçmiş yeniden yazılmadı: ölçüm SHA'ları (`974c54a`) onay kayıtlarında ve kampanya kimliklerinde geçiyor; değişirse kanıt zinciri kopar. PR açıklamasında bu liste ve gerçek yazar belirtilir. `.mailmap` kullanılmadı, çünkü aynı adres o kullanıcının kendi commit'lerini de yanlış eşlerdi.

## 3. Tek teslim dalı planı

Dal yapısı (origin):

```
main (bff8c8b, 6 ekip PR'ı)
974c54a  azra/closure-remote-fix-20261220   ← kampanya 714aeb2c ölçüm SHA'sı
 ├─ 6d4337c azra/remote-exit-code-fix
 │   └─ 5a48a43 azra/s2-arrival-rate
 │       └─ b472ac4 azra/s1-think-time      ← kalan ölçümlerin SHA'sı (Acer burada)
 ├─ f585799 azra/s2-20vu-campaign            ← terk edildi, birleştirilmez, silinmez
 └─ 739acca azra/report-drafts-20261220      ← yalnız docs/qa/teslim/*
```

Kuru birleştirme (`git merge-tree`): `s1-think-time` + `report-drafts` çakışmasız; `main` + `s1-think-time` çakışmasız. Rapor dalı yalnız `docs/qa/teslim/` altındaki 7 dosyayı değiştiriyor; ölçüm kodu etkilenmez.

Kurallar:

1. **Ölçümler bitene kadar ölçüm checkout'una hiçbir şey birleştirilmez.** Kampanya temiz checkout ve sabit SHA ister.
2. Ölçümler bitince yeni dal `azra/final-delivery-20261221`, ölçüm SHA'sının ucundan açılır. `report-drafts` buraya `--no-ff` ile birleştirilir. Final rapor, kabul tablosu, onay kayıtları, kampanya günlükleri, denetim JSON'u ve sonuç SHA-256 listeleri `docs/qa/teslim/kanit/` altına eklenir. Ham sonuçlar depoya girmez; hash listesiyle bağlanır.
3. Ölçüm SHA'ları için açıklamalı etiketler önerilir: `ym491-olcum-974c54a`, `ym491-olcum-b472ac4`. Etiket push'u onay gerektirir.
4. PR hedefi `main`. **Squash veya rebase ile birleştirilmemeli** (ölçüm SHA'ları main geçmişinden düşer); "merge commit" kullanılmalı. Birleştirme kararı ekipte; ajan birleştirmez.
5. `main`'deki 6 ekip PR'ı servis Dockerfile'larını ve izleme dosyalarını değiştiriyor; ölçülen backend `f5230d9` ile aynı değil. `f5230d9` main'in atası değil. Raporda ölçülen sürüm `f5230d9` olarak yazılır; main'in sonraki hâli ölçülmüş sayılmaz.
6. Birleştirme sonrası kontroller: birim testler, `git diff --check`, `evidence-acceptance.mjs` tablosunun yeniden üretilip birebir aynı çıkması, onay dosyası SHA-256'larının kampanya kimlikleriyle eşleşmesi.

## 4. GraphQL S2 50 VU eksik tekrarlar

Sorun: `714aeb2c` kampanyası başarısız satırı yeniden koşar ve ilk başarısızlıkta durur. Tekrar 2–3'e ulaşmak için önce `gRPC t1` yeniden koşulmalıdır; bu koşu üretici CPU sınırı nedeniyle tekrar başarısız olur (`268def7d`, `host-cpu-saturated`). Aynı başarısız koşu tekrarlanmaz. Kampanya seçicisi yalnız etikete göre filtreler; protokol filtresi yoktur.

Plan:

1. Kampanya seçicisine protokol süzgeci (`S2:graphql`) eklenir. Tek satırlık seçim değişikliği ve birim testi; guard, doğrulama ve onay kuralları değişmez. Bu, `b472ac4` üzerine yeni bir commit demektir.
2. Aynı commit kalan bütün ölçümler için kullanılır (S1 50/200 VU, S2 GraphQL, S9). Acer bir kez daha, bu commit'e geçer. S1 için henüz geçerli koşu yok; S1 onayının yeni SHA için yeniden yazılması bir şey kaybettirmez.
3. Koşu: S2 GraphQL 50 VU, düşünme 0, 30 s ısınma, 120 s ölçüm. Bu ayarlar `2b1c8317` ve S2b ile aynıdır. Yeni kampanyada tekrar 1 doğrulanmış olmadığından seçici üç tekrarı da planlar: **3 koşu, ~12 dk**. Üç tekrarın aynı kampanyada olması tutarlı bir set verir; `2b1c8317` ek kanıt olarak kalır. Yalnız iki koşu istenirse ayrıca tekrar süzgeci gerekir; önerilmez.
4. Karşılaştırılabilirlik: backend `f5230d9`, veri kümesi, 7 imaj ve limitleri, `load.js` hash'i `faa41ffb…`, topoloji ve üretici S2b ile aynı. Farklı olan yalnız denetleyici kodu (çıkış kodu aktarımı, düşünme süresi taşıma; S2 için düşünme 0 değişmez). Raporda belirtilir.
5. Aynı süzgeçle S2 REST t1–t3 de koşulabilir (Acer'da k6 CPU ~%5, ham çıktı ~158 MB/koşu): **3 koşu, ~12 dk**. S2'nin REST/GraphQL karşılaştırması böylece 3 tekrarlı olur. gRPC S2 sabit hızlı S9 ile ölçülür.
6. Kabul: kampanya doğrulaması + `controller-audit` temiz, eşikler geçti, eksik işlem 0, `config.pause = 0`.

## 5. RPS kapasite gereksinimi

Gereksinim Analiz Rev.2: "Üç farklı protokolün aynı donanım sınırları altında gecikme sürelerini (p95, p99), saniye başına istek kapasitelerini (RPS) ve CPU/RAM tüketimlerini ölçmek." Talimat Rev.2 adım 9 "toplam ve başarılı işlem/s", adım 11 karşılanmayan gereksinimlerin açıkça değerlendirilmesini ister.

Revize tasarımda kapasite ölçülmüyor:

- S1 0,5 s düşünme süresiyle istek hızı ≈ VU / (0,5 s + gecikme) ile sınırlanır (200 VU'da ≤ 400/s). Düşünme 0'da S1 REST 50 VU ≈ 2.300 it/s üretmişti; doyum noktasına varılmaz.
- S9 sabit 50 istek/s bir gecikme karşılaştırmasıdır, kapasite değildir.
- Düşünme 0 kapalı model, sunucu yerine üreticiyi sınırlıyor: gRPC S2'de k6 CPU (%76–84), S1'de ham k6 JSON çıktısı (≈12,5 MB/s) ve paging.

Mevcut ölçülebilen kısım: S2 50 VU düşünme 0 koşuları REST ≈ 190, GraphQL ≈ 127 başarılı işlem/s verdi (geçerli koşular). Bunlar o yük düzeyindeki üretilen işlem hızıdır; doyum kanıtı olmadan "kapasite" diye adlandırılmaz.

Seçenekler (karar ekibin):

| Seçenek | Ne verir | Maliyet |
|---|---|---|
| A. Karşılanmayan gereksinim olarak raporla | Dürüst kapsam; S2 REST/GraphQL işlem hızları ve gRPC'nin üretici sınırıyla ölçülemediği yazılır | Ek koşu yok |
| B. Rol değişimi (Merve üretici, Acer servis) | Daha güçlü üreticiyle düşünme 0 kapasite denemesi | Yeni ortam doğrulaması, yeni onaylar, yeni hazırlık; bugün için yüksek risk |
| C. Ham JSON çıktısını azaltan k6 çıktı ayarı | S1 düşünme 0 paging nedenini ortadan kaldırabilir | Kod ve kanıt zinciri değişikliği; gRPC CPU sınırını çözmez |

Öneri: **A**. Teslim süresinde yeni özellik geliştirilmez.

## 6. Öncelik sırası (bundan sonra)

1. Zorunlu ölçümler: S1 50 VU → S1 200 VU (ayrı güvenlik onayı) → S2 GraphQL (ve REST) 3 tekrar → S9 sabit hız. Acer'daki kullanıcı uygulamaları kapalı olmalı (`1b033ff3` hazırlık koşusu ChatGPT/Codex/WhatsApp/Outlook açılışıyla toparlanmada paging'e düştü).
2. Final rapor: tez şablonuna aktarım; sonuç bölümleri kabul tablosundan.
3. Teslim dalı, PR ve paket (bölüm 3).

Tahmini süre (onay beklemeleri hariç): seçici değişikliği ve Acer geçişi ~25 dk; S1 50 VU ~45 dk; S1 200 VU ~45 dk; S2 GraphQL+REST ~30 dk; S9 ~45 dk; rapor ve şablon ~3 sa; teslim dalı ve PR ~45 dk. Toplam ≈ 7 sa.
