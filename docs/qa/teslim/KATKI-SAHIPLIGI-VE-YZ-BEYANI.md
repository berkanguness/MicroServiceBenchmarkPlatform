# Katkı sahipliği düzeltmesi ve yapay zekâ kullanım beyanı (taslak)

20 Aralık 2026. Yanlış kimlikli commit'ler, içerikleri değişmeden doğru kimlikle **yeni commit'ler** olarak yeniden oluşturuldu (bölüm 4a). Force push yapılmadı, uzak dal silinmedi, `main` değişmedi. Ölçüm kayıtları, onay dosyaları ve kampanya günlükleri değiştirilmedi.

## 1. Hatanın kaynağı

- Denetleyici makinedeki (Merve) Windows kullanıcısının global Git ayarı `C:\Users\Merve\.gitconfig` 22 Kasım 2026'dan beri `Mustafa Melih Akkuş <mustafamelihakkus@gmail.com>` kimliğini taşıyor. Bu kişi proje ekibinde değildir.
- Depoların yerel `user.name`/`user.email` ayarı yoktu; ortam değişkenleri boştu. Bu makinede yapay zekâ ajanının attığı commit'ler bu yüzden global kimliği aldı.
- Yük üreticisi (Acer) etkilenmedi: orada global ve depo kimliği Azra Tunçsezen'dir; orada commit atılmadı.

## 2. Doğru kimlik

`Azra Tunçsezen <86585315+azratuncsezen@users.noreply.github.com>`. Depo geçmişinde bu adresle 72 commit var (70'i bu yazımla; ikisi ASCII/kodlama farklı ad yazımı). GitHub hesabının noreply adresidir.

## 3. Yapılan düzeltme

- Commit ve push öncesi zorunlu denetim: iki deponun ortak `hooks` klasörüne `pre-commit`, `pre-merge-commit` ve `pre-push` kuruldu. Author veya committer Azra değilse ya da hedef `main`/`master` ise commit reddedilir. Push; `main`/`master` hedefini, uzak dal silmeyi, force push'u, Azra dışı yeni commit'i ve `origin/main` dışındaki geçmişte yanlış kimliği reddeder. Her denetim dalı ve kimliği yazdırır. Kendi testleri geçti.

- Global ayar değiştirilmedi (makinenin başka kullanıcısına ait olabilir).
- Merve'deki iki depo, `QA-674fcb41/.git` (6 worktree: QA-674fcb41, Report-974c54a, S1-think, S2-arrival, Fix-exitcode-974c54a, S2-20vu) ve `Frozen-9db12327/.git`, için yerel `user.name` ve `user.email` Azra Tunçsezen olarak ayarlandı. Bütün worktree'lerde `git var GIT_AUTHOR_IDENT` ve `GIT_COMMITTER_IDENT` doğru kimliği veriyor. Bu belgeyi içeren commit doğru kimlikle atıldı.

## 4. Yanlış kimlikle oluşturulan commit'ler

### 20 Aralık: özgün commit'ler (origin'deki eski dallarda)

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

Bu dokuz commit'in gerçek yazarı Azra Tunçsezen'in yönetiminde çalışan yapay zekâ ajanıdır (Claude Code); her birinde `Co-Authored-By: Claude` satırı vardır.

### 4a. Doğru kimlikle yeniden oluşturma

Yöntem: her commit için aynı git ağacı (`git commit-tree`), eşlenmiş ebeveyn, özgün author/committer tarihleri, aynı mesaj ve sonuna `Original-Commit: <eski SHA>` satırı. Author ve committer: Azra Tunçsezen. Üzerlerine kurulu iki doğru kimlikli commit (`b56e91f`, `6b3e6a4`) de yeni ebeveynle yeniden oluşturuldu. Tam eşleme: [kanit/commit-kimlik-eslemesi.tsv](kanit/commit-kimlik-eslemesi.tsv).

| Eski | Yeni | Not |
|---|---|---|
| `974c54a` | `9c25e74` | ölçüm SHA'sı (kampanya `714aeb2c`) |
| `e5a68a2` | `b268700` | |
| `6d4337c` | `4ef7c8b` | |
| `d8545a2` | `3678e22` | |
| `f585799` | `42aeead` | terk edilen plan; teslime girmez |
| `b1fcb8d` | `7f940aa` | |
| `5a48a43` | `5edfa0d` | |
| `739acca` | `09a6b13` | |
| `b472ac4` | `13fad2f` | kalan ölçümler bu SHA ile koşulacak |
| `b56e91f` | `a59df92` | doğru kimlikliydi; yalnız ebeveyni değişti |
| `6b3e6a4` | `86fc117` | doğru kimlikliydi; yalnız ebeveyni değişti |

Doğrulama (11/11): ağaçlar ve `git diff` boş; ebeveyn eşlemesi doğru; tarihler aynı; mesajlar `Original-Commit` satırı dışında aynı.

Kanıt zinciri: `714aeb2c` onay kaydı ve günlüğü `qaSha=974c54a` içerir ve **değiştirilmez**. `974c54a` ile `9c25e74` aynı ağaca (`72f7081`) sahiptir; ölçülen kod birebir aynıdır. Özgün nesneler yerel arşivde (git bundle) saklanır. Kalan ölçümler doğrudan `13fad2f` ile yapılır; böylece yeni kanıtlar doğru kimlikli SHA'ya bağlanır.

Dallar: `azra/olcum-20261220` (`13fad2f`, ölçüm) ve `azra/final-delivery-20261221` (ölçüm dalı + rapor dalı, `--no-ff`). Eski uzak dalların kaldırılması ayrı onay gerektirir (bölüm 7).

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

## 7. Eski uzak dalların kaldırılması (onay bekliyor)

Yanlış kimlikli commit içeren origin dalları: `azra/closure-remote-fix-20261220`, `azra/remote-exit-code-fix`, `azra/s2-arrival-rate`, `azra/s1-think-time`, `azra/report-drafts-20261220`, `azra/s2-20vu-campaign`. Hiçbiri `main`'de değil, PR'ı yok.

Sıra: (1) yeni dallar push'lanır; (2) özgün nesneler `git bundle` ile yerel arşive alınır ve SHA-256'sı kaydedilir; (3) **onaydan sonra** eski uzak dallar silinir (force push gerekmez). Silmeden önce: Acer yeni SHA'ya geçmiş olmalı; açık PR olmamalı. Eski SHA'lar GitHub'da bir süre erişilebilir kalabilir; bu, kanıt eşlemesini bozmaz.
