# Katkı sahipliği düzeltmesi ve yapay zekâ kullanım beyanı (taslak)

20 Aralık 2026. Geçmiş yeniden yazılmadı, force push yapılmadı, ölçüm SHA'ları değişmedi.

## 1. Hatanın kaynağı

- Denetleyici makinedeki (Merve) Windows kullanıcısının global Git ayarı `C:\Users\Merve\.gitconfig` 22 Kasım 2026'dan beri `Mustafa Melih Akkuş <mustafamelihakkus@gmail.com>` kimliğini taşıyor. Bu kişi proje ekibinde değildir.
- Depoların yerel `user.name`/`user.email` ayarı yoktu; ortam değişkenleri boştu. Bu makinede yapay zekâ ajanının attığı commit'ler bu yüzden global kimliği aldı.
- Yük üreticisi (Acer) etkilenmedi: orada global ve depo kimliği Azra Tunçsezen'dir; orada commit atılmadı.

## 2. Doğru kimlik

`Azra Tunçsezen <86585315+azratuncsezen@users.noreply.github.com>`. Depo geçmişinde bu adresle 72 commit var (70'i bu yazımla; ikisi ASCII/kodlama farklı ad yazımı). GitHub hesabının noreply adresidir.

## 3. Yapılan düzeltme

- Global ayar değiştirilmedi (makinenin başka kullanıcısına ait olabilir).
- Merve'deki iki depo, `QA-674fcb41/.git` (6 worktree: QA-674fcb41, Report-974c54a, S1-think, S2-arrival, Fix-exitcode-974c54a, S2-20vu) ve `Frozen-9db12327/.git`, için yerel `user.name` ve `user.email` Azra Tunçsezen olarak ayarlandı. Bütün worktree'lerde `git var GIT_AUTHOR_IDENT` ve `GIT_COMMITTER_IDENT` doğru kimliği veriyor. Bu belgeyi içeren commit doğru kimlikle atıldı.

## 4. Yanlış kimlikle oluşturulan commit'ler

### 20 Aralık: origin'de, değiştirilmedi

| Commit | Dal (origin) | Not |
|---|---|---|
| `974c54a2bebb48a5c5a734759d50785edd4bc345` | closure-remote-fix ve türevleri | **Ölçüm SHA'sı** (kampanya `714aeb2c`, 5 doğrulanmış koşu) |
| `e5a68a2369ce68de57d26f0aeb42b74d8085efaa` | report-drafts | belge |
| `6d4337c47d09ce04d9414144a15992215b40699d` | remote-exit-code-fix ve türevleri | uzak çıkış kodu düzeltmesi |
| `d8545a2a81bfd14e267af916cade17863d44892c` | report-drafts | belge |
| `f585799a93e38626335a4be700e8332abf5f0a13` | s2-20vu-campaign | terk edilen plan |
| `b1fcb8d8441c9886af33805939541560a8808800` | report-drafts | belge |
| `5a48a43f684588b651f59788d05ef1a956155ae3` | s2-arrival-rate, s1-think-time | S9 sabit hız |
| `739acca58c26283bc57e4a5afb52eb5d6e8fa0cb` | report-drafts | belge |
| `b472ac4103d4294d9fa227a6196624dd282d5126` | s1-think-time | **Kalan ölçümlerin SHA'sı** (Acer burada) |

Bu dokuz commit'in gerçek yazarı Azra Tunçsezen'in yönetiminde çalışan yapay zekâ ajanıdır (Claude Code); her birinde `Co-Authored-By: Claude` satırı vardır. Geçmiş yeniden yazılmadı: `974c54a` ve `b472ac4` onay kayıtlarında, kampanya kimliklerinde ve Acer'daki doğrulamada geçiyor; değişmeleri kanıt zincirini koparır.

### 19 Aralık: aynı gün düzeltilmiş, origin'de yok

| Eski (Mustafa) | Yeni (Azra, origin `azra/technical-closure-PC-20261219-003034`) | Ağaç |
|---|---|---|
| `c387f5c` | `781ebed` | aynı |
| `9d2116b` | `3302304` | aynı |
| `ab886c5` | `13220e1` | aynı |
| `a53a8cd` | `c8063dd` | aynı |
| `fa1416f` | `6057f39` | aynı |

Eski commit'ler yalnız Merve'deki yerel `backup/azra-before-identity-fix` dalında duruyor. Tek makine kampanyaları `16984f83`, `7a97b8d7`, `d13337dd` eski SHA'larla (`ab886c5`, `a53a8cd`, `fa1416f`) kaydedildi; içerikleri (git ağaçları) origin'deki yeni commit'lerle birebir aynıdır. Acer'daki `Remote-Generator-fa1416f` klasör adı yalnız bir ad; içindeki depo şu an `b472ac4`'tedir. Ayrıca `03be4eb` hiçbir dalda olmayan yerel bir ajan oturumu kontrol noktasıdır, teslime girmez.

## 5. PR açıklamasına eklenecek not

> Bu PR'daki 20 Aralık commit'lerinden dokuzu, denetleyici makinedeki hatalı global Git ayarı nedeniyle ekipte olmayan "Mustafa Melih Akkuş" adıyla kaydedilmiştir. Gerçek sorumlu Azra Tunçsezen'dir; commit'ler yapay zekâ ajanı (Claude Code) ile hazırlanmıştır. Ölçüm SHA'ları onay ve kanıt kayıtlarında geçtiği için geçmiş yeniden yazılmamıştır. Liste: `docs/qa/teslim/KATKI-SAHIPLIGI-VE-YZ-BEYANI.md`.

## 6. Yapay zekâ kullanım beyanı (rapora eklenecek taslak; ekip onaylamalı)

> Bu projenin QA ve ölçüm bölümünde (sorumlu: Azra Tunçsezen) Anthropic'in Claude Code aracı (model: Claude Opus 5.5) kullanılmıştır. İki ajan çalışmıştır: denetleyici/sunucu makinesinde QA ajanı, yük üreticisi makinesinde teşhis ajanı.
>
> Yapay zekânın yaptıkları: k6 kampanya ve doğrulama betiklerinde değişiklikler ve birim testleri (uzak çıkış kodu aktarımı, düşünme süresinin plandan taşınması ve doğrulanması, S9 sabit hız yapılandırması); koşuların başlatılması, izlenmesi ve geçerlilik denetimi; arıza teşhisleri (komut satırı uzunluğu, paging, üretici CPU sınırı); rapor taslakları, kanıt kabul tablosu ve plan belgeleri.
>
> İnsan kararları: deney tasarımı değişiklikleri (S1/S4 için 0,5 s düşünme süresi, S2 için sabit 50 istek/s) ekip onayıyla; her resmî kampanya Azra Tunçsezen'in yazılı onay kaydıyla başlatılmıştır. Güvenlik eşikleri yapay zekâ tarafından değiştirilmemiştir.
>
> Doğrulama: Raporlanan bütün sayılar ham k6 çıktılarından, kampanya günlüklerinden ve denetim betiklerinden üretilmiştir; geçersiz koşular silinmemiş ve sonuçlara katılmamıştır. Yapay zekâ çıktıları yazar tarafından gözden geçirilmiştir ve sorumluluk yazara aittir.

Kurum veya danışmanın beyan şablonu varsa metin o şablona uyarlanır.
